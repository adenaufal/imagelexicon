import { getTag } from './tags';
import { Token, tokenText } from './prompt';

// A logical order for categories, so a prompt reads coherently.
const categoryOrder = [
    'Character Attributes',
    'Artists/Style References',
    'Visual Theme',
    'Setting/Environment',
    'Clothing/Appearance',
    'Physical Features',
    'Expressions/Emotions',
    'Poses/Actions (SFW and NSFW)',
    'Sexual Content/Actions',
    'Visual Effects',
    'Image Quality/Technical',
];

const rankOf = (keyword: string): number => {
    const tag = getTag(keyword);
    if (!tag) return categoryOrder.length; // custom or unknown terms sort last
    // A tag can belong to several categories; the first is stable and good enough
    // to order by. Add a primary-category field only if the order looks wrong.
    const index = categoryOrder.indexOf(tag.categories[0]);
    return index === -1 ? categoryOrder.length : index;
};

const isQuality = (keyword: string): boolean =>
    keyword.includes('masterpiece') ||
    keyword.includes('best quality') ||
    keyword.includes('good quality');

/**
 * Order keywords by category. Stable within a category, so a manual arrangement is
 * preserved except where categories interleave.
 */
export const sortByCategory = (keywords: string[]): string[] =>
    keywords
        .map((keyword, i) => ({ keyword, i, rank: rankOf(keyword) }))
        .sort((a, b) => a.rank - b.rank || a.i - b.i)
        .map(entry => entry.keyword);

/**
 * Same ordering over tokens, for the explicit "Sort by category" action. It is a
 * button rather than an automatic pass because the chips can be reordered by hand and
 * an automatic sort would silently undo every manual move.
 */
export const sortTokensByCategory = (tokens: Token[]): Token[] =>
    tokens
        .map((token, i) => ({ token, i, rank: rankOf(tokenText(token)) }))
        .sort((a, b) => a.rank - b.rank || a.i - b.i)
        .map(entry => entry.token);

/**
 * Build the prompt string. Every selected keyword appears — category selection
 * narrows what the picker offers, not what the prompt contains. Filtering the output
 * silently dropped already-chosen keywords with no visual cue.
 */
export const formatPrompt = (selectedKeywords: string[]): string => {
    if (selectedKeywords.length === 0) return '';
    const sorted = sortByCategory(selectedKeywords);
    const quality = sorted.filter(isQuality);
    const rest = sorted.filter(keyword => !isQuality(keyword));
    return [...quality, ...rest].join(', ');
};
