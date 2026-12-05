// Defence in depth: the frontend should already send clean data, but this is a public
// endpoint, so everything is scrubbed again before it reaches the logs.

const JWT = /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g;
const BEARER = /Bearer\s+[\w.~+/-]+=*/gi;
// "https://host/path?token=abc" -> "https://host/path?[REDACTED]" (storage URLs, download tickets, ...)
const URL_QUERY = /(https?:\/\/[^\s"'<>?#]+)\?[^\s"'<>]*/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const scrubText = (value) => {
  if (typeof value !== 'string') return value;
  return value
    .replace(JWT, '[JWT]')
    .replace(BEARER, 'Bearer [REDACTED]')
    .replace(URL_QUERY, '$1?[REDACTED]')
    .replace(EMAIL, '[EMAIL]');
};

// Routes/URLs: keep the path only (query strings and fragments can hold tokens or personal data)
const stripUrl = (value) => (typeof value === 'string' ? value.split(/[?#]/)[0] : value);

const MAX_STACK_LINES = 60;
const trimStack = (stack) =>
  typeof stack === 'string' ? stack.split('\n').slice(0, MAX_STACK_LINES).join('\n') : stack;

module.exports = { scrubText, stripUrl, trimStack };
