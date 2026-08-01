import {
    HISTORY_LIMIT,
    appendHistory,
    entryFromDraft,
    id,
    load,
    matches,
    save,
} from './library';
import { LIBRARY_KEY } from '../hooks/useDraft';
import { EMPTY_DRAFT, EMPTY_LIBRARY, Entry, Library } from '../types';
import { tagToken } from './prompt';

beforeEach(() => localStorage.clear());

const entry = (text: string): Entry =>
    entryFromDraft({ ...EMPTY_DRAFT, positive: [tagToken(text)] });

test('ids are unique without crypto.randomUUID', () => {
    // randomUUID is undefined over plain http, which is how server.js serves the app.
    const ids = new Set(Array.from({ length: 500 }, id));
    expect(ids.size).toBe(500);
});

test('an absent or malformed library reads as empty', () => {
    expect(load()).toEqual(EMPTY_LIBRARY);
    localStorage.setItem(LIBRARY_KEY, '{oops');
    expect(load()).toEqual(EMPTY_LIBRARY);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify({ saved: 'nope' }));
    expect(load()).toEqual(EMPTY_LIBRARY);
});

test('a library round-trips through storage', () => {
    const library: Library = { saved: [entry('1girl')], history: [entry('smile')] };
    expect(save(library)).toBe(true);
    expect(load()).toEqual(library);
});

test('a refused write is reported rather than thrown', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(save(EMPTY_LIBRARY)).toBe(false);
    setItem.mockRestore();
});

test('history caps at the limit and evicts the oldest', () => {
    let library = EMPTY_LIBRARY;
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) library = appendHistory(library, entry(`tag${i}`));
    expect(library.history).toHaveLength(HISTORY_LIMIT);
    expect(library.history[0].positive[0]).toEqual(tagToken(`tag${HISTORY_LIMIT + 9}`));
});

test('re-copying the same prompt does not add a second row', () => {
    const first = appendHistory(EMPTY_LIBRARY, entry('1girl'));
    const second = appendHistory(first, entry('1girl'));
    expect(second.history).toHaveLength(1);
    expect(second).toBe(first);
});

test('a different prompt does add a row', () => {
    const first = appendHistory(EMPTY_LIBRARY, entry('1girl'));
    expect(appendHistory(first, entry('1boy')).history).toHaveLength(2);
});

test('appendHistory does not mutate its input', () => {
    const before = appendHistory(EMPTY_LIBRARY, entry('1girl'));
    const snapshot = before.history.length;
    appendHistory(before, entry('1boy'));
    expect(before.history).toHaveLength(snapshot);
});

test('search covers the name and both prompts', () => {
    const named = entryFromDraft(
        { ...EMPTY_DRAFT, positive: [tagToken('1girl')], negative: [tagToken('blurry')] },
        'night portrait'
    );
    expect(matches(named, '')).toBe(true);
    expect(matches(named, 'NIGHT')).toBe(true);
    expect(matches(named, '1girl')).toBe(true);
    expect(matches(named, 'blurry')).toBe(true);
    expect(matches(named, 'nothing here')).toBe(false);
});
