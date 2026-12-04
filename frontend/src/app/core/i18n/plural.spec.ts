import { interpolate } from './i18n.service';

describe('Arabic counts', () => {
  const t = (n: number) => interpolate('{n|مجال|مجالات|مجالًا}', { n });

  it('puts the noun in the form Arabic grammar wants for the number', () => {
    expect(t(1)).toBe('1 مجال');
    expect(t(3)).toBe('3 مجالات');
    expect(t(10)).toBe('10 مجالات');
    expect(t(11)).toBe('11 مجالًا');
    expect(t(99)).toBe('99 مجالًا');
    expect(t(100)).toBe('100 مجال');
    expect(t(103)).toBe('103 مجالات');
    expect(t(166)).toBe('166 مجالًا');
  });

  it('leaves a missing count as it is, and plain placeholders work as before', () => {
    expect(interpolate('{n|مجال|مجالات|مجالًا}', {})).toBe('{n|مجال|مجالات|مجالًا}');
    expect(interpolate('{a} من {b}', { a: 2, b: 5 })).toBe('2 من 5');
  });
});
