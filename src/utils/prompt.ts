export type Token =
    | { kind: 'tag'; text: string; weight: number }
    | { kind: 'lora'; name: string; weight: number }
    | { kind: 'break' };

/** A1111's implicit step: `(x)` emphasises by 1.1, `[x]` de-emphasises by the same. */
const EMPHASIS = 1.1;

/** Weights are kept at two decimals so parse(serialize(t)) returns exactly t. */
const round = (w: number): number => Math.round(w * 100) / 100;

const TRAILING_WEIGHT = /^:\s*(-?\d*\.?\d+)$/;

const escape = (text: string): string => text.replace(/([()[\]])/g, '\\$1');

type Group = { open: '(' | '['; start: number };

/**
 * Read A1111/Forge prompt syntax into tokens.
 *
 * Handles attention groups and their nesting (weights multiply), explicit weights,
 * LoRA invocations and BREAK. Escaped parens are literal text — 511 corpus entries
 * carry them, so this is the common case, not an edge case.
 *
 * The explicit-weight suffix splits on the LAST colon and only counts when what
 * follows parses as a number. That is what keeps `swkl:d` and `a:n \(angrynum\)`
 * intact instead of shredding them into weighted fragments.
 */
export const parsePrompt = (input: string): Token[] => {
    const out: Token[] = [];
    const stack: Group[] = [];
    let buf = '';

    const flush = () => {
        const text = buf.trim();
        buf = '';
        if (text === '') return;
        if (text === 'BREAK') out.push({ kind: 'break' });
        else out.push({ kind: 'tag', text, weight: 1 });
    };

    const applyWeight = (from: number, multiplier: number) => {
        for (let i = from; i < out.length; i++) {
            const token = out[i];
            if (token.kind !== 'break') token.weight = round(token.weight * multiplier);
        }
    };

    /** Pull `:1.2` off the last tag in the group, if it is really a number. */
    const explicitFromLastToken = (from: number): number | undefined => {
        const last = out[out.length - 1];
        if (out.length <= from || !last || last.kind !== 'tag') return undefined;
        const colon = last.text.lastIndexOf(':');
        if (colon === -1) return undefined;
        const suffix = last.text.slice(colon + 1).trim();
        if (suffix === '' || !/^-?\d*\.?\d+$/.test(suffix)) return undefined;
        last.text = last.text.slice(0, colon).trim();
        return Number(suffix);
    };

    for (let i = 0; i < input.length; i++) {
        const char = input[i];

        if (char === '\\' && i + 1 < input.length) {
            buf += input[i + 1];
            i++;
            continue;
        }

        if (char === '(' || char === '[') {
            flush();
            stack.push({ open: char, start: out.length });
            continue;
        }

        if (char === ')' || char === ']') {
            const group = stack.pop();
            if (!group) {
                buf += char; // unbalanced: treat as literal
                continue;
            }
            // A weight can trail a nested group, as in `((a:1.2):.5)`.
            const trailing = buf.trim().match(TRAILING_WEIGHT);
            let explicit: number | undefined;
            if (trailing) {
                explicit = Number(trailing[1]);
                buf = '';
            } else {
                flush();
                explicit = explicitFromLastToken(group.start);
            }
            applyWeight(group.start, explicit ?? (group.open === '(' ? EMPHASIS : 1 / EMPHASIS));
            continue;
        }

        if (char === '<') {
            const close = input.indexOf('>', i);
            if (close !== -1) {
                flush();
                const parts = input.slice(i + 1, close).split(':');
                if (parts[0] === 'lora' && parts.length >= 2) {
                    const weight = Number(parts[2]);
                    out.push({
                        kind: 'lora',
                        name: parts[1],
                        weight: Number.isFinite(weight) ? round(weight) : 1,
                    });
                } else {
                    // Embeddings and anything else keep their literal form.
                    out.push({ kind: 'tag', text: input.slice(i, close + 1), weight: 1 });
                }
                i = close;
                continue;
            }
        }

        if (char === ',') {
            flush();
            continue;
        }

        buf += char;
    }

    flush();
    // Unclosed groups emphasise everything they opened, matching how A1111 reads them.
    while (stack.length) {
        const group = stack.pop()!;
        applyWeight(group.start, group.open === '(' ? EMPHASIS : 1 / EMPHASIS);
    }

    return out;
};

export const serializeToken = (token: Token): string => {
    if (token.kind === 'break') return 'BREAK';
    if (token.kind === 'lora') return `<lora:${token.name}:${token.weight}>`;
    const text = escape(token.text);
    return token.weight === 1 ? text : `(${text}:${token.weight})`;
};

export const serializePrompt = (tokens: Token[]): string =>
    tokens.map(serializeToken).join(', ');

/** Build a token from a corpus id or any raw string, without going through the parser. */
export const tagToken = (text: string, weight: number = 1): Token => ({
    kind: 'tag',
    text,
    weight: round(weight),
});

export const tokenText = (token: Token): string =>
    token.kind === 'tag' ? token.text : serializeToken(token);

export const WEIGHT_MIN = 0.1;
export const WEIGHT_MAX = 2;

export const stepWeight = (weight: number, delta: number): number =>
    round(Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, weight + delta)));
