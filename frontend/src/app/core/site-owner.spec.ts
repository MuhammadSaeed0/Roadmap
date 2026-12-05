import { whatsappLocal, whatsappUrl } from './site-owner';

describe('site owner WhatsApp', () => {
  it('builds the wa.me link from the international number, and none from an empty one', () => {
    expect(whatsappUrl('201120939262')).toBe('https://wa.me/201120939262');
    expect(whatsappUrl('+20 112 093 9262')).toBe('https://wa.me/201120939262');
    expect(whatsappUrl('')).toBe('');
  });

  it('writes an Egyptian number the way people dial it at home', () => {
    expect(whatsappLocal('201120939262')).toBe('01120939262');
    expect(whatsappLocal('966500000000')).toBe('966500000000');
  });
});
