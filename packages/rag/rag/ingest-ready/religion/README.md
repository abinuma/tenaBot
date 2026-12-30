# Ingest-ready — religion

**Reviewed English religion files for RAG ingest.** Ingest should read from here, not from `translated/en/religion/`.

| File | Tradition | Source pages |
| --- | --- | --- |
| `catholic.md` | catholic | 75 |
| `muslim.md` | muslim | 112 |
| `protestant-tena-link-final.md` | protestant | 57 |
| `protestant-muler.md` | protestant | 4 |
| `protestant-adolescent-betty.md` | protestant | 9 |
| `protestant-beakal-srh.md` | protestant | 5 |

Canonical location for Nest ingest is this tree under `backend/rag/ingest-ready/`.
Source / translation work may still live under `my_docs/Files/Rag/`; copy finished EN packs here before `npm run rag:ingest`.

## File format

The same format is used for `clinical/` and `religion/`.

- **Markdown only.** There are no PDFs here, so nothing is embedded twice.
- **YAML front matter** with these fields: `id`, `title`, `domain` (`clinical` or `religion`), `tradition` (`catholic`, `muslim`, `protestant`, or `null` for clinical), `language`, `source_file`, `source_language`, `source_pages`, `translation_method`, `scripture_version`, `review_status`, `version`, `prepared`. The same data is in [`../manifest.json`](../manifest.json).
- **Page markers.** `<!-- source p.N -->` marks where source page N begins.
  - Ingest should record the page on each chunk (for citations) and remove the marker from the embedded text.
  - A marker can sit mid-line where a sentence runs across a page break. Such a chunk spans two pages.
- **Sections.** Headings (`#`, `##`, `###`) are the section boundaries for chunking and for citation `section`.
- **Translator notes removed.** Some notes held corrections, which are therefore not in this text. Examples: the Catechism paragraph is 2370, not the 2371 cited on Catholic p.30; Tena Link's "Acts 24" is Romans 1:24; one Muslim citation is Quran 96:1. See `file fixes/Religion translation review.md`.
- **Tena Link CTAs kept**, e.g. "(Click here to talk to a Tena Link medical professional.)". The mobile layer can map these to the escalate action.
- **Tradition filter.** Retrieval should filter religion chunks by `tradition` when the user's tradition is known, so answers don't mix traditions.
