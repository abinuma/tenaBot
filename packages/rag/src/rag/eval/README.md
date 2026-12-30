# Eval probes

These JSON files are the Tena Link RAG eval cases. They do **not** include login scripts or stored run output.

This export accepts `languageCode` (for example `en`, `am`) on `POST /rag/ask`. Host eval runners should send:

```json
{
  "query": "How does stress affect my menstrual cycle?",
  "languageCode": "en",
  "domain": "clinical",
  "religionType": "protestant"
}
```

Religion cases need `religionType` or `tradition`. Send `x-rag-subject-id` so throttle and sticky safety stay per caller.

Score a `results.jsonl` file with the matching `score.js` in each suite folder.
