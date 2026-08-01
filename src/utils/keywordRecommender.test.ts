import { getRecommendedKeywords, unknownRecommenderTerms } from './keywordRecommender';

test('every recommender term exists in the corpus', () => {
    // Fourteen values shipped here did not, so clicking one produced a chip with no
    // category, no colour, and nothing for the NSFW gate to read.
    expect(unknownRecommenderTerms()).toEqual([]);
});

test('a known keyword yields its companions', () => {
    expect(getRecommendedKeywords(['1girl'])).toContain('solo');
});

test('already-selected keywords are not recommended back', () => {
    expect(getRecommendedKeywords(['masterpiece', 'best quality'])).not.toContain('masterpiece');
});

test('an unknown keyword falls back without erroring', () => {
    const out = getRecommendedKeywords(['<lora:x:0.8>']);
    expect(out.length).toBeGreaterThan(0);
    expect(unknownRecommenderTerms()).toEqual([]);
});

test('results are deduplicated and capped', () => {
    const out = getRecommendedKeywords(['bathroom', 'against glass'], 3);
    expect(out).toHaveLength(3);
    expect(new Set(out).size).toBe(3);
});

test('repeated calls return the same result', () => {
    // The old implementation sorted the imported wordList array in place with a random
    // comparator, so calling it reordered the picker as a side effect.
    const first = getRecommendedKeywords(['1girl', 'white hair']);
    for (let i = 0; i < 10; i++) {
        expect(getRecommendedKeywords(['1girl', 'white hair'])).toEqual(first);
    }
});
