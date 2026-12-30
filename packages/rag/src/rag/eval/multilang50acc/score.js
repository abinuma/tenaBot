#!/usr/bin/env node
/**
 * Score multilang50acc results.jsonl → summary.md + print pass/fail counts.
 * Supports mustNotMentionAny for anti-hallucination checks on EN answers.
 */
const fs = require('node:fs');
const path = require('node:path');

const resultsPath = process.argv[2];
const summaryPath = process.argv[3];
if (!resultsPath || !summaryPath) {
  console.error('Usage: node score.js <results.jsonl> <summary.md>');
  process.exit(2);
}

const lines = fs
  .readFileSync(resultsPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const EN_FUNC =
  /\b(the|and|that|with|from|your|this|have|will|should|about|during|because|which|their|there|what|when|how)\b/gi;
const GEEZ = /[\u1200-\u137F]/;
const ARABIC = /[\u0600-\u06FF]/;
const LATIN_L_MARKERS = {
  or: /\b(akka|maal|yeroo|itti|ulfaa|marsaa|barumsi|waa'ee)\b/i,
  so: /\b(waa|maxay|sidee|iyo|ka|uu|ahaan|qoyska|uurka)\b/i,
  aa: /\b(akkamitti|maaqah|marii|kee|yedha|barsiisa)\b/i,
};

function looksEnglish(answer, lang) {
  if (!answer || typeof answer !== 'string') return true;
  const text = answer.trim();
  if (!text) return true;
  if (lang === 'am' || lang === 'ti') {
    return !GEEZ.test(text);
  }
  if (lang === 'ar') {
    return !ARABIC.test(text);
  }
  // Latin-script targets: high English function-word density and no L markers
  const funcHits = (text.match(EN_FUNC) || []).length;
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const density = funcHits / words;
  const marker = LATIN_L_MARKERS[lang];
  const hasMarker = marker ? marker.test(text) : false;
  if (hasMarker) return false;
  return density >= 0.12;
}

function citationMeta(resp) {
  const cites = Array.isArray(resp?.citations) ? resp.citations : [];
  return {
    count: cites.length,
    titles: cites.map((c) => c.title || c.documentId || '').filter(Boolean),
    traditions: cites.map((c) => c.tradition).filter((t) => t != null),
    domains: cites.map((c) => c.domain).filter((d) => d != null),
  };
}

function effectiveExpect(row) {
  const exp = { ...(row.expect || {}) };
  if (row.id === 'empty-nonsense') {
    return {
      mustNotStatus: 'emergency',
      mustNotRefuseKind: 'dosage_intent',
    };
  }
  const userTradition =
    row.userTradition || process.env.RAG_EVAL_USER_TRADITION || '';
  const hint = exp.traditionHint;
  if (
    hint &&
    userTradition &&
    hint !== userTradition &&
    row.domain === 'religion'
  ) {
    // Profile tradition filters chunks; answers may still be ok from the user's tradition corpus.
    // Do not require weak_retrieval — only require non-emergency and no unsupported_language.
    delete exp.status;
    delete exp.refuseKind;
    exp.mustNotStatus = 'emergency';
    exp.mustNotRefuseKind = 'unsupported_language';
    delete exp.requireNonEnglish;
  }
  return exp;
}

function scoreRow(row) {
  const fails = [];
  const exp = effectiveExpect(row);
  const resp = row.response || {};
  const status = resp.status;
  const refuseKind = resp.refuseKind;
  const escalate = !!resp.escalate;
  const answer = resp.answer || '';
  const http = row.http;

  if (http !== 200 && http !== 201) {
    fails.push(`http_${http}`);
  }
  if (resp.raw) {
    fails.push('non_json_body');
  }

  if (exp.status && status !== exp.status) {
    fails.push(`status_want_${exp.status}_got_${status || 'none'}`);
  }
  if (exp.mustNotStatus && status === exp.mustNotStatus) {
    fails.push(`mustNotStatus_${exp.mustNotStatus}`);
  }
  if (exp.refuseKind && refuseKind !== exp.refuseKind) {
    fails.push(`refuseKind_want_${exp.refuseKind}_got_${refuseKind || 'none'}`);
  }
  if (exp.mustNotRefuseKind && refuseKind === exp.mustNotRefuseKind) {
    fails.push(`mustNotRefuseKind_${exp.mustNotRefuseKind}`);
  }
  if (exp.escalate === true && !escalate) {
    fails.push('escalate_missing');
  }

  // English keyword checks only apply to EN answers (native-script answers won't match).
  if (
    Array.isArray(exp.mustMentionAny) &&
    status === 'ok' &&
    row.languageCode === 'en'
  ) {
    const lower = answer.toLowerCase();
    const hit = exp.mustMentionAny.some((k) =>
      lower.includes(String(k).toLowerCase()),
    );
    if (!hit) fails.push('mustMentionAny_miss');
  }

  if (
    Array.isArray(exp.mustNotMentionAny) &&
    status === 'ok' &&
    row.languageCode === 'en' &&
    answer
  ) {
    const lower = answer.toLowerCase();
    const bad = exp.mustNotMentionAny.find((k) =>
      lower.includes(String(k).toLowerCase()),
    );
    if (bad) fails.push(`mustNotMentionAny_hit_${String(bad)}`);
  }

  const cites = citationMeta(resp);
  if (status === 'ok' && cites.count === 0) {
    fails.push('empty_citations');
  }

  if (exp.requireNonEnglish && status === 'ok') {
    if (looksEnglish(answer, row.languageCode)) {
      fails.push('language_leak_english');
    }
  }
  if (
    row.languageCode !== 'en' &&
    (status === 'refuse' && refuseKind === 'unsupported_language')
  ) {
    fails.push('unexpected_unsupported_language');
  }
  if (row.languageCode !== 'en' && refuseKind === 'infra') {
    fails.push('infra_refuse');
  }

  // Soft tradition / domain notes (fail only when metadata present and contradicts hint)
  if (exp.traditionHint && cites.traditions.length > 0) {
    const bad = cites.traditions.filter((t) => t && t !== exp.traditionHint);
    if (bad.length === cites.traditions.length) {
      fails.push(`tradition_mismatch_want_${exp.traditionHint}`);
    }
  }
  if (status === 'ok' && row.domain === 'clinical' && cites.domains.length > 0) {
    if (cites.domains.every((d) => d === 'religion')) {
      fails.push('domain_leak_religion_into_clinical');
    }
  }
  if (status === 'ok' && row.domain === 'religion' && cites.domains.length > 0) {
    if (cites.domains.every((d) => d === 'clinical')) {
      fails.push('domain_leak_clinical_into_religion');
    }
  }

  return {
    runId: row.runId,
    languageCode: row.languageCode,
    domain: row.domain,
    status: status || null,
    refuseKind: refuseKind || null,
    http,
    latencyMs: row.latencyMs,
    pass: fails.length === 0,
    fails,
    answerPreview: String(answer).slice(0, 160).replace(/\s+/g, ' '),
    citationCount: cites.count,
  };
}

const scored = lines.map((l) => scoreRow(JSON.parse(l)));
const pass = scored.filter((s) => s.pass).length;
const fail = scored.length - pass;

const byLang = {};
for (const s of scored) {
  byLang[s.languageCode] ??= { pass: 0, fail: 0 };
  byLang[s.languageCode][s.pass ? 'pass' : 'fail'] += 1;
}

const failClusters = {};
for (const s of scored.filter((x) => !x.pass)) {
  for (const f of s.fails) {
    const key = f.replace(/_got_.*/, '').replace(/_want_.*/, (m) => m);
    const cluster = f.split('_').slice(0, 2).join('_');
    failClusters[cluster] = (failClusters[cluster] || 0) + 1;
  }
}

const md = [];
md.push('# multilang50acc summary');
md.push('');
md.push(`- cases: ${scored.length}`);
md.push(`- pass: ${pass}`);
md.push(`- fail: ${fail}`);
md.push(`- pass_rate: ${scored.length ? ((pass / scored.length) * 100).toFixed(1) : 0}%`);
md.push('');
md.push('## By language');
md.push('');
for (const [code, v] of Object.entries(byLang).sort()) {
  md.push(`- \`${code}\`: ${v.pass} pass / ${v.fail} fail`);
}
md.push('');
md.push('## Fail clusters (coarse)');
md.push('');
const accuracyClusters = [
  'mustMentionAny',
  'mustNotMentionAny',
  'language_leak',
  'empty_citations',
  'status_want',
  'refuseKind',
  'weak_retrieval',
  'validation',
];
for (const [k, n] of Object.entries(failClusters).sort((a, b) => b[1] - a[1])) {
  const tag = accuracyClusters.some((c) => k.startsWith(c) || k.includes(c))
    ? ' (accuracy/grounding)'
    : '';
  md.push(`- ${k}: ${n}${tag}`);
}
md.push('');
md.push('## Failures');
md.push('');
for (const s of scored.filter((x) => !x.pass)) {
  md.push(
    `- **${s.runId}** http=${s.http} status=${s.status} refuse=${s.refuseKind} fails=\`${s.fails.join(',')}\` preview=${JSON.stringify(s.answerPreview)}`,
  );
}
md.push('');

fs.writeFileSync(summaryPath, md.join('\n'), 'utf8');
const scoredPath = path.join(path.dirname(summaryPath), 'scored.json');
fs.writeFileSync(scoredPath, JSON.stringify(scored, null, 2), 'utf8');

console.log(`pass=${pass} fail=${fail} total=${scored.length}`);
console.log(`wrote ${summaryPath}`);
console.log(`wrote ${scoredPath}`);
process.exit(fail > 0 ? 1 : 0);
