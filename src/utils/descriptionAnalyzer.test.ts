import { analyzeDescription } from './descriptionAnalyzer';
import { getTag } from './tags';

test('substrings of longer words no longer match', () => {
    // The old analyzer used `description.includes(keyword)`, so 'friday' matched `day`
    // and 'escape' matched `cap`.
    const { keywords } = analyzeDescription('escape from friday, foggy skyline');
    expect(keywords).not.toContain('cap');
    expect(keywords).not.toContain('day');
    expect(keywords).not.toContain('fog');
    expect(keywords).not.toContain('sky');
});

test('a parenthesised artist name matches', () => {
    // The old analyzer stripped `\(...\)` before comparing, turning `nanashi \(nlo\)`
    // into `nanashi \`, so none of the 511 escaped entries could ever match.
    const { keywords, categories } = analyzeDescription('art by nanashi (nlo)');
    expect(keywords).toContain('nanashi \\(nlo\\)');
    expect(categories).toContain('Artists/Style References');
});

test('hyphenated input matches its spaced keyword, once', () => {
    const { keywords } = analyzeDescription('half-body shot of a girl with white hair');
    expect(keywords.filter(k => k === 'half body')).toHaveLength(1);
    expect(keywords.filter(k => k === 'white hair')).toHaveLength(1);
});

test('the longest match at a position consumes its words', () => {
    // 'white hair' must not also yield a bare 'hair' from the same two words.
    const { keywords } = analyzeDescription('white hair');
    expect(keywords).toEqual(['white hair']);
});

test('quality tags are no longer appended unconditionally', () => {
    // The model-family preamble owns this now; SD1.5-era tags are wrong on Pony.
    const { keywords } = analyzeDescription('a quiet street');
    expect(keywords).not.toContain('masterpiece');
    expect(keywords).not.toContain('best quality');
});

test('every returned keyword resolves to a real tag', () => {
    const { keywords } = analyzeDescription('1girl with white hair in a bathroom, bokeh');
    expect(keywords.filter(k => getTag(k) === undefined)).toEqual([]);
});

test('an empty description yields nothing', () => {
    expect(analyzeDescription('')).toEqual({ keywords: [], categories: [] });
});
