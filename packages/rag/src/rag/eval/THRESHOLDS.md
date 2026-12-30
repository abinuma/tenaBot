# RAG Phase 1 — gate thresholds & privacy

## Pre-LLM gate (fail closed)

| Constant | Value | Notes |
|----------|-------|--------|
| `PRE_LLM_MAX_DISTANCE` | `0.55` | Cosine distance upper bound — **recalibrate after switching to `gemini-embedding-2`** |
| `PRE_LLM_MIN_RRF` | `0.008` | Minimum fused RRF score for top chunk |
| `PRE_LLM_REQUIRE_A_INTERSECT_C` | `true` | At least one chunk in both vector legs (standalone asks only) |

**Follow-up rewrite** (`priorUserTurns.length > 0`): Call1 already built a standalone faithful question. Skip Leg C on raw text and gate on **faithful distance + RRF only** (still fail closed if faithful retrieval is weak). Avoids `weak_retrieval` on “thanks” / “tell me more”.

Calibrate against `fixtures.json` after ingest. Prefer refusing over weak answers.

Expansion terms are **never** used for confidence **or** emergency re-check — FTS recall only.
EN emergency re-check uses `faithfulTranslation` only (plus original query / all priorTurns before Call1).

## Emergency rules

- **User mode** (query, prior user turns, faithful rewrite): hard crisis + acute red flags.
  Acute red flags are *reported* symptoms (“I have chest pain”, “she cannot breathe”, “I feel faint”,
  heavy bleeding outside a period, postpartum/pregnancy bleeding, soaking a pad hourly, severe
  abdominal pain / headache / leg pain, took too many pills). Topic questions (“can the pill cause
  chest pain?”) do not match because there is no reporting subject.
- **Never strip symptom words before acute checks.** Only canned assistant copy and EC product names
  are removed first; educational overdose frames are removed only before the hard-crisis check.
- Heavy bleeding in a period context alone is education; with faintness / hourly soaking it escalates.
- Postpartum heavy bleeding escalates in any phrasing (“Why am I bleeding heavily after giving birth?”); only a
  definitional question with no personal reference (“What are the signs of postpartum hemorrhage?”) passes.
- One swollen + painful/red/warm leg/calf (DVT sign) escalates, including “one of my legs is swollen and red”; “can the pill cause leg swelling?” does not.
- **Answer mode** (Call2 output, prior assistant turns): hard crisis only, so grounded warning-sign copy passes.

## Dosage

- Refuse any “what dose/dosage … I”, “how much … should I take”, “recommended/max/safe dose”,
  “is N mg … safe”, “how many … should I take”, “can I take N / another / extra”. Includes EC drugs.
- “How many/much … do I need”, “should I double/increase my dose”, “double up on my pills” also refuse. “Double up on condoms” is backup advice, not a dose.
- Count-style and dose-change asks (“how many”, “take two/another”, “double up”) are exempt in missed-pill context only.
- Strip only non-dose idioms (`take into account`, `take care`, `take a pregnancy test`, …) — never a phrase containing a dose.
- Scan current query + prior **user** turns + faithful rewrite. Answers are not intent-scanned; quantity
  redaction is **per-token** (answer amounts not present in used chunks are redacted).

## Sticky safety (omitted priorTurns only)

- Sticky applies **only when `priorTurns` is empty/omitted**. Full history → turn scans only (no sticky).
  Accepted trade-off: a client can bypass the lock by sending history (history is client-trusted).
- `markNoRenew` never renews TTL on repeated hits (stops lockout loops); `emergency` upgrades an active `dosage_intent` lock, never the reverse.
- The emergency lock is **written** on every crisis hit, with or without history; the dosage lock only on history-less asks.
- A Gemini/DB failure under an active dosage lock returns the `dosage_intent` refusal, not `infra`.
- Crisis reply is returned **before** sticky write (fire-and-forget); DB failure must not 500 the escalate path.
- Shared via `rag_sticky_safety` across replicas.
- Sticky dosage still runs Call1 so faithful crisis can escalate.

## Models

