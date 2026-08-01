import { wordList } from '../data/wordList';

export type Tag = {
    /** The raw string as it appears in the keyword JSON, e.g. `nanashi \(nlo\)`. */
    id: string;
    /** The id with prompt-syntax escapes removed, e.g. `nanashi (nlo)`. This is what
     *  the user sees on a chip and what a parsed prompt token carries. */
    label: string;
    /** Every category the tag belongs to. Seven tags genuinely live in two files. */
    categories: string[];
    /** Normalized lookup keys: the whole label plus each parenthesised part on its own,
     *  so `nlo` finds `nanashi (nlo)`. */
    search: string[];
    nsfw: boolean;
};

const NSFW_CATEGORY = 'Sexual Content/Actions';

/**
 * Tags that read as adult but live outside the adult category, so a gate keyed on
 * category alone would miss them. `spread legs` is the reason this exists: it is in
 * both poses.json and sexual-content.json, and the poses category is mixed by name
 * ("Poses/Actions (SFW and NSFW)").
 */
const NSFW_EXTRA = new Set([
    'breast press',
    'breasts on glass',
    'huge breasts',
    'large areolae',
    'puffy nipples',
    'spread legs',
]);

/**
 * Collapse the differences that should not affect a match: case, and hyphen vs
 * underscore vs space. Applied to both index keys and queries, so `half-body` finds
 * `half body` and `blue_archive` finds `blue archive`.
 */
export const norm = (s: string): string =>
    s.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();

/** `nanashi \(nlo\)` -> `nanashi (nlo)`. Escaping is re-applied only when serializing. */
export const unescapeParens = (id: string): string => id.replace(/\\([()])/g, '$1');

const searchKeys = (label: string): string[] => {
    const keys = new Set<string>([norm(label)]);
    const groups = label.match(/\(([^)]*)\)/g);
    if (groups) {
        for (const g of groups) keys.add(norm(g.slice(1, -1)));
        keys.add(norm(label.replace(/\([^)]*\)/g, '')));
    }
    keys.delete('');
    return Array.from(keys);
};

const byId = new Map<string, Tag>();

for (const [category, ids] of Object.entries(wordList)) {
    for (const id of ids) {
        const existing = byId.get(id);
        if (existing) {
            if (!existing.categories.includes(category)) existing.categories.push(category);
            continue;
        }
        const label = unescapeParens(id);
        byId.set(id, { id, label, categories: [category], search: searchKeys(label), nsfw: false });
    }
}

// Second pass: a tag's categories must be complete before it can be classified.
for (const tag of Array.from(byId.values())) {
    tag.nsfw = tag.categories.includes(NSFW_CATEGORY) || NSFW_EXTRA.has(tag.id);
}

export const TAGS: Tag[] = Array.from(byId.values());

export const TAG_BY_LABEL: Map<string, Tag> = new Map(TAGS.map(t => [t.label, t]));

export const TAG_BY_SEARCH: Map<string, Tag[]> = (() => {
    const m = new Map<string, Tag[]>();
    for (const tag of TAGS) {
        for (const key of tag.search) {
            const bucket = m.get(key);
            if (bucket) bucket.push(tag);
            else m.set(key, [tag]);
        }
    }
    return m;
})();

/**
 * The single way to go from a string to its Tag. Accepts either form — the escaped id
 * from the keyword JSON or the unescaped label a prompt token carries — because
 * unescaping an already-unescaped label is a no-op. Without this, the 510 entries
 * containing `\(` resolve from one direction only.
 */
export const getTag = (s: string): Tag | undefined => TAG_BY_LABEL.get(unescapeParens(s));

export { NSFW_EXTRA, NSFW_CATEGORY };
