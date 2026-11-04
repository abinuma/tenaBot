/**
 * Prepared Amharic seed importer. Preview is the default; --apply is required
 * for database writes. It refuses to write while the source review report has
 * unresolved issues.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.resolve(here, '../../../docs/seed-preparation/amharic-seed-data.json');
const reportPath = path.resolve(here, '../../../docs/seed-preparation/validation-report.json');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const apply = process.argv.includes('--apply');

const unresolved = report.issues ?? [];
const blockers = report.seedBlockers ?? [];
if (!apply) {
  const reviewIssues = unresolved.reduce((counts, issue) => {
    counts[issue.kind] = (counts[issue.kind] ?? 0) + 1;
    return counts;
  }, {});
  console.log(JSON.stringify({
    mode: 'preview only; no database connection opened',
    categoryAndActionRecords: data.categories.length,
    questionArticlePairs: data.questionArticles.length,
    blockers,
    reviewIssues,
    nextStep: 'Resolve the source and schema blockers in validation-report.json before using --apply.',
  }, null, 2));
  process.exit(0);
}

const sourceCodeRows = new Map();
for (const row of data.categories) {
  const rows = sourceCodeRows.get(row.sourceCode) ?? [];
  rows.push(row);
  sourceCodeRows.set(row.sourceCode, rows);
  if (row.label.length > 150) throw new Error(`Category label exceeds the API limit for ${row.sourceCode}.`);
  if ((row.heading?.length ?? 0) > 500) throw new Error(`Heading exceeds the API limit for ${row.sourceCode}.`);
  if (row.kind === 'question_submission' && !row.submissionConfirmation?.trim()) {
    throw new Error(`Question-submission option ${row.sourceCode} has no source-provided confirmation text.`);
  }
}
for (const [code, rows] of sourceCodeRows) {
  const variants = new Set(rows.map(row => JSON.stringify([row.kind, row.label, row.heading ?? null])));
  if (variants.size > 1) throw new Error(`Conflicting source entries for ${code}.`);
}
for (const pair of data.questionArticles) {
  if (!pair.parentExists) throw new Error(`Question parent ${pair.parentSourceCode} is missing.`);
  if (pair.question.length > 250 || pair.answer.length > 20_000 || !pair.answer.trim()) {
    throw new Error(`Question/article exceeds API limits or has no answer under ${pair.parentSourceCode}.`);
  }
}
for (const rows of Object.values(data.headings)) {
  if (new Set(rows).size > 1) throw new Error('Conflicting heading text exists for a topic.');
}
if (blockers.length || unresolved.length) {
  throw new Error(`Seed refused: ${blockers.length + unresolved.length} unresolved review issue(s). See docs/seed-preparation/validation-report.json.`);
}

// Import only after the explicit --apply flag and clean review report.
const { default: db } = await import('../src/config/database.js');
try {
  const authorEmail = process.env.SEED_AUTHOR_EMAIL;
  if (!authorEmail) throw new Error('Set SEED_AUTHOR_EMAIL to an existing staff account before applying.');

  await db.$transaction(async tx => {
    const [language, author] = await Promise.all([
      tx.language.findUnique({ where: { code: 'am' } }),
      tx.staff.findUnique({ where: { email: authorEmail } }),
    ]);
    if (!language?.isActive) throw new Error('Active Amharic language (am) is required.');
    if (!author?.isActive) throw new Error('An active existing staff author is required.');

    const rows = data.categories;
    const categoriesByCode = new Map();
    const sorted = [...rows].sort((a, b) => a.sourceCode.split('.').length - b.sourceCode.split('.').length);
    for (const row of sorted) {
      const parentCategoryId = row.parentSourceCode ? categoriesByCode.get(row.parentSourceCode)?.id : null;
      if (row.parentSourceCode && !parentCategoryId) throw new Error(`Missing parent category ${row.parentSourceCode} for ${row.sourceCode}.`);
      const actionType = row.kind === 'app_download'
        ? 'APP_DOWNLOAD'
        : row.kind === 'question_submission' ? 'QUESTION_SUBMISSION' : 'TOPIC';
      const slug = `am-${row.sourceCode.toLowerCase().replaceAll('.', '-')}`;
      const found = await tx.category.findFirst({
        where: {
          slug,
          parentCategoryId,
          translations: { some: { langCode: 'am', name: row.label } },
        },
        include: { translations: true },
      });
      const category = found ?? await tx.category.create({
        data: {
          slug,
          parentCategoryId,
          sourceLangCode: 'am',
          actionType,
          // Per source instruction audience is assigned only at roots.
          targetGenders: parentCategoryId ? [] : [row.audience],
          translations: {
            create: [{
              langCode: 'am',
              name: row.label,
              heading: row.heading ?? null,
              submissionConfirmation: row.submissionConfirmation ?? null,
            }],
          },
        },
        include: { translations: true },
      });
      categoriesByCode.set(row.sourceCode, category);
    }

    for (const pair of data.questionArticles) {
      const parent = categoriesByCode.get(pair.parentSourceCode);
      if (!parent) throw new Error(`Missing question parent ${pair.parentSourceCode}.`);
      const questionHash = createHash('sha256').update(pair.question).digest('hex').slice(0, 12);
      const slug = `am-q-${pair.parentSourceCode.toLowerCase().replaceAll('.', '-')}-${questionHash}`;
      const questionCategory = await tx.category.findFirst({
        where: { slug, parentCategoryId: parent.id, translations: { some: { langCode: 'am', name: pair.question } } },
      }) ?? await tx.category.create({
        data: {
          slug,
          parentCategoryId: parent.id,
          sourceLangCode: 'am',
          actionType: 'TOPIC',
          targetGenders: [],
          translations: { create: [{ langCode: 'am', name: pair.question }] },
        },
      });
      const existing = await tx.content.findFirst({
        where: { categoryId: questionCategory.id, contentType: 'ARTICLE', translations: { some: { langCode: 'am', title: pair.question } } },
      });
      if (!existing) {
        await tx.content.create({
          data: {
            categoryId: questionCategory.id,
            sourceLangCode: 'am',
            contentType: 'ARTICLE',
            status: 'DRAFT',
            authorId: author.id,
            translations: { create: [{ langCode: 'am', title: pair.question, body: pair.answer, status: 'UNPUBLISHED' }] },
          },
        });
      }
    }
  });
  console.log('Amharic seed completed; content remains in DRAFT/UNPUBLISHED review states.');
} finally {
  await db.$disconnect();
}
