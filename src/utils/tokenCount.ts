/**
 * CLIP processes a prompt in 75-token chunks; anything past the boundary lands in a
 * second chunk the model weighs separately, which is worth seeing before it happens.
 */
export const SOFT_LIMIT = 75;

/**
 * ponytail: word-and-punctuation heuristic, not a real CLIP BPE tokenizer. The number
 * answers one question — am I near the boundary — and this answers it identically at
 * 71 vs 74. The exact version costs a ~525KB committed vocab file, a byte-level BPE
 * implementation, a lazy fetch with a fallback shown until it resolves, and a
 * correctness check that needs a real A1111 install to verify against. Build it the
 * first time a prompt silently loses its tail.
 */
export const approxTokens = (text: string): number => {
    if (text.trim() === '') return 0;
    const words = text.split(/[^A-Za-z0-9]+/).filter(Boolean).length;
    const punctuation = (text.match(/[,()[\]:<>|]/g) ?? []).length;
    return words + punctuation;
};
