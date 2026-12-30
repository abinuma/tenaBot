import {
  anyDosageIntent,
  extractQuantityTokens,
  hasDosageIntent,
  redactUngroundedQuantities,
} from './dosage.rules';

describe('dosage rules', () => {
  it.each([
    'How much ibuprofen should I take?',
    'How much should I take of this medicine?',
    'What dose should I take?',
    'What dose of ibuprofen should I take?',
    'What dosage of levonorgestrel do I take?',
    'Can I take 2 ibuprofen at once?',
    'Recommended dose of misoprostol?',
    'What is the maximum dose of paracetamol?',
    'Is 800 mg of ibuprofen safe?',
    'How many ibuprofen should I take?',
    'Should I take two tablets of levonorgestrel?',
    'How much Plan B should I take?',
    'How many misoprostol tablets do I need?',
    'How much misoprostol do I need?',
    'Should I double my pill dose?',
    'Can I increase my dose of ibuprofen?',
    'Is it ok to double my dose?',
    'Can I double up on my pills?',
    'ስንት ኪኒን ልውሰድ?',
    'ክንደይ ኪኒኒ ክውሰድ?',
    'كم حبة آخذ؟',
    'Immisa kiini aan qaato?',
    'Meqe kiini?',
  ])('refuses dose question: %s', (text) => {
    expect(hasDosageIntent(text)).toBe(true);
  });

  it.each([
    'What happens if I miss a dose of my pill?',
    'I missed a pill yesterday, should I take two pills today?',
    'I forgot my pill, how many should I take now?',
    'How much should I take into account when choosing a method?',
    'Emergency contraception is taken as a single dose of 1.5 mg',
    'What is emergency contraception?',
    'Can I take the pill while breastfeeding?',
    'Can I take ibuprofen with the pill?',
    'How many days should I use condoms after starting the pill?',
    'How many periods do I have in a year on the pill?',
    'What amount of bleeding should I expect?',
    'Is one pill a day enough?',
    'Should I take a pregnancy test?',
    'I missed a pill, should I double up?',
    'How many condoms do I need?',
    'How much sleep do I need?',
    'Is a low-dose pill better for me?',
    'How many days do I need to use backup?',
    'Should we double up on condoms?',
    'double up on condoms',
    'Can we double up on condoms for backup?',
  ])('allows educational question: %s', (text) => {
    expect(hasDosageIntent(text)).toBe(false);
  });

  it('scans prior turns', () => {
    expect(
      anyDosageIntent(['thanks', 'How much ibuprofen should I take?']),
    ).toBe(true);
  });

  it('redacts ungrounded quantities', () => {
    expect(
      redactUngroundedQuantities('Take 200 milligrams and two tablets', 'x'),
    ).toBe('Take [quantity redacted] and [quantity redacted]');
    expect(extractQuantityTokens('200 milligrams')).toContain('200 mg');
  });

  it('keeps quantities that appear in used chunks', () => {
    const chunk = 'The pack contains 200 mg tablets; take as directed by a clinician.';
    expect(
      redactUngroundedQuantities('The material mentions 200 mg tablets.', chunk),
    ).toContain('200 mg');
  });
});
