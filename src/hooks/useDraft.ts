import { useCallback, useEffect, useReducer, useState } from 'react';
import { Draft, EMPTY_DRAFT, ModelId } from '../types';
import { Token } from '../utils/prompt';
import { decodeDraft } from '../utils/share';
import { MAX_IMPORT_BYTES } from '../utils/a1111';

export const DRAFT_KEY = 'imagelexicon.draft.v1';
export const LIBRARY_KEY = 'imagelexicon.library.v1';
export const SETTINGS_KEY = 'imagelexicon.settings.v1';
/** Read by the inline script in index.html before the bundle parses, so a reset must
 *  not clear it mid-session or the DOM class and storage disagree. */
export const THEME_KEY = 'imagelexicon.theme';

export const KEYS = [DRAFT_KEY, LIBRARY_KEY, SETTINGS_KEY];

const UNDO_LIMIT = 30;

const MODELS: ModelId[] = ['sd15', 'sdxl', 'pony', 'illustrious'];

const isTokenArray = (value: unknown): value is Token[] =>
    Array.isArray(value) &&
    value.every(t => t !== null && typeof t === 'object' && typeof (t as Token).kind === 'string');

/**
 * Read the stored draft, tolerating anything. A truncated or hand-edited payload
 * yields an empty draft rather than a white screen with devtools as the only exit.
 *
 * Fields added after this key shipped are defaulted here, never migrated behind a new
 * key — bumping the version would silently discard the work the user already had.
 */
export const loadDraft = (): Draft => {
    try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return EMPTY_DRAFT;
        const parsed: unknown = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object') return EMPTY_DRAFT;
        const candidate = parsed as Partial<Draft>;
        if (!isTokenArray(candidate.positive)) return EMPTY_DRAFT;
        return {
            positive: candidate.positive,
            negative: isTokenArray(candidate.negative) ? candidate.negative : [],
            categories: Array.isArray(candidate.categories) ? candidate.categories : [],
            model: MODELS.includes(candidate.model as ModelId)
                ? (candidate.model as ModelId)
                : EMPTY_DRAFT.model,
            params: typeof candidate.params === 'string' ? candidate.params : '',
        };
    } catch {
        return EMPTY_DRAFT;
    }
};

type History = { past: Draft[]; present: Draft; future: Draft[] };

type Action =
    | { type: 'update'; patch: Partial<Draft> }
    | { type: 'replace'; draft: Draft }
    | { type: 'undo' }
    | { type: 'redo' };

const commit = (state: History, next: Draft): History => ({
    past: [...state.past, state.present].slice(-UNDO_LIMIT),
    present: next,
    future: [],
});

const reducer = (state: History, action: Action): History => {
    switch (action.type) {
        case 'update':
            return commit(state, { ...state.present, ...action.patch });
        case 'replace':
            return commit(state, action.draft);
        case 'undo': {
            const previous = state.past[state.past.length - 1];
            if (previous === undefined) return state;
            return {
                past: state.past.slice(0, -1),
                present: previous,
                future: [state.present, ...state.future],
            };
        }
        case 'redo': {
            const [next, ...rest] = state.future;
            if (next === undefined) return state;
            return { past: [...state.past, state.present], present: next, future: rest };
        }
    }
};

/**
 * A share link wins over the stored draft, exactly once. The URL is cleared straight
 * after so a later reload does not clobber whatever the user has since edited.
 */
const init = (): History => {
    const search = window.location.search;
    const shared = search.length <= MAX_IMPORT_BYTES ? decodeDraft(search) : null;
    return { past: [], present: shared ?? loadDraft(), future: [] };
};

/** Ctrl+Z inside a text field should undo the text, not the prompt. */
const isTextEntry = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    return el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable === true;
};

export const useDraft = () => {
    const [history, dispatch] = useReducer(reducer, undefined, init);
    const [storageError, setStorageError] = useState(false);

    const draft = history.present;

    useEffect(() => {
        try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
            setStorageError(false);
        } catch {
            // Quota or a private-mode restriction. The app keeps working in memory;
            // the caller surfaces this so the user knows the work is not being saved.
            setStorageError(true);
        }
    }, [draft]);

    useEffect(() => {
        if (window.location.search !== '') {
            window.history.replaceState(null, '', window.location.pathname);
        }
    }, []);

    const update = useCallback((patch: Partial<Draft>) => dispatch({ type: 'update', patch }), []);
    const replace = useCallback((next: Draft) => dispatch({ type: 'replace', draft: next }), []);
    const undo = useCallback(() => dispatch({ type: 'undo' }), []);
    const redo = useCallback(() => dispatch({ type: 'redo' }), []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
            if (isTextEntry(event.target)) return;
            event.preventDefault();
            if (event.shiftKey) redo();
            else undo();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [undo, redo]);

    const reset = useCallback(() => {
        for (const key of KEYS) {
            try {
                localStorage.removeItem(key);
            } catch {
                // Nothing useful to do; the reload below is the recovery either way.
            }
        }
        window.location.reload();
    }, []);

    return {
        draft,
        update,
        replace,
        undo,
        redo,
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
        storageError,
        reset,
    };
};
