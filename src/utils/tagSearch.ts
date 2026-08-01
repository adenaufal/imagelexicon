import { Tag, TAGS, norm } from './tags';

/**
 * Ranked search over the tag index.
 *
 * Adding a tag is the most-repeated action in the app, and it used to be an unranked
 * substring slice over 2610 options — typing "blue h" surfaced whatever happened to
 * match first. Buckets are exact, then prefix, then word-start, then substring, tied
 * on how often this browser has used the tag.
 */
const EXACT = 0;
const PREFIX = 1;
const WORD_START = 2;
const SUBSTRING = 3;
const NO_MATCH = 4;

const scoreKey = (key: string, needle: string): number => {
    if (key === needle) return EXACT;
    if (key.startsWith(needle)) return PREFIX;
    const at = key.indexOf(needle);
    if (at === -1) return NO_MATCH;
    return key[at - 1] === ' ' ? WORD_START : SUBSTRING;
};

const scoreTag = (tag: Tag, needle: string): number => {
    let best = NO_MATCH;
    for (const key of tag.search) {
        const score = scoreKey(key, needle);
        if (score < best) best = score;
        if (best === EXACT) break;
    }
    return best;
};

export const searchTags = (
    query: string,
    options: { limit?: number; usage?: Record<string, number>; pool?: Tag[] } = {}
): Tag[] => {
    const needle = norm(query);
    if (needle === '') return [];

    const { limit = 50, usage = {}, pool = TAGS } = options;
    const hits: Array<{ tag: Tag; score: number }> = [];
    for (const tag of pool) {
        const score = scoreTag(tag, needle);
        if (score !== NO_MATCH) hits.push({ tag, score });
    }

    hits.sort(
        (a, b) =>
            a.score - b.score ||
            (usage[b.tag.label] ?? 0) - (usage[a.tag.label] ?? 0) ||
            a.tag.label.length - b.tag.label.length ||
            a.tag.label.localeCompare(b.tag.label)
    );

    return hits.slice(0, limit).map(hit => hit.tag);
};

export const visibleTags = (showNsfw: boolean, categories: string[] = []): Tag[] =>
    TAGS.filter(
        tag =>
            (showNsfw || !tag.nsfw) &&
            (categories.length === 0 || tag.categories.some(c => categories.includes(c)))
    );
