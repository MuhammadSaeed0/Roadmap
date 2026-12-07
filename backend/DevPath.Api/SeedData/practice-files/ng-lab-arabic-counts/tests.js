test('zero, one and two have their own words', () => expect([formatTasks(0, 'latn'), formatTasks(1, 'arab'), formatTasks(2, 'latn')]).toEqual(['ولا مهمة', 'مهمة واحدة', 'مهمتين']));
test('3 to 10 use few', () => expect([formatTasks(3, 'latn'), formatTasks(10, 'arab')]).toEqual(['3 مهام', '١٠ مهام']));
test('11 to 99 use many', () => expect([formatTasks(11, 'latn'), formatTasks(25, 'arab')]).toEqual(['11 مهمة', '٢٥ مهمة']));
test('100 and 1000 use other with separators', () => expect([formatTasks(100, 'latn'), formatTasks(1000, 'arab')]).toEqual(['100 مهمة', '١٬٠٠٠ مهمة']));
test('103 is few again', () => expect(formatTasks(103, 'latn')).toBe('103 مهام'));
