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

describe('plural forms with one and two written out (Arabic) and one/other (English)', () => {
  const ar = (n: number) => interpolate('{n|مرحلة واحدة مكتملة|مرحلتين مكتملتين|مراحل مكتملة|مرحلة مكتملة|مرحلة مكتملة}', { n });
  it('writes one and two out, and agrees the adjective', () => {
    expect(ar(1)).toBe('مرحلة واحدة مكتملة');
    expect(ar(2)).toBe('مرحلتين مكتملتين');
    expect(ar(3)).toBe('3 مراحل مكتملة');
    expect(ar(10)).toBe('10 مراحل مكتملة');
    expect(ar(11)).toBe('11 مرحلة مكتملة');
    expect(ar(14)).toBe('14 مرحلة مكتملة');
    expect(ar(100)).toBe('100 مرحلة مكتملة');
    expect(ar(0)).toBe('0 مرحلة مكتملة');
  });
  it('gives English its singular and its verb', () => {
    expect(interpolate('{n|topic is|topics are} due', { n: 1 })).toBe('1 topic is due');
    expect(interpolate('{n|topic is|topics are} due', { n: 3 })).toBe('3 topics are due');
    expect(interpolate('{n|topic|topics}', { n: 0 })).toBe('0 topics');
  });
});
