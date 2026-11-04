import 'dotenv/config'
import bcrypt from 'bcrypt'
import prisma from '../src/config/database.js'
import healthContent from '../../bot/src/data/healthInfo.js'

// ==========================================
// 1. LANGUAGES
// ==========================================
async function seedLanguages() {
  const languages = [
    { code: 'en',  name: 'English' },
    { code: 'am',  name: 'Amharic' },
    { code: 'om',  name: 'Afaan Oromo' },
    { code: 'ti',  name: 'Tigrinya' },
    { code: 'sid', name: 'Sidaama' },
    { code: 'ktb', name: 'Kambaata' },
    { code: 'wal', name: 'Wolaita' },
  ]

  for (const lang of languages) {
    await prisma.language.upsert({
      where:  { code: lang.code },
      update: { name: lang.name },
      create: lang,
    })
  }

  console.log(`Seeded ${languages.length} languages.`)
}

async function seedAppDownloadCopy() {
  const copy = [
    {
      langCode: 'en',
      prompt: 'Choose where to get the TenaLink mobile app:',
      appStoreLabel: 'App Store',
      playStoreLabel: 'Google Play',
    },
    {
      langCode: 'am',
      prompt: 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦',
      appStoreLabel: 'App Store',
      playStoreLabel: 'Google Play',
    },
  ]

  for (const item of copy) {
      const { langCode, ...data } = item
    await prisma.appDownloadTranslation.upsert({
        where: { langCode_audienceGender: { langCode, audienceGender: 'generic' } },
      update: {},
        create: { langCode, audienceGender: 'generic', ...data },
    })
  }
  console.log(`Seeded app download copy for ${copy.length} languages.`)
}

async function seedQuestionSubmissionCopy() {
  const copy = [
    {
      langCode: 'en',
      buttonLabel: 'Send a question or idea',
      confirmationMessage: 'Thank you. Your question or idea has been sent to TenaLink staff for review. Please wait for a response.',
    },
    {
      langCode: 'am',
      buttonLabel: 'ጥያቄ ወይም ሀሳብ ይላኩ',
      confirmationMessage: 'እናመሰግናለን። ጥያቄዎ ወይም ሀሳብዎ ለቴናሊንክ ሰራተኞች ተልኳል። እባክዎ መልስ እስኪደርስዎ ይጠብቁ።',
    },
  ]

  for (const item of copy) {
    const { langCode, ...data } = item
    await prisma.questionSubmissionTranslation.upsert({
      where: { langCode },
      update: {},
      create: { langCode, ...data },
    })
  }
  console.log(`Seeded question / idea submission copy for ${copy.length} languages.`)
}

async function seedProfileOptions() {
  const options = [
    { type: 'AGE_GROUP', code: 'under_18', sortOrder: 10, en: 'Under 18', am: 'ከ18 ዓመት በታች' },
    { type: 'AGE_GROUP', code: '18_24', sortOrder: 20, en: '18–24', am: '18–24' },
    { type: 'AGE_GROUP', code: '25_34', sortOrder: 30, en: '25–34', am: '25–34' },
    { type: 'AGE_GROUP', code: '35_44', sortOrder: 40, en: '35–44', am: '35–44' },
    { type: 'AGE_GROUP', code: '45_plus', sortOrder: 50, en: '45 or older', am: '45 ወይም ከዚያ በላይ' },
    { type: 'RELIGION', code: 'protestant', sortOrder: 10, en: 'Protestant', am: 'ፕሮቴስታንት' },
    { type: 'RELIGION', code: 'muslim', sortOrder: 20, en: 'Muslim', am: 'ሙስሊም' },
    { type: 'RELIGION', code: 'orthodox', sortOrder: 30, en: 'Orthodox', am: 'ኦርቶዶክስ' },
    { type: 'RELIGION', code: 'catholic', sortOrder: 40, en: 'Catholic', am: 'ካቶሊክ' },
    { type: 'RELIGION', code: 'other', sortOrder: 50, en: 'Other', am: 'ሌላ' },
  ]
  for (const option of options) {
    const { en, am, ...data } = option
    const saved = await prisma.profileOption.upsert({
      where: { type_code: { type: data.type, code: data.code } },
      update: {},
      create: data,
    })
    for (const [langCode, label] of [['en', en], ['am', am]]) {
      await prisma.profileOptionTranslation.upsert({
        where: { optionId_langCode: { optionId: saved.id, langCode } },
        update: {},
        create: { optionId: saved.id, langCode, label },
      })
    }
  }
  console.log(`Seeded ${options.length} profile options.`)
}

// ==========================================
// 2. STAFF (Super Admin)
// ==========================================
async function seedSuperAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured before seeding the Super Admin.')
  }
  const passwordHash = await bcrypt.hash(password, 12)

  const admin = await prisma.staff.upsert({
    where:  { email },
    update: { passwordHash },
    create: {
      email,
      passwordHash,
      name: 'Super Admin',
      isActive: true,
      roles: {
        create: [{ role: 'SUPER_ADMIN' }],
      },
    },
  })

  console.log(`Seeded super admin: ${admin.email}`)
  return admin
}

