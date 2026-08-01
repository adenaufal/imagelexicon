import { getTag } from './tags';

/**
 * Hand-picked companions. Every key and value must resolve to a real tag — a
 * recommendation outside the corpus produces a chip with no category, no colour and
 * nothing for the NSFW gate to read. Fourteen values shipped here did not exist and
 * have been removed.
 */
const keywordPairs: Record<string, string[]> = {
    '1boy': ['solo'],
    '1girl': ['solo'],

    enosan: ['detailed'],
    photorealistic: ['detailed'],
    'white theme': ['minimalist'],

    'huge breasts': ['cleavage'],
    'white hair': ['pale skin'],
    'pink hair': ['pink eyes'],

    bathroom: ['tile wall', 'steam'],
    'against glass': ['condensation', 'hand on glass'],

    masterpiece: ['best quality'],
    'best quality': ['masterpiece'],
};

const FALLBACK = ['masterpiece', 'best quality', 'detailed'];

export const getRecommendedKeywords = (
    selectedKeywords: string[],
    maxRecommendations: number = 6
): string[] => {
    const candidates: string[] = [];
    for (const keyword of selectedKeywords) {
        const pairs = keywordPairs[keyword];
        if (pairs) candidates.push(...pairs);
    }
    if (candidates.length < 3) candidates.push(...FALLBACK);

    const seen = new Set(selectedKeywords);
    const out: string[] = [];
    for (const candidate of candidates) {
        if (seen.has(candidate)) continue;
        seen.add(candidate);
        out.push(candidate);
    }
    return out.slice(0, maxRecommendations);
};

export const RECOMMENDER_VOCABULARY = Object.entries(keywordPairs)
    .flatMap(([key, values]) => [key, ...values])
    .concat(FALLBACK)
    .filter((v, i, a) => a.indexOf(v) === i);

export const unknownRecommenderTerms = (): string[] =>
    RECOMMENDER_VOCABULARY.filter(term => getTag(term) === undefined);
