import { mapUserReligionToTradition } from './map-tradition';

describe('mapUserReligionToTradition', () => {
  it('maps catholic and islam/muslim', () => {
    expect(mapUserReligionToTradition('catholic')).toBe('catholic');
    expect(mapUserReligionToTradition('islam')).toBe('muslim');
    expect(mapUserReligionToTradition('muslim')).toBe('muslim');
  });

  it('maps protestant family to protestant', () => {
    expect(mapUserReligionToTradition('protestant')).toBe('protestant');
    expect(mapUserReligionToTradition('adventist')).toBe('protestant');
    expect(mapUserReligionToTradition('orthodox')).toBe('protestant');
  });

  it('fails closed for other / missing', () => {
    expect(mapUserReligionToTradition('other')).toBeNull();
    expect(mapUserReligionToTradition(null)).toBeNull();
    expect(mapUserReligionToTradition(undefined)).toBeNull();
  });
});
