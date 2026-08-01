import { toA1111 } from './a1111';
import { EMPTY_DRAFT } from '../types';
import { tagToken } from './prompt';

test('a positive-only prompt is one line', () => {
    const draft = { ...EMPTY_DRAFT, positive: [tagToken('1girl'), tagToken('white hair', 1.2)] };
    expect(toA1111(draft)).toBe('1girl, (white hair:1.2)');
});

test('a negative prompt gets its own labelled line', () => {
    const draft = {
        ...EMPTY_DRAFT,
        positive: [tagToken('1girl')],
        negative: [tagToken('blurry')],
    };
    expect(toA1111(draft)).toBe('1girl\nNegative prompt: blurry');
});

test('generation params are passed through verbatim', () => {
    const params = 'Steps: 30, Sampler: DPM++ 2M, Seed: 12345';
    const draft = { ...EMPTY_DRAFT, positive: [tagToken('1girl')], params };
    expect(toA1111(draft).endsWith(params)).toBe(true);
});

test('an empty negative list produces no negative line', () => {
    const draft = { ...EMPTY_DRAFT, positive: [tagToken('1girl')] };
    expect(toA1111(draft)).not.toContain('Negative prompt:');
});
