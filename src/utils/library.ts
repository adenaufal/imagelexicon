import { Draft, Entry, Library, EMPTY_LIBRARY } from '../types';
import { LIBRARY_KEY } from '../hooks/useDraft';
import { serializePrompt } from './prompt';

/** A rolling window of what was actually copied. Deep enough to find this morning's
 *  prompt, shallow enough to stay under the storage quota. */
export const HISTORY_LIMIT = 50;

/**
 * crypto.randomUUID is undefined in a non-secure context, and server.js serves plain
 * http, so it would be missing on exactly the LAN address this app is used from.
 */
export const id = (): string =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const load = (): Library => {
    try {
        const raw = localStorage.getItem(LIBRARY_KEY);
        if (!raw) return EMPTY_LIBRARY;
        const parsed: unknown = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object') return EMPTY_LIBRARY;
        const candidate = parsed as Partial<Library>;
        return {
            saved: Array.isArray(candidate.saved) ? candidate.saved : [],
            history: Array.isArray(candidate.history) ? candidate.history : [],
        };
    } catch {
        return EMPTY_LIBRARY;
    }
};

/** Returns false when the browser refused the write, so the caller can say so rather
 *  than let the user believe their prompt was saved. */
export const save = (library: Library): boolean => {
    try {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
        return true;
    } catch {
        return false;
    }
};

export const entryFromDraft = (draft: Draft, name?: string): Entry => ({
    id: id(),
    ...(name === undefined ? {} : { name }),
    positive: draft.positive,
    negative: draft.negative,
    model: draft.model,
    params: draft.params,
    createdAt: Date.now(),
});

export const entryText = (entry: Entry): string =>
    [serializePrompt(entry.positive), serializePrompt(entry.negative)].join(' | ');

/**
 * Record an entry at the front of history. Copying the same prompt twice in a row is
 * a no-op rather than two identical rows.
 */
export const appendHistory = (library: Library, entry: Entry): Library => {
    const [newest] = library.history;
    if (newest !== undefined && entryText(newest) === entryText(entry)) return library;
    return { ...library, history: [entry, ...library.history].slice(0, HISTORY_LIMIT) };
};

export const matches = (entry: Entry, query: string): boolean => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return true;
    return `${entry.name ?? ''} ${entryText(entry)}`.toLowerCase().includes(needle);
};
