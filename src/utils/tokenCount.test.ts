import { SOFT_LIMIT, approxTokens } from './tokenCount';
import { serializePrompt, tagToken } from './prompt';

test('an empty prompt counts nothing', () => {
    expect(approxTokens('')).toBe(0);
    expect(approxTokens('   ')).toBe(0);
});

test('each tag and its separator are counted', () => {
    // Two words plus the comma. Real CLIP would split `1girl` in two, so the heuristic
    // runs slightly low — the documented ceiling, and harmless for a boundary warning.
    expect(approxTokens('1girl, smile')).toBe(3);
});

test('weight syntax costs tokens, as it does in CLIP', () => {
    expect(approxTokens('(white hair:1.2)')).toBeGreaterThan(approxTokens('white hair'));
});

test('a long prompt crosses the soft limit', () => {
    const long = serializePrompt(
        Array.from({ length: 60 }, (_, i) => tagToken(`tag number ${i}`))
    );
    expect(approxTokens(long)).toBeGreaterThan(SOFT_LIMIT);
});

test('a short prompt stays under it', () => {
    const short = serializePrompt([tagToken('1girl'), tagToken('smile'), tagToken('white hair')]);
    expect(approxTokens(short)).toBeLessThan(SOFT_LIMIT);
});
