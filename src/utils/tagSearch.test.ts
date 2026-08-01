import { searchTags, visibleTags } from './tagSearch';
import { getTag } from './tags';

const labels = (query: string, options = {}) => searchTags(query, options).map(t => t.label);

test('an exact match ranks first', () => {
    expect(labels('sky')[0]).toBe('sky');
});

test('a multi-word prefix lands on the right tag', () => {
    // The old picker showed whatever substring matched first.
    expect(labels('blue h')[0]).toBe('blue hair');
});

test('a parenthesised artist is reachable by the part in the parens', () => {
    expect(labels('nlo')).toContain('nanashi (nlo)');
});

test('hyphenated queries normalize', () => {
    expect(labels('half-body')).toContain('half body');
});

test('an empty query returns nothing', () => {
    expect(searchTags('')).toEqual([]);
    expect(searchTags('   ')).toEqual([]);
});

test('results are capped', () => {
    expect(searchTags('a', { limit: 50 })).toHaveLength(50);
    expect(searchTags('a', { limit: 5 })).toHaveLength(5);
});

test('a query matching nothing returns nothing', () => {
    expect(searchTags('zzzzq')).toEqual([]);
});

test('usage count breaks ties within a bucket', () => {
    const plain = labels('hair', { limit: 5 });
    const boosted = labels('hair', { limit: 5, usage: { [plain[3]]: 99 } });
    expect(boosted[0]).toBe(plain[3]);
});

test('word-start beats mid-word substring', () => {
    const results = labels('body', { limit: 200 });
    const halfBody = results.indexOf('half body');
    const midWord = results.findIndex(l => /\w body/.test(l) === false && l.includes('body'));
    expect(halfBody).toBeGreaterThanOrEqual(0);
    if (midWord >= 0) expect(halfBody).toBeLessThan(midWord);
});

describe('nsfw gating', () => {
    test('adult tags are absent by default and present when asked for', () => {
        const hidden = visibleTags(false);
        const shown = visibleTags(true);
        expect(hidden.length).toBeLessThan(shown.length);
        expect(hidden.some(t => t.nsfw)).toBe(false);
    });

    test('a tag flagged by override is gated even though its category is not', () => {
        // `spread legs` is in poses.json as well, so a category-keyed gate leaks it.
        const tag = getTag('spread legs')!;
        expect(tag.categories).toContain('Poses/Actions (SFW and NSFW)');
        expect(visibleTags(false, ['Poses/Actions (SFW and NSFW)'])).not.toContain(tag);
        expect(visibleTags(true, ['Poses/Actions (SFW and NSFW)'])).toContain(tag);
    });

    test('search over a gated pool cannot surface a hidden tag', () => {
        const pool = visibleTags(false);
        expect(searchTags('spread legs', { pool })).toEqual([]);
        expect(searchTags('spread legs', { pool: visibleTags(true) }).length).toBeGreaterThan(0);
    });

    test('category filtering still works', () => {
        const artists = visibleTags(false, ['Artists/Style References']);
        expect(artists.length).toBeGreaterThan(2000);
        expect(artists.every(t => t.categories.includes('Artists/Style References'))).toBe(true);
    });
});
