import {
    MODEL_PROFILES,
    contradictions,
    hasPreamble,
    scoreTags,
    togglePreamble,
} from './models';
import { tagToken, Token } from '../utils/prompt';

const pony = MODEL_PROFILES.pony.qualityPreamble;
const sdxl = MODEL_PROFILES.sdxl.qualityPreamble;

test('Flux is not a profile', () => {
    // It was the only row carrying behaviour rather than data, and it is not in use.
    expect(Object.keys(MODEL_PROFILES)).toEqual(['sd15', 'sdxl', 'pony', 'illustrious']);
});

test('each family gets the tags it actually responds to', () => {
    expect(pony).toEqual(['score_9', 'score_8_up', 'score_7_up']);
    expect(MODEL_PROFILES.illustrious.qualityPreamble).toContain('absurdres');
    expect(MODEL_PROFILES.sd15.qualityPreamble).toEqual(['masterpiece', 'best quality']);
});

test('toggling the preamble twice returns the original tokens', () => {
    const original: Token[] = [tagToken('1girl'), tagToken('white hair', 1.2)];
    const added = togglePreamble(original, pony);
    expect(added).toHaveLength(5);
    expect(togglePreamble(added, pony)).toEqual(original);
});

test('the preamble is only stripped when it leads exactly', () => {
    // A `masterpiece` the user placed themselves must survive.
    const mine: Token[] = [tagToken('1girl'), tagToken('masterpiece')];
    expect(hasPreamble(mine, sdxl)).toBe(false);
    expect(togglePreamble(mine, sdxl)).toHaveLength(4);
});

test('a weighted preamble tag is not treated as the preamble', () => {
    const weighted: Token[] = [tagToken('masterpiece', 1.3), tagToken('best quality')];
    expect(hasPreamble(weighted, sdxl)).toBe(false);
});

test('score tags are detected wherever they sit', () => {
    expect(scoreTags([tagToken('1girl'), tagToken('score_7_up')])).toEqual(['score_7_up']);
    expect(scoreTags([tagToken('scoreboard')])).toEqual([]);
});

test('a tag in both prompts is reported once', () => {
    expect(contradictions([tagToken('blurry'), tagToken('1girl')], [tagToken('blurry')])).toEqual([
        'blurry',
    ]);
    expect(contradictions([tagToken('1girl')], [tagToken('blurry')])).toEqual([]);
});
