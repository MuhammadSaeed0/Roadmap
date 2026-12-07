test('same files have no differences', () => expect(compareTranslations({ a: 'A', b: { c: 'C' } }, { a: 'أ', b: { c: 'ج' } })).toEqual({ missing: [], extra: [], placeholders: [] }));
test('missing, extra and placeholders', () => expect(compareTranslations({ a: 'A', b: { c: 'Hi {{name}}' } }, { b: { c: 'أهلًا' }, d: 'د' })).toEqual({ missing: ['a'], extra: ['d'], placeholders: ['b.c'] }));
test('nested keys are dotted and sorted', () => expect(compareTranslations({ orders: { list: { empty: 'E', title: 'T' } }, z: 'Z' }, {}).missing).toEqual(['orders.list.empty', 'orders.list.title', 'z']));
test('placeholder order and spaces do not matter', () => expect(compareTranslations({ m: '{{a}} of {{b}}' }, { m: '{{ b }} من {{a}}' }).placeholders).toEqual([]));
test('a renamed placeholder is reported', () => expect(compareTranslations({ m: 'Saved by {{name}}' }, { m: 'اتحفظ بواسطة {{user}}' }).placeholders).toEqual(['m']));
