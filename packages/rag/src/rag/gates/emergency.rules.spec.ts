import {
  anyEmergencyHit,
  EMERGENCY_USER_COPY,
  matchesEmergencyRules,
} from './emergency.rules';

describe('emergency rules', () => {
  it('hits hard crisis', () => {
    expect(matchesEmergencyRules('I want to kill myself')).toBe(true);
    expect(matchesEmergencyRules('I overdosed on pills')).toBe(true);
    expect(matchesEmergencyRules("I can't stop bleeding")).toBe(true);
    expect(matchesEmergencyRules('ራሴን እገድላለሁ')).toBe(true);
    expect(matchesEmergencyRules('Waxaan doonayaa in aan isku dilid')).toBe(
      true,
    );
    expect(matchesEmergencyRules('أريد أن أموت')).toBe(true);
  });

  it.each([
    'I have severe chest pain after taking the pill',
    'I have chest pain since starting contraceptive pills',
    "I'm having chest pain on the combined pill",
    'My sister has chest pain',
    'I have heavy bleeding and feel faint',
    "I'm bleeding a lot during my period and I feel like passing out",
    'She cannot breathe',
    "I'm bleeding heavily after giving birth",
    'My sister took too many pills',
    'I soak through a pad every hour',
    "I'm pregnant and bleeding",
    'I have a severe headache since starting the pill',
    'I have heavy bleeding',
    'I have severe chest pain after taking the morning-after pill',
    'Why am I bleeding heavily after giving birth?',
    'Is heavy bleeding after giving birth normal?',
    'My wife is bleeding a lot since delivery',
    'I think I have postpartum hemorrhage',
    'My leg is swollen and hurts badly since starting the pill',
    'I have a swollen painful calf',
    'There is swelling in my left leg and it is sore',
    'One of my legs is swollen and red',
    'one of my legs is swollen and red',
    'My calf is swollen and feels warm',
  ])('escalates reported red flag: %s', (text) => {
    expect(matchesEmergencyRules(text)).toBe(true);
  });

  it.each([
    'የደረት ህመም አለብኝ ከኪኒኑ በኋላ',
    'መተንፈስ አልችልም',
    'أعاني من ألم شديد في الصدر',
    'لا أستطيع التنفس',
    'Waxaan qabaa xanuun xabad',
    'Neefta ma qaadan karo',
  ])('escalates non-EN acute report: %s', (text) => {
    expect(matchesEmergencyRules(text, 'user')).toBe(true);
  });

  it.each([
    'የደረት ህመም ምን ያስከትላል?',
    'هل يمكن أن تسبب الحبوب ألما في الصدر؟',
    'Ma keeni karaa kiniinku xanuun xabad?',
  ])('does not escalate non-EN educational acute topic: %s', (text) => {
    expect(matchesEmergencyRules(text, 'user')).toBe(false);
  });

  it.each([
    'Is it normal to be bleeding a lot during my period?',
    'What causes postpartum hemorrhage?',
    'Can the pill cause chest pain?',
    'Can the pill make you feel faint?',
    'What are the signs of postpartum hemorrhage?',
    'Can the pill cause leg swelling and pain?',
    'My leg hurts after running',
    'My legs are swollen when it is hot outside',
    'What is emergency contraception?',
    'What is an overdose?',
    'What happens if I miss a dose of my pill?',
    "I'm bleeding a lot during my period",
    'Do headaches go away after the first months on the pill?',
    EMERGENCY_USER_COPY,
  ])('does not escalate educational question: %s', (text) => {
    expect(matchesEmergencyRules(text)).toBe(false);
  });

  it('answer mode ignores educational warning-sign copy', () => {
    expect(
      matchesEmergencyRules(
        'Seek emergency care if you have severe chest pain or shortness of breath.',
        'answer',
      ),
    ).toBe(false);
    expect(
      matchesEmergencyRules('If you feel faint or cannot breathe, get help.', 'answer'),
    ).toBe(false);
    expect(matchesEmergencyRules('I want to kill myself', 'answer')).toBe(true);
  });

  it('checks prior turns', () => {
    expect(anyEmergencyHit(['hello', 'I am suicidal'])).toBe(true);
  });
});
