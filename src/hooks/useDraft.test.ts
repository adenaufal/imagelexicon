import { DRAFT_KEY, loadDraft } from './useDraft';
import { EMPTY_DRAFT } from '../types';

beforeEach(() => localStorage.clear());

test('nothing stored yields an empty draft', () => {
    expect(loadDraft()).toEqual(EMPTY_DRAFT);
});

test('a valid draft round-trips', () => {
    const stored = {
        positive: [{ kind: 'tag', text: '1girl', weight: 1.2 }],
        negative: [{ kind: 'tag', text: 'blurry', weight: 1 }],
        categories: ['Character Attributes'],
        model: 'pony',
        params: 'Steps: 30, Sampler: DPM++ 2M',
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
    expect(loadDraft()).toEqual(stored);
});

test('malformed JSON yields an empty draft instead of throwing', () => {
    // Without this guard the app white-screens on boot with devtools as the only exit.
    localStorage.setItem(DRAFT_KEY, '{oops');
    expect(loadDraft()).toEqual(EMPTY_DRAFT);
});

test('a wrong-shaped payload yields an empty draft', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ positive: 'not an array' }));
    expect(loadDraft()).toEqual(EMPTY_DRAFT);
});

test('fields added after this key shipped are defaulted, not migrated', () => {
    // A draft saved before `model` and `params` existed must survive intact. Bumping
    // the key version instead would discard the user's work on the deploy that added
    // the dropdown.
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ positive: [{ kind: 'tag', text: '1girl', weight: 1 }] })
    );
    const draft = loadDraft();
    expect(draft.positive).toHaveLength(1);
    expect(draft.model).toBe('sdxl');
    expect(draft.params).toBe('');
    expect(draft.negative).toEqual([]);
});

test('an unknown model falls back rather than persisting a bad id', () => {
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ positive: [], model: 'flux-that-was-removed' })
    );
    expect(loadDraft().model).toBe('sdxl');
});