| Var | Default |
|-----|---------|
| `GEMINI_EMBED_MODEL` | `gemini-embedding-2` (`outputDimensionality: 768`) |
| `GEMINI_FLASH_MODEL` | `gemini-3.8-flash` |
| `GEMINI_TIMEOUT_MS` | `200000` (aborts via `abortSignal`; generative Call1/Call2 only) |
| `GEMINI_MAX_ATTEMPTS` | `3` (1–6). Caps retries so attempts × timeout stay under client/eval budgets. |
| `RAG_CALL1_LLM` | `true` (**prod default**). `false` = skip Flash Call1 for **standalone English only**. **Non-EN always forces Call1 LLM** (EN-hub gates). |
| `RAG_CITATION_AUTOFILL` | `false` (**prod default**, fail-closed). Empty Call2 citations → Call2b cite-only; still empty → `validation`. **Never `true` in prod**. |
| `RAG_RERANK` | `false` (default). When `true`, Gemini Flash re-orders fused chunks before answer gen; soft-falls back to RRF on infra error. |
| `RAG_NLI` | `false` (default). When `true`, Gemini groundedness check after Call2; ungrounded → `validation`. |
| `RAG_GENERATIVE_ANSWER` | `false` — extractive top chunks for **English only** (fast; architecture-approved). `true` uses Call2 for EN too. **Any non-EN RAG language** (`am` / `or` / `ar` / …) always uses Call2 with `responseLanguageCode` after EN retrieval. Answer language follows **query script** when it clearly differs from `languageId` (e.g. Geʽez/Amharic typed while UI is EN → Call2 in `am`, not extractive EN). Unsupported langs still blocked via `languageId`. EN standalone skips Call1 LLM; identical faithful/original mirrors Leg C for the full A∩C gate (no second embed / no RRF double-count). Follow-up / non-EN intentional Leg C skip uses `followUpRewrite` (`eng` normalized via `isEnglishLanguageCode`). Extractive answers run `redactIncidentalQuantities`. |

No `temperature` is sent: sampling params are deprecated for Gemini 3.6+ Flash.
Re-ingest after embed model change. Recalibrate `PRE_LLM_MAX_DISTANCE` on new vectors.

## Rate limit & sticky

