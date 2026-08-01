import { encodeDraft, decodeDraft } from './share';
import { EMPTY_DRAFT } from '../types';
import { tagToken } from './prompt';

test('a draft survives encode then decode', () => {
    const draft = {
        ...EMPTY_DRAFT,
        positive: [tagToken('nanashi (nlo)', 1.2), tagToken('1girl')],
        negative: [tagToken('blurry')],
        model: 'pony' as const,
    };
    const back = decodeDraft(encodeDraft(draft))!;
    expect(back.positive).toEqual(draft.positive);
    expect(back.negative).toEqual(draft.negative);
    expect(back.model).toBe('pony');
});

test('escaped parens and ampersands survive the URL', () => {
    // & would terminate a parameter if the encoding were hand-rolled.
    const draft = { ...EMPTY_DRAFT, positive: [tagToken('rock & roll'), tagToken('a (b)')] };
    const back = decodeDraft(encodeDraft(draft))!;
    expect(back.positive).toEqual(draft.positive);
});

test('a LoRA and a BREAK survive', () => {
    const draft = {
        ...EMPTY_DRAFT,
        positive: [
            tagToken('1girl'),
            { kind: 'break' as const },
            { kind: 'lora' as const, name: 'add_detail', weight: 0.6 },
        ],
    };
    expect(decodeDraft(encodeDraft(draft))!.positive).toEqual(draft.positive);
});

test('a query string with no prompt is not a share link', () => {
    expect(decodeDraft('')).toBeNull();
    expect(decodeDraft('foo=bar')).toBeNull();
});

test('an unknown model falls back instead of being trusted', () => {
    const encoded = encodeDraft({ ...EMPTY_DRAFT, positive: [tagToken('1girl')] });
    expect(decodeDraft(encoded.replace('m=sdxl', 'm=flux'))!.model).toBe('sdxl');
});
