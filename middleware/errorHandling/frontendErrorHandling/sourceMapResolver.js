const { SourceMapConsumer } = require('source-map');
const { Storage } = require('@google-cloud/storage');
const logger = require('../../logger');

// ---- Tuning: adjust after checking real map sizes and Cloud Run memory -------------
const CONFIG = {
  MAX_CACHED_MAPS: 10, // parsed maps kept in memory (LRU), roughly current + previous release
  MAX_MAP_BYTES: 20 * 1024 * 1024, // larger maps are skipped (memory protection)
  MISS_TTL_MS: 10 * 60 * 1000, // remember missing/broken maps so fake input can't hammer GCS
  MAX_MISSES: 500, // cap for the negative cache
  RESOLVE_TIMEOUT_MS: 3000, // after this the raw stack is logged
  MAX_FILES_PER_REPORT: 5, // distinct bundle files loaded per report
  MAX_FRAMES: 30, // frames resolved per report
  MINIFIED_TOP_FRAMES: 5, // raw frames kept for debugging the resolver
};

const BUCKET_NAME = process.env.SOURCEMAP_BUCKET; // unset (e.g. locally) -> resolving disabled
const FRONTEND_ORIGINS = new Set(['https://memorise.online']);
const RELEASE_SHA = /^[0-9a-f]{40}$/;
const BUNDLE_FILE = /^[\w.-]+\.js$/;

// Uses Application Default Credentials = the Cloud Run runtime service account
// (which has objectViewer on the bucket), NOT the Firebase Admin credentials.
const bucket = BUCKET_NAME ? new Storage().bucket(BUCKET_NAME) : null;

// ---- Stack parsing ------------------------------------------------------------------
// Chrome/Edge:    "    at fn (https://host/main-ABC.js:1:234)"  or  "    at https://host/main-ABC.js:1:234"
// Firefox/Safari: "fn@https://host/main-ABC.js:1:234"
const V8_FRAME = /^\s*at (?:(.+?) \()?(https?:\/\/[^\s()]+):(\d+):(\d+)\)?\s*$/;
const GECKO_FRAME = /^\s*([^@\s]*)@(https?:\/\/[^\s@]+):(\d+):(\d+)\s*$/;

const parseFrame = (line) => {
  const m = V8_FRAME.exec(line) || GECKO_FRAME.exec(line);
  if (!m) return null;
  return { fn: m[1] || undefined, url: m[2], line: Number(m[3]), column: Number(m[4]) };
};

// Only our own bundles: right origin, plain file name (no path tricks into other bucket paths)
const bundleFileOf = (url) => {
  try {
    const u = new URL(url);
    if (!FRONTEND_ORIGINS.has(u.origin)) return null;
    const file = u.pathname.split('/').pop();
    return BUNDLE_FILE.test(file) ? file : null;
  } catch {
    return null;
  }
};

// Always output V8 format: Error Reporting parses it best, regardless of the browser
const formatFrame = (fn, location) => (fn ? `    at ${fn} (${location})` : `    at ${location}`);

const cleanSourcePath = (source) => source.replace(/^(?:webpack:\/\/\/?|\.{1,2}\/)+/, '');

// ---- Map loading and caching --------------------------------------------------------
const cache = new Map(); // key "sha/file" -> Promise<SourceMapConsumer|null>, insertion order = LRU
const misses = new Map(); // key -> expiry timestamp

const rememberMiss = (key) => {
  if (misses.size >= CONFIG.MAX_MISSES) misses.delete(misses.keys().next().value);
  misses.set(key, Date.now() + CONFIG.MISS_TTL_MS);
};

const evictIfNeeded = () => {
  while (cache.size > CONFIG.MAX_CACHED_MAPS) {
    const oldestKey = cache.keys().next().value;
    const oldest = cache.get(oldestKey);
    cache.delete(oldestKey);
    // source-map 0.7 holds WASM memory per consumer: must be freed explicitly
    oldest.then((consumer) => consumer && consumer.destroy()).catch(() => {});
  }
};

const loadConsumer = async (key) => {
  const file = bucket.file(`${key}.map`);
  const [metadata] = await file.getMetadata();
  if (Number(metadata.size) > CONFIG.MAX_MAP_BYTES) {
    logger.warn({ key, size: Number(metadata.size) }, 'Source map too large, skipped');
    return null;
  }
  const [content] = await file.download();
  return new SourceMapConsumer(content.toString('utf8'));
};

