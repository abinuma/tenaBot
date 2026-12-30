# Ingest-ready — clinical

**Reviewed English clinical files for RAG ingest.** Ingest should read from here, not from `translated/en/clinical/`.

- `medical.md`: Tena Link medical content. The client clinical review is applied. Wording on source pages 6, 7, 10, 13, 28 and 43 has not been clinically reviewed yet.

The format is the same for both domains; see [`../religion/README.md`](../religion/README.md#file-format). Per-document metadata is also in [`../manifest.json`](../manifest.json).

Canonical location for Nest ingest is this tree under `backend/rag/ingest-ready/`.
Source / translation work may still live under `my_docs/Files/Rag/`; copy finished EN packs here before `npm run rag:ingest`.
