import { toA1111, parseA1111, parsePngParameters } from './a1111';
import { EMPTY_DRAFT } from '../types';
import { tagToken, serializePrompt } from './prompt';

describe('serialize', () => {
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
});

describe('parse', () => {
    const CIVITAI = [
        '(masterpiece:1.2), 1girl, nanashi \\(nlo\\), <lora:add_detail:0.6>',
        'Negative prompt: blurry, (worst quality:1.4), text',
        'Steps: 30, Sampler: DPM++ 2M, CFG scale: 7, Seed: 1234567890, Size: 832x1216',
    ].join('\n');

    test('a real parameters block splits into its three parts', () => {
        const result = parseA1111(CIVITAI);
        expect(serializePrompt(result.positive)).toBe(
            '(masterpiece:1.2), 1girl, nanashi \\(nlo\\), <lora:add_detail:0.6>'
        );
        expect(serializePrompt(result.negative)).toBe('blurry, (worst quality:1.4), text');
        expect(result.params).toContain('Seed: 1234567890');
    });

    test('a draft survives serialize then parse', () => {
        const draft = {
            ...EMPTY_DRAFT,
            positive: [tagToken('nanashi (nlo)', 1.2), tagToken('1girl')],
            negative: [tagToken('blurry')],
            params: 'Steps: 30',
        };
        const back = parseA1111(toA1111(draft));
        expect(back.positive).toEqual(draft.positive);
        expect(back.negative).toEqual(draft.negative);
        expect(back.params).toBe(draft.params);
    });

    test('a missing negative line is fine', () => {
        const result = parseA1111('1girl, smile\nSteps: 20');
        expect(result.negative).toEqual([]);
        expect(result.positive).toHaveLength(2);
    });

    test('doubled commas and stray whitespace do not create empty tags', () => {
        const result = parseA1111('1girl,, ,  smile ,');
        expect(result.positive).toEqual([tagToken('1girl'), tagToken('smile')]);
    });

    test('a prompt wrapped across lines is joined, not glued', () => {
        const result = parseA1111('1girl, smile\nwhite hair\nSteps: 20');
        expect(result.positive).toEqual([
            tagToken('1girl'),
            tagToken('smile'),
            tagToken('white hair'),
        ]);
    });

    test('text with no params line still parses', () => {
        expect(parseA1111('1girl, smile').positive).toHaveLength(2);
    });
});

describe('PNG metadata', () => {
    const png = (chunks: Array<{ type: string; data: number[] }>): ArrayBuffer => {
        const bytes: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        for (const chunk of chunks) {
            const len = chunk.data.length;
            bytes.push((len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255);
            for (const c of chunk.type) bytes.push(c.charCodeAt(0));
            bytes.push(...chunk.data);
            bytes.push(0, 0, 0, 0); // CRC, unchecked
        }
        return new Uint8Array(bytes).buffer;
    };

    const text = (keyword: string, value: string): number[] => [
        ...Array.from(keyword, c => c.charCodeAt(0)),
        0,
        ...Array.from(value, c => c.charCodeAt(0)),
    ];

    test('a tEXt parameters chunk is found', () => {
        const buffer = png([{ type: 'tEXt', data: text('parameters', '1girl\nSteps: 20') }]);
        expect(parsePngParameters(buffer)).toBe('1girl\nSteps: 20');
    });

    test('a non-PNG returns null rather than guessing', () => {
        expect(parsePngParameters(new Uint8Array([0xff, 0xd8, 0xff]).buffer)).toBeNull();
    });

    test('a PNG with no parameters chunk returns null', () => {
        // A NovelAI image carries its prompt under `Comment`, not `parameters`.
        const buffer = png([
            { type: 'tEXt', data: text('Comment', '{"prompt":"1girl"}') },
            { type: 'IEND', data: [] },
        ]);
        expect(parsePngParameters(buffer)).toBeNull();
    });

    test('a corrupt chunk length cannot walk off the end of the buffer', () => {
        const bytes = new Uint8Array([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
            0xff, 0xff, 0xff, 0xff, // length far past the end
            0x74, 0x45, 0x58, 0x74, // tEXt
        ]);
        expect(parsePngParameters(bytes.buffer)).toBeNull();
    });

    test('a truncated file returns null', () => {
        expect(parsePngParameters(new ArrayBuffer(4))).toBeNull();
    });
});
