import { formatPrompt, sortByCategory } from './promptFormatter';

test('a keyword in two categories is not dropped from the output', () => {
    // `bokeh` is in both Visual Effects and Image Quality/Technical. The old formatter
    // filtered the output by selected category and returned '' for this input.
    const prompt = formatPrompt(['bokeh', '1girl']);
    expect(prompt).toContain('bokeh');
    expect(prompt).toContain('1girl');
});

test('keywords are ordered by category', () => {
    // Character Attributes precedes Setting/Environment precedes Visual Effects.
    expect(sortByCategory(['bokeh', 'bathroom', '1girl'])).toEqual([
        '1girl',
        'bathroom',
        'bokeh',
    ]);
});

test('quality tags are hoisted to the front', () => {
    expect(formatPrompt(['1girl', 'masterpiece'])).toBe('masterpiece, 1girl');
});

test('unknown terms sort last but survive', () => {
    const sorted = sortByCategory(['<lora:x:0.8>', '1girl']);
    expect(sorted).toEqual(['1girl', '<lora:x:0.8>']);
});

test('order is stable within a category', () => {
    expect(sortByCategory(['2girls', '1girl', '1boy'])).toEqual(['2girls', '1girl', '1boy']);
});

test('an empty selection produces an empty prompt', () => {
    expect(formatPrompt([])).toBe('');
});
