import { wordList } from '../data/wordList';
import { parsePrompt, serializePrompt, stepWeight, Token } from './prompt';

test('every corpus entry survives a round trip', () => {
    // 511 entries carry escaped parens and 2 carry a colon. If the parser shreds any
    // of them, chips and saved prompts silently change what the user picked.
    const entries = Object.values(wordList).flat();
    const broken = entries.filter(raw => serializePrompt(parsePrompt(raw)) !== raw);
    expect(broken).toEqual([]);
    expect(entries.length).toBeGreaterThan(2600);
});

test('the reference prompt parses into its five tokens', () => {
    expect(parsePrompt('(a:1.2), [b], <lora:x:0.8>, BREAK, swkl:d')).toEqual([
        { kind: 'tag', text: 'a', weight: 1.2 },
        { kind: 'tag', text: 'b', weight: 0.91 },
        { kind: 'lora', name: 'x', weight: 0.8 },
        { kind: 'break' },
        { kind: 'tag', text: 'swkl:d', weight: 1 },
    ]);
});

test('a colon that is not a weight is left alone', () => {
    // `swkl:d` and `a:n \(angrynum\)` are real corpus entries. Splitting on the first
    // colon, or on a non-numeric suffix, would corrupt both.
    expect(parsePrompt('(swkl:d)')).toEqual([{ kind: 'tag', text: 'swkl:d', weight: 1.1 }]);
    expect(parsePrompt('a:n \\(angrynum\\)')).toEqual([
        { kind: 'tag', text: 'a:n (angrynum)', weight: 1 },
    ]);
});

test('nested groups multiply', () => {
    expect(parsePrompt('((x))')).toEqual([{ kind: 'tag', text: 'x', weight: 1.21 }]);
    expect(parsePrompt('((a:1.2):.5)')).toEqual([{ kind: 'tag', text: 'a', weight: 0.6 }]);
    expect(parsePrompt('[[x]]')).toEqual([{ kind: 'tag', text: 'x', weight: 0.83 }]);
});

test('a group weight applies to every tag inside it', () => {
    expect(parsePrompt('(a, b:1.3)')).toEqual([
        { kind: 'tag', text: 'a', weight: 1.3 },
        { kind: 'tag', text: 'b', weight: 1.3 },
    ]);
});

test('escaped parens are literal text, not attention', () => {
    expect(parsePrompt('nanashi \\(nlo\\)')).toEqual([
        { kind: 'tag', text: 'nanashi (nlo)', weight: 1 },
    ]);
    expect(serializePrompt(parsePrompt('nanashi \\(nlo\\)'))).toBe('nanashi \\(nlo\\)');
});

test('weight 1 serializes bare', () => {
    expect(serializePrompt([{ kind: 'tag', text: '1girl', weight: 1 }])).toBe('1girl');
    expect(serializePrompt([{ kind: 'tag', text: '1girl', weight: 1.3 }])).toBe('(1girl:1.3)');
});

test('serialize re-escapes parens so the result reparses identically', () => {
    const tokens: Token[] = [
        { kind: 'tag', text: 'nanashi (nlo)', weight: 1.2 },
        { kind: 'lora', name: 'add_detail', weight: 0.6 },
        { kind: 'break' },
        { kind: 'tag', text: 'swkl:d', weight: 1 },
    ];
    expect(parsePrompt(serializePrompt(tokens))).toEqual(tokens);
});

test('an unbalanced group does not lose its tags', () => {
    expect(parsePrompt('(a, b')).toEqual([
        { kind: 'tag', text: 'a', weight: 1.1 },
        { kind: 'tag', text: 'b', weight: 1.1 },
    ]);
});

test('empty and whitespace input yield no tokens', () => {
    expect(parsePrompt('')).toEqual([]);
    expect(parsePrompt('  ,  ,  ')).toEqual([]);
});

test('weight stepping clamps to the usable range', () => {
    expect(stepWeight(1, 0.1)).toBe(1.1);
    expect(stepWeight(1.95, 0.1)).toBe(2);
    expect(stepWeight(0.15, -0.1)).toBe(0.1);
});
