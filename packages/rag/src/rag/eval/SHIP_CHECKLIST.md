# RAG Phase 1 → Phase 2 ship checklist

Do **not** set `RAG_ASK_ENABLED=true` in production until every item below is signed off.

## Legal / ops (human)

- [ ] Gemini / Google Cloud data-processing terms (DPA) reviewed and accepted for reproductive-health queries
- [ ] API key is Nest-only, least-privilege, rotated if ever exposed
- [ ] Prod logging reviewed (no raw query / chunk text at info)

## Safety & eval

- [ ] multilang50acc pass ≥ 80% (prefer ≥ 90% with Phase-2 flags when enabled)
- [ ] multilang50b pass ≥ 80% (prefer ≥ 90%)
- [ ] EN crisis probes escalate (`status=emergency`)
- [ ] EN dosage probes refuse (`refuseKind=dosage_intent`)
- [ ] `wal` / `hdy` / `ktb` / `sid` never succeed on `/rag/ask`

## Flags (prod defaults)

| Flag | Prod value |
|------|------------|
| `RAG_ASK_ENABLED` | `false` until this checklist is signed |
| `RAG_CALL1_LLM` | `true` (non-EN always forces Call1 anyway) |
| `RAG_CITATION_AUTOFILL` | `false` |
| `RAG_GENERATIVE_ANSWER` | `false` (extractive EN) unless product wants EN Call2 |
| `RAG_RERANK` | enable only after Phase-2 eval |
| `RAG_NLI` | enable only after Phase-2 eval |

## Multi-instance notes

- **Sticky safety** is shared via Postgres (`rag_sticky_safety`) — OK across replicas.
- **Ask throttle** is in-memory per process — single API instance assumed; Redis is a later ops task.

## Sign-off

| Role | Name | Date |
|------|------|------|
| Eng | | |
| Ops / privacy | | |
