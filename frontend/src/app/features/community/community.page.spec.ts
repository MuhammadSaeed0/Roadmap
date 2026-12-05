import { groupKind } from './community.page';
import { beginnerFaqs } from './community.content';

describe('community page', () => {
  it('names the app the group link opens', () => {
    expect(groupKind('https://t.me/+AbC123')).toBe('telegram');
    expect(groupKind('https://chat.whatsapp.com/AbC123')).toBe('whatsapp');
    expect(groupKind('https://example.com/group')).toBe('group');
    expect(groupKind('not a link')).toBe('group');
  });

  it('has the same five beginner questions in both languages, with the same links', () => {
    const ar = beginnerFaqs('ar');
    const en = beginnerFaqs('en');
    expect(ar.length).toBe(5);
    expect(en.length).toBe(5);
    expect(ar.map(f => f.link?.path)).toEqual(en.map(f => f.link?.path));
  });
});