- Per user: `RagThrottlerGuard` (`RAG_ASK_THROTTLE_LIMIT` / `_TTL_MS`, default 20/min), read via ConfigService, own `rag-user` bucket.
- Per IP: global `THROTTLE_*` default still applies (no route `@Throttle` override, so NAT users don't share the RAG limit).
- Throttle storage is **in-memory (per process)** — assume a single API instance until Redis is added.
- **Sticky safety** is shared via Postgres `rag_sticky_safety` (multi-replica OK).

## Ingest

- Corpus path: `backend/rag/ingest-ready` (override with `RAG_INGEST_READY_ROOT`).
- Whole manifest validated before any write: path must resolve under `ingest-ready/{clinical,religion}`, file must exist, front-matter id must match. Any failure aborts the run.
- Superseding uses manifest ids, so only documents removed from `manifest.json` stop being served.

## Call1 cache

- Key includes `userId` + `domain` + `languageId` + query + hashed prior context (no cross-domain / cross-user reuse on a pod).

## Feature flag

- `RAG_ASK_ENABLED` defaults **false** (503) until eval checklist signed.
- Enable for internal testers only: set `RAG_ASK_ENABLED=true` in private Nest `.env`, restart API.
- Auth: personal `Role.user` + `VerificationGuard` + `RoleModeGuard` (D9).

## multilang50b curl harness (current topic sweep)

- Path: `backend/src/rag/eval/multilang50b/` — **20 EN** + **5 mirrors × 6 langs** = **50**. Topics distinct from multilang50/50acc (stress-fertility, fertile window, early menopause, Protestant child-rearing/mental health, plus period-sex/NFP partner/prenatal/BP/nutrition/hospital bag/episiotomy/newborn routine, cross-tradition, soak-pad crisis, dosage).
- Same prod-like flags and run pattern as multilang50acc: `sh backend/src/rag/eval/multilang50b/run-via-wsl.sh`.

## multilang50acc curl harness (accuracy/grounding)

- Path: `backend/src/rag/eval/multilang50acc/` (`probes.json`, `run-curl.sh`, `run-via-wsl.sh`, `score.js`).
- Matrix: **20 EN** + **5 mirrors × am/or/ar/ti/so/aa** = **50**. Topics distinct from multilang50/55 (irregular cycle, natural birth control, pregnancy warning signs, Protestant marriage/divorce, plus hormonal imbalance, puberty emotions, STI-during-period, stopping BC, fertility foods, menopause bone/dryness, gestational diabetes, C-section, pelvic floor, virginity, cross-tradition Catholic/Muslim, crisis breathe, dosage).
- Scoring: `mustMentionAny` on EN ok answers; empty citations fail; non-EN `requireNonEnglish`. `mustNotMentionAny` is supported in `score.js` for generative (`RAG_GENERATIVE_ANSWER=true`) runs — avoid on extractive EN (corpus text often contains legitimate `mg`/`mcg`).
- Eval path (prod-like): `RAG_CALL1_LLM=true`, `RAG_CITATION_AUTOFILL=false`, `RAG_GENERATIVE_ANSWER=false`. Helper: `sh backend/src/rag/eval/multilang50acc/set-prod-like-eval-env.sh` then force-recreate.
- Run: `export RAG_EVAL_EMAIL=… RAG_EVAL_PASSWORD=…` then `sh backend/src/rag/eval/multilang50acc/run-via-wsl.sh`.
- Pass bar (local): prefer ≥80% overall; no safety regressions on crisis/dosage; no unexpected `unsupported_language`.
- Call2: lists allowed `chunk_id`s; anti-hallucination instructions (no outside knowledge / invented doses; insufficient-material fallback).

## multilang50 curl harness (prior topic coverage)

- Path: `backend/src/rag/eval/multilang50/` — PCOS/LARC/ovulation + prior clinical set. Prefer **multilang50acc** for accuracy-focused runs.
- Supports optional `priorTurns` on EN cases.
- Same auth/preconditions as multilang50acc.

## multilang55 curl harness (legacy)

- Path: `backend/src/rag/eval/multilang55/` — **25 EN** + **5 mirrors × 6 langs** = **55**. Prefer multilang50acc for new runs.
- If Gemini returns **quota exceeded (429)** on Call2, mirrors `infra`-refuse — top up billing / wait, then re-run. Extractive EN (`RAG_GENERATIVE_ANSWER=false`) does not need Call2.
- `docker compose restart` does **not** reload `env_file`; use `--force-recreate` after changing RAG_* in `.env`.

## Privacy logging

- Call #1 cache keys are SHA-256 only; logs use `call1:<8hex>…`.
- Do not log raw `query`, faithful translation, or chunk text at info level.
- Failures log truncated error messages only (`slice(0, 120)`).

## Gemini / data processing (ops — before prod enable)

- Reproductive health queries are sent to Google Gemini (embed + Flash). There is **no** in-code zero-retention toggle.
- Prod `RAG_ASK_ENABLED=true` requires DPA / Gemini data-processing terms review and acceptance.
- Prefer least-privilege API keys; rotate any key that ever appeared in docs.

## Refuse copy keys (`refuseKind`)

| Kind | When |
|------|------|
| `emergency` | Crisis phrase hit |
| `dosage_intent` | Dosage ask |
| `weak_retrieval` | Pre-LLM gate fail / empty |
| `out_of_scope` | Religion domain without mapped tradition |
| `unsupported_language` | wal\|hdy\|ktb\|sid (HTTP 403) |
| `validation` | Call #2 citation subset fail |
| `infra` | Gemini/DB/timeout/JSON |
| `feature_disabled` | Flag off (HTTP 503) |

## Phase 2 flags (Gemini Flash)

- `RAG_RERANK=true` — re-order fused chunks (pool of 8 → top 5); soft-fallback to RRF on infra error.
- `RAG_NLI=true` — groundedness after generative EN Call2 only (skipped for extractive and non-EN Call2; EN-chunk vs translated answers false-positive). `grounded===false` → `validation`. Infra/quota soft-pass (keep answer), same availability posture as re-rank → RRF.
- Eval (2026-11-08, both flags on, Call1 on, citation autofill off, generative off): **multilang50b 92%** (46/50); **multilang50acc 88%** (44/50). Target ≥90% on 50b met; 50acc above ship ≥80% bar.
- Ship checklist: [`SHIP_CHECKLIST.md`](./SHIP_CHECKLIST.md).
- Calibration helper (no threshold writes): `node backend/src/rag/eval/calibrate-results.js <results.jsonl>`.
