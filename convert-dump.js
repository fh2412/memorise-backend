#!/usr/bin/env node
/**
 * Converts a phpMyAdmin/MariaDB 10.4 dump into a schema-only file that MySQL 8.4 accepts.
 *
 *   node convert-dump.js memorise_gc_db.sql schema.sql
 *
 * - drops ALL data (INSERT statements): the dump holds real emails, names, share tokens,
 *   Firebase download tokens and payment rows that must not go to production
 * - pins collations so MySQL 8.4 behaves like your MariaDB dev DB (see notes in the report)
 * Fails loudly (exit 1) if something it cannot handle is left over.
 */
const fs = require('fs');

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('Usage: node convert-dump.js <dump.sql> <schema.sql>');
  process.exit(1);
}

const report = [];
const problems = [];
const note = (what, n) => report.push(`${String(n).padStart(4)}  ${what}`);

// ---- 1) drop INSERT statements (multi-line, one row per line) ----------------
let removedInserts = 0;
let skipping = false;
const kept = [];
for (const line of fs.readFileSync(input, 'utf8').split(/\r?\n/)) {
  if (skipping) {
    if (/\);\s*$/.test(line)) skipping = false; // last row ends with ");"
    continue;
  }
  if (/^INSERT INTO /i.test(line)) {
    removedInserts++;
    if (!/\);\s*$/.test(line)) skipping = true; // statement continues on the next lines
    continue;
  }
  kept.push(line);
}
let sql = kept.join('\n');
note('INSERT statements removed (data is not migrated)', removedInserts);

// ---- 2) rewrites -------------------------------------------------------------
const rewrite = (what, regex, replacement) => {
  const n = (sql.match(regex) || []).length;
  sql = sql.replace(regex, replacement); // string replacements may use $1; functions are allowed too
  note(what, n);
  return n;
};

// AUTO_INCREMENT counters from dev must not leak into prod
rewrite('AUTO_INCREMENT=<n> counters removed', /,\s*AUTO_INCREMENT=\d+;/g, ';');
rewrite('AUTO_INCREMENT=<n> table options removed', /\s+AUTO_INCREMENT=\d+(?=\s+DEFAULT CHARSET)/g, '');

// Integer display widths are deprecated in MySQL 8 (tinyint(1) is kept: boolean convention)
rewrite(
  'integer display widths removed, e.g. int(11) -> int',
  /\b(tinyint|smallint|mediumint|bigint|int)\((\d+)\)/g,
  (m, type, width) => (type === 'tinyint' && width === '1' ? m : type)
);

// int overflows at ~2.1 GB; the plans advertise 100 GB and "unlimited". MySQL strict mode errors,
// MariaDB in lax mode silently clamps.
const widened = rewrite(
  'users.used_storage_space int -> bigint unsigned',
  /(`used_storage_space`) int DEFAULT NULL/g,
  '$1 bigint UNSIGNED DEFAULT NULL'
);
if (widened !== 1) problems.push('expected exactly one `used_storage_space` int column');

// MySQL requires parentheses around function defaults
rewrite('DEFAULT uuid() -> DEFAULT (uuid())', /DEFAULT uuid\(\)/gi, 'DEFAULT (uuid())');

// utf8 = 3-byte utf8mb3 (breaks on emoji). Move everything to utf8mb4.
// Pin general_ci: that is what MariaDB 10.4 used implicitly; MySQL 8.4 would pick
// utf8mb4_0900_ai_ci and foreign keys between differently-collated columns are rejected.
rewrite(
  'table charset utf8 -> utf8mb4 / utf8mb4_general_ci',
  /DEFAULT CHARSET=utf8;/g,
  'DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;'
);
rewrite(
  'table charset utf8mb4 -> + COLLATE utf8mb4_general_ci',
  /DEFAULT CHARSET=utf8mb4;/g,
  'DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;'
);
// column-level charset without collation would again get 0900_ai_ci: inherit from the table instead
rewrite('column-level CHARACTER SET without COLLATE removed', / CHARACTER SET utf8mb4(?! COLLATE)/g, '');

// ---- 3) leftovers that need a human ------------------------------------------
const mustBeGone = [
  [/INSERT INTO/i, 'INSERT statement still present'],
  [/DEFAULT uuid\(\)/i, 'unparenthesised uuid() default'],
  [/DEFAULT CHARSET=utf8;/, 'table still on utf8 (utf8mb3)'],
  [/DEFAULT CHARSET=utf8mb4;/, 'table without explicit collation'],
  [/DEFAULT CHARSET=(?!utf8mb4 COLLATE=)/, 'table with an unexpected charset'],
  [/CHARACTER SET utf8(?!mb4)/, 'column still on utf8mb3'],
  [/\b(?:int|bigint|smallint|mediumint)\(\d+\)/, 'integer display width left over'],
];
for (const [re, msg] of mustBeGone) if (re.test(sql)) problems.push(msg);

const review = [
  [/\/\*M!/, 'MariaDB-only conditional comment (/*M! ... */)'],
  [/ROW_FORMAT|PAGE_CHECKSUM|SYSTEM VERSIONING|CREATE SEQUENCE/i, 'MariaDB-specific table feature'],
  [/CREATE (?:OR REPLACE )?(?:DEFINER=\S+ )?(?:TRIGGER|PROCEDURE|FUNCTION|EVENT|VIEW)/i, 'trigger/procedure/function/event/view (check by hand)'],
  [/DEFINER=/i, 'DEFINER clause (Cloud SQL import will reject it)'],
];
for (const [re, msg] of review) if (re.test(sql)) problems.push(`REVIEW: ${msg}`);

const tables = (sql.match(/^CREATE TABLE /gm) || []).length;
note('CREATE TABLE statements in output', tables);

fs.writeFileSync(output, sql.endsWith('\n') ? sql : sql + '\n');
console.log(report.join('\n'));
if (problems.length) {
  console.error('\nPROBLEMS:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log(`\nOK -> ${output}`);
