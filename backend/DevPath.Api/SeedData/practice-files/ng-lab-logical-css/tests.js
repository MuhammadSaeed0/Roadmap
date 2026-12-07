test('margin-left becomes margin-inline-start', () => expect(toLogical('margin-left: 8px;')).toBe('margin-inline-start: 8px;'));
test('padding and text-align', () => expect(toLogical('padding-right: 4px; text-align: left;')).toBe('padding-inline-end: 4px; text-align: start;'));
test('left and right positions', () => expect(toLogical('position: absolute; right: 0;')).toBe('position: absolute; inset-inline-end: 0;'));
test('float and borders', () => expect(toLogical('float: left; border-left: 1px solid red;')).toBe('float: inline-start; border-inline-start: 1px solid red;'));
test('text-align right and margin-right', () => expect(toLogical('text-align: right; margin-right: auto')).toBe('text-align: end; margin-inline-end: auto;'));
test('other declarations stay the same', () => expect(toLogical('margin-top: 2px; color: red;')).toBe('margin-top: 2px; color: red;'));
