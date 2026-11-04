# Amharic seed preparation validation report

**Database status:** Not connected. No seed, migration, or database write was run.

## Extracted data

- Source files: Chat_Bot.txt, Chat_Bot2.txt, Phase above (1).txt
- Topic/action records: 369 including repeats (304 distinct source codes)
- Heading questions: 106
- User-question/article pairs: 185
- App-download actions: 10
- User-input (`O`) actions: 23
- Excluded curly-brace blocks: 14
- Excluded gender-label occurrences: 2

## Review findings

- Repeated category/action codes: 62 (53 have identical labels/actions; 9 conflict).
- Duplicate heading records: 11.
- Question-parent codes without a category record: 15 (F1.1.1.1, F1.1.1.2, F1.1.1.3, F1.1.10.2, F1.1.2.3, F1.1.3.2, F1.1.4.2, F1.1.6.2, F2.1.1.2, F3.1.1.2, F3.1.1.4, M1.1.1.1, M2.1.1.1, M2.1.1.4, M2.1.4.3).
- Special actions repeated under the same parent and action type: 1 (schema permits one per parent).
- Questions missing source ordinals: 6; their position and text are preserved.
- User-question/article pairs with a missing answer: 0.
- Repeated question text under the same parent: 1 group(s).
- No repeated source entry was silently removed. Original wording and punctuation are preserved; only whitespace is normalized.

## Existing schema mapping

- Category.parentCategoryId represents hierarchy; source code has no dedicated schema field.
- CategoryTranslation stores Amharic name and heading; API validation limits heading to 500 characters.
- App-download code maps to CategoryActionType.APP_DOWNLOAD.
- O-marker maps to CategoryActionType.QUESTION_SUBMISSION and needs an Amharic submissionConfirmation under current validation.
- A user question maps to a navigable TOPIC child category; its answer maps to Content ARTICLE on that leaf, with an am ContentTranslation.
- Content.authorId requires an existing Staff. New Content should remain DRAFT, with its Amharic translation UNPUBLISHED until normal review/publishing.
- API validation limits article title to 250 characters and body to 20,000 characters.
- Current audience validation/filtering conflicts with the instruction to put audience only on root topics; this requires resolution before seeding.

## Seed readiness

The prepared importer defaults to preview and refuses `--apply` while any report issue or blocker remains. Review source conflicts, missing parent categories, O-marker confirmation text, audience behavior, special-action placement, and existing database matches first.
