const fs = require('fs');
const path = require('path');
const scoredPath = path.join(__dirname, 'out', 'scored.json');
const resultsPath = path.join(__dirname, 'out', 'results.jsonl');
const scored = JSON.parse(fs.readFileSync(scoredPath, 'utf8'));
const rows = fs
  .readFileSync(resultsPath, 'utf8')
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const byKey = new Map(rows.map((r) => [`${r.lang}:${r.caseId || r.id}`, r]));
const fails = scored.filter((x) => !x.pass);
console.log('fails', fails.length);
for (const f of fails) {
  const key = `${f.lang}:${f.id || f.caseId}`;
  const raw = byKey.get(key) || rows.find((r) => r.lang === f.lang && (r.caseId === f.id || r.id === f.id));
  console.log(
    JSON.stringify(
      {
        key,
        status: f.status,
        refuse: f.refuseReason,
        reasons: f.failReasons,
        citations: raw?.citations?.length ?? raw?.usedChunkIds?.length,
        answerPreview: (raw?.answer || f.answer || '').slice(0, 160),
        debug: raw?.debug || raw?.meta || null,
      },
      null,
      0,
    ),
  );
}
