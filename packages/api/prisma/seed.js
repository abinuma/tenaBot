import 'dotenv/config'
import bcrypt from 'bcrypt'
import prisma from '../src/config/database.js'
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

// ==========================================
// 2. STAFF (Super Admin)
// ==========================================
async function seedSuperAdmin() {
  const email = 'admin@tenalink.local'
  const passwordHash = await bcrypt.hash('admin!123', 12)

  const admin = await prisma.staff.upsert({
    where:  { email },
    update: {},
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
    const created = await prisma.category.upsert({
      where:  { slug: cat.slug },
      update: {},
      create: {
        slug: cat.slug,
        isActive: true,
        translations: {
          create: cat.translations,
        },
      },
    })
    console.log(`Seeded category: ${created.slug}`)
  }
}

// ==========================================
// 4. SAMPLE CONTENT (from healthInfo.js)
// ==========================================
async function seedContent() {
  // Look up the admin to use as author
  const admin = await prisma.staff.findUnique({
    where: { email: 'admin@tenalink.local' },
  })
  if (!admin) throw new Error('Super admin missing — run seedSuperAdmin first.')

  // Look up a category
  const category = await prisma.category.findUnique({
    where: { slug: 'family-planning' },
  })
  if (!category) throw new Error('Category missing — run seedCategories first.')

  // A sample piece of content with two translations
  const existing = await prisma.content.findFirst({
    where: {
      categoryId: category.id,
      authorId: admin.id,
      translations: { some: { title: 'What is family planning?' } },
    },
  })

  if (existing) {
    console.log('Sample content already exists, skipping.')
    return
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
            title: 'What is family planning?',
            body: 'Family planning allows individuals and couples to anticipate and attain their desired number of children, and the spacing and timing of their births.',
            status: 'PUBLISHED',
          },
          {
            langCode: 'am',
            title: 'የቤተሰብ ምጠባ ምንድን ነው?',
            body: 'የቤተሰብ ምጠባ ግለሰቦች እና ጥንዶች የሚፈልጉትን የልጆች ቁጥር እንዲያቅዱ ያስችላል።',
            status: 'PUBLISHED',
          },
        ],
      },
    },
  })

  console.log('Seeded sample content.')
}

// ==========================================
// MAIN
// ==========================================
async function main() {
  console.log('Starting seed...')
  await seedLanguages()
  await seedSuperAdmin()
  await seedCategories()
  await seedContent()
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