// ==========================================
// 3. CATEGORIES + TRANSLATIONS
// ==========================================
async function seedCategories() {
  const categories = [
    {
      slug: 'products',
      translations: [
        { langCode: 'en', name: 'Products',           description: 'Information about health products' },
        { langCode: 'am', name: 'ምርቶች',              description: 'ስለ ጤና ምርቶች መረጃ' },
      ],
    },
    {
      slug: 'family-planning',
      translations: [
        { langCode: 'en', name: 'Family Planning',    description: 'Family planning methods and guidance' },
        { langCode: 'am', name: 'የቤተሰብ ምጠባ',        description: 'የቤተሰብ ምጠባ ዘዴዎች እና መመሪያ' },
      ],
    },
    {
      slug: 'maternal-health',
      translations: [
        { langCode: 'en', name: 'Maternal Health',    description: 'Health during pregnancy and after birth' },
        { langCode: 'am', name: 'የእናት ጤና',           description: 'በእርግዝና እና ከወሊድ በኋላ ጤና' },
      ],
    },
    {
      slug: 'reproductive-health',
      translations: [
        { langCode: 'en', name: 'Reproductive Health', description: 'Reproductive health information' },
        { langCode: 'am', name: 'የስነ-ምህረት ጤና',        description: 'የስነ-ምህረት ጤና መረጃ' },
      ],
    },
    {
      slug: 'menstrual-cycle',
      translations: [
        { langCode: 'en', name: 'Menstrual Cycle',     description: 'Understanding the menstrual cycle' },
        { langCode: 'am', name: 'የወር አበባ ዑደት',       description: 'የወር አበባ ዑደትን መረዳት' },
      ],
    },
  ]

  for (const cat of categories) {
    const existing = await prisma.category.findFirst({
      where: { slug: cat.slug, actionType: 'TOPIC' },
      select: { id: true, slug: true },
    })
    const created = existing ?? await prisma.category.create({
      data: {
        slug: cat.slug,
        isActive: true,
        actionType: 'TOPIC',
        translations: {
          create: cat.translations,
        },
      },
      select: { id: true, slug: true },
    })
    console.log(`Seeded category: ${created.slug}`)
  }
}

// ==========================================
// 4. CONTENT FROM healthInfo.js
// ==========================================
const CATEGORY_SLUG_MAP = {
  menstrualCycle: 'menstrual-cycle',
  familyPlanning: 'family-planning',
  maternalHealth: 'maternal-health',
  reproductiveHealth: 'reproductive-health',
  products: 'products',
}

async function seedContent(admin) {
  const categories = await prisma.category.findMany({
    where: { slug: { in: Object.values(CATEGORY_SLUG_MAP) }, actionType: 'TOPIC' },
  })
  const categoryBySlug = Object.fromEntries(categories.map(c => [c.slug, c]))

  let totalCreated = 0
  let totalSkipped = 0

  for (const [healthInfoKey, categorySlug] of Object.entries(CATEGORY_SLUG_MAP)) {
    const category = categoryBySlug[categorySlug]
    if (!category) {
      console.warn(`Category not found for slug: ${categorySlug}`)
      continue
    }

    const enData = healthContent.en[healthInfoKey]
    const amData = healthContent.am[healthInfoKey]

    if (!enData || !amData) {
      console.warn(`Missing language data for ${healthInfoKey}`)
      continue
    }

    for (const enSubtopic of enData.subtopics) {
      const amSubtopic = amData.subtopics.find(s => s.id === enSubtopic.id)
      if (!amSubtopic) {
        console.warn(`Missing Amharic translation for subtopic: ${enSubtopic.id}`)
        continue
      }

      const existing = await prisma.content.findFirst({
        where: {
          categoryId: category.id,
          authorId: admin.id,
          translations: { some: { title: enSubtopic.title, langCode: 'en' } },
        },
      })

      if (existing) {
        totalSkipped++
        continue
      }

      await prisma.content.create({
        data: {
          status: 'PUBLISHED',
          categoryId: category.id,
          authorId: admin.id,
          publishedAt: new Date(),
          translations: {
            create: [
              {
                langCode: 'en',
                title: enSubtopic.title,
                body: enSubtopic.description,
                mediaUrl: enSubtopic.videoUrl,
                status: 'PUBLISHED',
              },
              {
                langCode: 'am',
                title: amSubtopic.title,
                body: amSubtopic.description,
                mediaUrl: amSubtopic.videoUrl,
                status: 'PUBLISHED',
              },
            ],
          },
        },
      })
      totalCreated++
      console.log(`  Created: ${enSubtopic.title} (${categorySlug})`)
    }
  }

  console.log(`Content seeding complete. Created: ${totalCreated}, Skipped: ${totalSkipped}`)
}

// ==========================================
// MAIN
// ==========================================
async function main() {
  console.log('Starting seed...')
  await seedLanguages()
  await seedAppDownloadCopy()
  await seedQuestionSubmissionCopy()
  await seedProfileOptions()
  const admin = await seedSuperAdmin()
  await seedCategories()
  await seedContent(admin)
  console.log('Seed complete.')
}

main()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