const getConsumer = (sha, file) => {
  const key = `${sha}/${file}`;

  const cached = cache.get(key);
  if (cached) {
    cache.delete(key); // move to the end = most recently used
    cache.set(key, cached);
    return cached;
  }

  const missUntil = misses.get(key);
  if (missUntil && missUntil > Date.now()) return Promise.resolve(null);

  const promise = loadConsumer(key).then(
    (consumer) => {
      if (!consumer) {
        cache.delete(key);
        rememberMiss(key);
      }
      return consumer;
    },
    (err) => {
      cache.delete(key);
      rememberMiss(key);
      // 404 is normal for fake/old versions; anything else (403, parse error) is worth a look
      if (err && err.code !== 404) logger.warn({ key, errCode: err.code, errMessage: err.message }, 'Source map load failed');
      return null;
    }
  );

  cache.set(key, promise); // in-flight sharing: concurrent reports reuse the same download
  evictIfNeeded();
  return promise;
};

// ---- Resolution ---------------------------------------------------------------------
const resolveFrames = async (stack, sha) => {
  const lines = stack.split('\n');
  const parsed = lines.map(parseFrame);

  // Pick the bundle files to load (bounded)
  const files = [];
  let budget = CONFIG.MAX_FRAMES;
  for (const frame of parsed) {
    if (!frame || budget <= 0) continue;
    const file = bundleFileOf(frame.url);
    if (!file) continue;
    budget -= 1;
    if (!files.includes(file) && files.length < CONFIG.MAX_FILES_PER_REPORT) files.push(file);
  }
  if (files.length === 0) return { stack, resolved: false };

  const consumers = new Map(await Promise.all(files.map(async (f) => [f, await getConsumer(sha, f)])));

  let resolvedCount = 0;
  budget = CONFIG.MAX_FRAMES;
  const out = lines.map((line, i) => {
    const frame = parsed[i];
    if (!frame) return line; // header or unknown format: keep as is

    const minifiedLocation = `${frame.url}:${frame.line}:${frame.column}`;
    const file = bundleFileOf(frame.url);
    const consumer = file && budget-- > 0 ? consumers.get(file) : null;
    if (!consumer) return formatFrame(frame.fn, minifiedLocation);

    try {
      // Browser columns are 1-based, source-map expects 0-based
      const pos = consumer.originalPositionFor({ line: frame.line, column: Math.max(frame.column - 1, 0) });
      if (!pos || !pos.source || pos.line == null) return formatFrame(frame.fn, minifiedLocation);
      resolvedCount += 1;
      const location = `${cleanSourcePath(pos.source)}:${pos.line}:${(pos.column || 0) + 1}`;
      return formatFrame(pos.name || frame.fn, location);
    } catch {
      return formatFrame(frame.fn, minifiedLocation); // e.g. consumer evicted meanwhile
    }
  });

  return { stack: out.join('\n'), resolved: resolvedCount > 0 };
};

/**
 * Resolves a minified browser stack with the source maps of the given release.
 * Never throws: on any problem the original stack comes back with resolved=false.
 * @returns {{ stack: string|undefined, resolved: boolean, minifiedTop: string[]|undefined }}
 */
const resolveStack = async (stack, appVersion) => {
  if (typeof stack !== 'string' || !stack) return { stack, resolved: false, minifiedTop: undefined };

  const minifiedTop = stack
    .split('\n')
    .filter((line) => parseFrame(line))
    .slice(0, CONFIG.MINIFIED_TOP_FRAMES)
    .map((line) => line.trim());

  if (!bucket || !RELEASE_SHA.test(appVersion || '')) return { stack, resolved: false, minifiedTop };

  let timer;
  try {
    const result = await Promise.race([
      resolveFrames(stack, appVersion),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve({ stack, resolved: false, timedOut: true }), CONFIG.RESOLVE_TIMEOUT_MS);
      }),
    ]);
    if (result.timedOut) logger.warn({ appVersion }, 'Source map resolution timed out');
    return { stack: result.stack, resolved: result.resolved, minifiedTop };
  } catch (err) {
    logger.warn({ errMessage: err && err.message }, 'Source map resolution failed');
    return { stack, resolved: false, minifiedTop };
  } finally {
    clearTimeout(timer);
  }
};

module.exports = { resolveStack, CONFIG };