import { Draft } from '../types';
import { Token, parsePrompt, serializePrompt } from './prompt';

/**
 * The parameters-block format A1111, Forge and Civitai exchange prompts in: the
 * positive line, an optional `Negative prompt:` line, then the generation settings
 * verbatim. Keeping `params` untouched is what lets an imported image round-trip
 * without losing its Steps/Sampler/Seed.
 */
export const toA1111 = (draft: Draft): string => {
    const lines = [serializePrompt(draft.positive)];
    if (draft.negative.length > 0) {
        lines.push(`Negative prompt: ${serializePrompt(draft.negative)}`);
    }
    if (draft.params.trim() !== '') lines.push(draft.params.trim());
    return lines.join('\n');
};

const NEGATIVE_LABEL = /^negative prompt:/i;

/** The settings line A1111 writes last. Matching on its leading key is enough. */
const PARAM_LINE =
    /^(Steps|Sampler|Schedule type|CFG scale|Seed|Size|Model hash|Model|Denoising strength|Clip skip|Hires upscale|Version|VAE|ADetailer)\s*:/i;

/** Prompts may wrap across lines; commas are the real separator. */
const toTokens = (lines: string[]): Token[] => parsePrompt(lines.join(', '));

export const parseA1111 = (
    text: string
): { positive: Token[]; negative: Token[]; params: string } => {
    const lines = text.replace(/\r\n/g, '\n').split('\n');

    const paramsAt = lines.findIndex(line => PARAM_LINE.test(line.trim()));
    const body = paramsAt === -1 ? lines : lines.slice(0, paramsAt);
    const params = paramsAt === -1 ? '' : lines.slice(paramsAt).join('\n').trim();

    const negativeAt = body.findIndex(line => NEGATIVE_LABEL.test(line.trim()));
    if (negativeAt === -1) {
        return { positive: toTokens(body), negative: [], params };
    }

    const negativeLines = body.slice(negativeAt);
    negativeLines[0] = negativeLines[0].trim().replace(NEGATIVE_LABEL, '');
    return {
        positive: toTokens(body.slice(0, negativeAt)),
        negative: toTokens(negativeLines),
        params,
    };
};

/** Pasted text and share links are untrusted input of unbounded length; anything
 *  larger than this is not a prompt, and parsing it would render thousands of chips
 *  and then throw on the synchronous localStorage write. */
export const MAX_IMPORT_BYTES = 100_000;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const readAscii = (bytes: Uint8Array, from: number, to: number): string => {
    let out = '';
    for (let i = from; i < to; i++) out += String.fromCharCode(bytes[i]);
    return out;
};

/** Browsers have TextDecoder; the jsdom test environment does not. PNG tEXt is
 *  Latin-1 by spec, so the fallback is exact there and ASCII-correct for iTXt. */
const decodeText = (bytes: Uint8Array): string =>
    typeof TextDecoder === 'undefined'
        ? readAscii(bytes, 0, bytes.length)
        : new TextDecoder().decode(bytes);

/**
 * Pull the A1111 `parameters` text out of a PNG's tEXt/iTXt chunks.
 *
 * Only this one format is read. ComfyUI embeds a node graph and NovelAI uses a
 * Comment chunk; both return null so the caller can say so, because guessing produces
 * a wrong prompt with no indication that anything went wrong.
 */
export const parsePngParameters = (buffer: ArrayBuffer): string | null => {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 8) return null;
    for (let i = 0; i < 8; i++) if (bytes[i] !== PNG_SIGNATURE[i]) return null;

    const view = new DataView(buffer);
    let offset = 8;

    while (offset + 8 <= bytes.length) {
        const length = view.getUint32(offset);
        // The length is a 32-bit field from an untrusted file: a corrupt or hostile
        // value would otherwise walk the loop off the end of the buffer.
        if (length < 0 || offset + 12 + length > bytes.length) return null;

        const type = readAscii(bytes, offset + 4, offset + 8);
        const dataStart = offset + 8;
        const dataEnd = dataStart + length;

        if (type === 'tEXt' || type === 'iTXt') {
            const nul = bytes.indexOf(0, dataStart);
            if (nul !== -1 && nul < dataEnd) {
                const keyword = readAscii(bytes, dataStart, nul);
                if (keyword === 'parameters') {
                    if (type === 'tEXt') return decodeText(bytes.subarray(nul + 1, dataEnd));
                    // iTXt: compression flag, compression method, language tag NUL,
                    // translated keyword NUL, then the text.
                    if (bytes[nul + 1] !== 0) return null; // compressed; not handled
                    const langEnd = bytes.indexOf(0, nul + 3);
                    if (langEnd === -1 || langEnd >= dataEnd) return null;
                    const translatedEnd = bytes.indexOf(0, langEnd + 1);
                    if (translatedEnd === -1 || translatedEnd >= dataEnd) return null;
                    return decodeText(bytes.subarray(translatedEnd + 1, dataEnd));
                }
            }
        }

        if (type === 'IEND') return null;
        offset = dataEnd + 4; // skip the CRC
    }

    return null;
};
