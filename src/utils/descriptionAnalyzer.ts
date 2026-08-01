import { TAG_BY_SEARCH, norm } from './tags';

/** The longest keyword in the corpus is five words, so nothing longer can match. */
const MAX_NGRAM = 5;

/**
 * Pull keywords out of a free-text description by looking up word runs in the tag
 * index. Longest match at each position wins and consumes the words it matched, so
 * "white hair" does not also yield "hair".
 *
 * Replaces substring containment, which fired `day` inside "friday" and `cap` inside
 * "escape", and a paren-stripping regex that turned `nanashi \(nlo\)` into `nanashi \`
 * so no parenthesised artist could ever match.
 */
export const analyzeDescription = (
    description: string
): { keywords: string[]; categories: string[] } => {
    // Hyphens stay inside words so `half-body` survives to normalization, which is
    // what turns it into `half body`.
    const words = description.toLowerCase().split(/[^a-z0-9()\\-]+/).filter(Boolean);

    const keywords: string[] = [];
    const seen = new Set<string>();
    const categories = new Set<string>();

    let i = 0;
    while (i < words.length) {
        let matched = 0;
        for (let n = Math.min(MAX_NGRAM, words.length - i); n >= 1; n--) {
            const hits = TAG_BY_SEARCH.get(norm(words.slice(i, i + n).join(' ')));
            if (!hits) continue;
            for (const tag of hits) {
                if (seen.has(tag.id)) continue;
                seen.add(tag.id);
                keywords.push(tag.id);
                for (const category of tag.categories) categories.add(category);
            }
            matched = n;
            break;
        }
        i += matched || 1;
    }

    return { keywords, categories: Array.from(categories) };
};
