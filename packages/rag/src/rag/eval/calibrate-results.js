#!/usr/bin/env node
/**
 * Read multilang results.jsonl and summarize refuse/ok patterns.
 * Does NOT change thresholds — reports only.
 *
 * Usage: node calibrate-results.js <results.jsonl>
 */
const fs = require('node:fs');

const path = process.argv[2];
if (!path) {
  console.error('Usage: node calibrate-results.js <results.jsonl>');
  process.exit(2);
}

const lines = fs
  .readFileSync(path, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const byStatus = {};
const byRefuse = {};
const validationByLang = {};
const weakByLang = {};
const okByLang = {};

for (const line of lines) {
  let row;
  try {
    row = JSON.parse(line);
  } catch {
    continue;
  }
  const lang = row.languageCode || '?';
  const resp = row.response || {};
  const status = resp.status || 'none';
  const refuse = resp.refuseKind || '';
  byStatus[status] = (byStatus[status] || 0) + 1;
  if (refuse) byRefuse[refuse] = (byRefuse[refuse] || 0) + 1;
  if (status === 'ok') okByLang[lang] = (okByLang[lang] || 0) + 1;
  if (refuse === 'validation') {
    validationByLang[lang] = (validationByLang[lang] || 0) + 1;
  }
  if (refuse === 'weak_retrieval') {
    weakByLang[lang] = (weakByLang[lang] || 0) + 1;
  }
}

console.log('# RAG eval calibration report');
console.log('');
console.log(`cases: ${lines.length}`);
console.log('## By status');
for (const [k, n] of Object.entries(byStatus).sort((a, b) => b[1] - a[1])) {
  console.log(`- ${k}: ${n}`);
}
console.log('## By refuseKind');
for (const [k, n] of Object.entries(byRefuse).sort((a, b) => b[1] - a[1])) {
  console.log(`- ${k}: ${n}`);
}
console.log('## ok by language');
for (const [k, n] of Object.entries(okByLang).sort()) {
  console.log(`- ${k}: ${n}`);
}
console.log('## validation (empty/bad citations) by language');
for (const [k, n] of Object.entries(validationByLang).sort()) {
  console.log(`- ${k}: ${n}`);
}
console.log('## weak_retrieval by language');
for (const [k, n] of Object.entries(weakByLang).sort()) {
  console.log(`- ${k}: ${n}`);
}
console.log('');
console.log(
  'Note: Do not loosen PRE_LLM_* thresholds unless EN in-corpus asks show clear false weak_retrieval. Prefer glossary / Call2b / NLI.',
);
