import { wordList } from '../data/wordList';
import { TAGS, TAG_BY_SEARCH, getTag, norm, NSFW_EXTRA } from './tags';

describe('corpus invariants', () => {
    const allEntries = Object.entries(wordList).flatMap(([category, ids]) =>
        ids.map(id => ({ category, id }))
    );

    test('no entry is empty or untrimmed', () => {
        const bad = allEntries.filter(e => e.id !== e.id.trim() || e.id === '');
        expect(bad).toEqual([]);
    });

    test('no two ids differ only by case', () => {
        const seen = new Map<string, string>();
        const collisions: string[][] = [];
        for (const { id } of allEntries) {
            const lower = id.toLowerCase();
            const first = seen.get(lower);
            if (first === undefined) seen.set(lower, id);
            else if (first !== id) collisions.push([first, id]);
        }
        expect(collisions).toEqual([]);
    });

    test('every paren is escaped', () => {
        // An unescaped paren would parse as an attention group and split one tag into
        // several weighted tokens.
        const bad = allEntries.filter(e => /(^|[^\\])[()]/.test(e.id)).map(e => e.id);
        expect(bad).toEqual([]);
    });

    test('the corpus holds 2610 unique tags', () => {
        expect(TAGS.length).toBe(2610);
    });
});

describe('multi-category membership', () => {
    test('bokeh belongs to both of its categories', () => {
        const tag = getTag('bokeh');
        expect(tag).toBeDefined();
        expect(tag!.categories.slice().sort()).toEqual(
            ['Image Quality/Technical', 'Visual Effects']
        );
    });

    test('exactly 7 tags live in two categories', () => {
        const multi = TAGS.filter(t => t.categories.length > 1).map(t => t.id).sort();
        expect(multi).toEqual([
            'bokeh',
            'film grain',
            'modare',
            'sharp focus',
            'spread legs',
            'volumetric lighting',
            'yawning',
        ]);
    });
});

describe('escaped parens resolve from both directions', () => {
    test('an artist name is reachable by label and by raw id', () => {
        const byLabel = getTag('nanashi (nlo)');
        const byId = getTag('nanashi \\(nlo\\)');
        expect(byLabel).toBeDefined();
        expect(byId).toBe(byLabel);
        expect(byLabel!.label).toBe('nanashi (nlo)');
    });

    test('a parenthesised part is its own search key', () => {
        const tag = getTag('nanashi (nlo)')!;
        expect(tag.search).toEqual(expect.arrayContaining(['nanashi (nlo)', 'nanashi', 'nlo']));
    });

    test('all 511 escaped entries resolve', () => {
        // 510 shipped escaped; `hanako \(swimsuit\) \(blue archive\)` was the one
        // unescaped entry in the corpus and is now escaped like the rest.
        const escaped = TAGS.filter(t => t.id.includes('\\('));
        expect(escaped.length).toBe(511);
        expect(escaped.every(t => getTag(t.label) === t)).toBe(true);
    });
});

describe('normalization runs on both sides of a lookup', () => {
    test('half-body finds half body', () => {
        const hit = TAG_BY_SEARCH.get(norm('half-body'));
        expect(hit).toBeDefined();
        expect(hit!.map(t => t.id)).toContain('half body');
    });

    test('norm collapses case, hyphens, underscores and runs of space', () => {
        expect(norm('  Half-Body  Shot ')).toBe('half body shot');
        expect(norm('blue_archive')).toBe('blue archive');
    });
});

describe('nsfw classification', () => {
    test('every NSFW_EXTRA id exists in the corpus', () => {
        const missing = Array.from(NSFW_EXTRA).filter(id => getTag(id) === undefined);
        expect(missing).toEqual([]);
    });

    test('spread legs is caught despite also living in a SFW-named category', () => {
        const tag = getTag('spread legs')!;
        expect(tag.categories.length).toBe(2);
        expect(tag.nsfw).toBe(true);
    });

    test('an ordinary tag is not flagged', () => {
        expect(getTag('smile')!.nsfw).toBe(false);
    });
});
