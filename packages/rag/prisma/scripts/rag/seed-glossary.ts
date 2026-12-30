/**
 * Seed clinical (and empty religion placeholder) glossary terms.
 * Usage: npm run rag:seed-glossary
 */
import { PrismaClient } from '@prisma/client';

const CLINICAL: Array<{ canonicalEn: string; synonymsEn: string[] }> = [
  {
    canonicalEn: 'menstrual cycle',
    synonymsEn: ['period cycle', 'monthly cycle', 'menses cycle'],
  },
  {
    canonicalEn: 'menstruation',
    synonymsEn: ['period', 'menses', 'monthly bleeding'],
  },
  {
    canonicalEn: 'ovulation',
    synonymsEn: ['releasing an egg', 'egg release', 'fertile window peak'],
  },
  {
    canonicalEn: 'cortisol',
    synonymsEn: ['stress hormone'],
  },
  {
    canonicalEn: 'estrogen',
    synonymsEn: ['oestrogen'],
  },
  {
    canonicalEn: 'progesterone',
    synonymsEn: [],
  },
  {
    canonicalEn: 'PMS',
    synonymsEn: ['premenstrual syndrome', 'pre-menstrual syndrome'],
  },
  {
    canonicalEn: 'spotting',
    synonymsEn: ['intermenstrual bleeding', 'bleeding between periods'],
  },
  {
    canonicalEn: 'contraception',
    synonymsEn: ['birth control', 'family planning method'],
  },
  {
    canonicalEn: 'natural family planning',
    synonymsEn: ['NFP', 'fertility awareness', 'FABM'],
  },
  {
    canonicalEn: 'sexually transmitted infection',
    synonymsEn: ['STI', 'STD', 'sexually transmitted disease'],
  },
  {
    canonicalEn: 'emergency contraception',
    synonymsEn: ['morning after pill', 'Plan B'],
  },
  {
    canonicalEn: 'natural birth control',
    synonymsEn: [
      'fertility awareness method',
      'calendar method',
      'cervical mucus method',
      'basal body temperature method',
    ],
  },
  {
    canonicalEn: 'irregular menstrual cycle',
    synonymsEn: ['irregular periods', 'unpredictable cycle', 'oligomenorrhea'],
  },
  {
    canonicalEn: 'pregnancy warning signs',
    synonymsEn: [
      'danger signs in pregnancy',
      'pregnancy red flags',
      'when to seek care in pregnancy',
    ],
  },
  {
    canonicalEn: 'early menopause',
    synonymsEn: ['premature menopause', 'premature ovarian insufficiency'],
  },
  {
    canonicalEn: 'stress and fertility',
    synonymsEn: ['mental health and conception', 'stress affecting fertility'],
  },
];

const RELIGION: Array<{ canonicalEn: string; synonymsEn: string[] }> = [
  {
    canonicalEn: 'divorce',
    synonymsEn: ['dissolution of marriage', 'ending marriage', 'marital separation'],
  },
  {
    canonicalEn: 'purposes of marriage',
    synonymsEn: ['meaning of marriage', 'why marry', 'marriage covenant'],
  },
  {
    canonicalEn: 'mental health',
    synonymsEn: ['protecting mental health', 'emotional wellbeing', 'stewardship of mind'],
  },
  {
    canonicalEn: 'child rearing',
    synonymsEn: ['raising children', 'faith values for children', 'parenting with faith'],
  },
  {
    canonicalEn: 'virginity',
    synonymsEn: ['purity before marriage', 'sexual abstinence before marriage'],
  },
];

async function upsertDomain(
  prisma: PrismaClient,
  domain: string,
  terms: Array<{ canonicalEn: string; synonymsEn: string[] }>,
) {
  for (const term of terms) {
    await prisma.ragGlossaryTerm.upsert({
      where: {
        domain_canonicalEn: {
          domain,
          canonicalEn: term.canonicalEn,
        },
      },
      create: {
        domain,
        canonicalEn: term.canonicalEn,
        synonymsEn: term.synonymsEn,
      },
      update: { synonymsEn: term.synonymsEn },
    });
  }
  return prisma.ragGlossaryTerm.count({ where: { domain } });
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const clinicalCount = await upsertDomain(prisma, 'clinical', CLINICAL);
    const religionCount = await upsertDomain(prisma, 'religion', RELIGION);
    console.log(
      `Seeded glossary terms: clinical=${clinicalCount} religion=${religionCount}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
