# ImageLexicon — implementation plan

**Status: all six phases built** on `feat/prompt-engine`. 112 tests across 13 suites green,
`tsc --noEmit` exits 0, `npm run build` compiles with no warnings.

**Not verified in a real browser.** Playwright has no Chrome installed on this machine, so
everything below is covered by jsdom render tests and unit tests only. The three things that
genuinely need a browser: dark mode at first paint, the `<dialog>` focus trap and PNG drag-drop,
and `content-visibility` on the artist list. Run `npx playwright install chrome` to check them.

*Deviations from the plan as written:*

- **4.2** — the library is its own card rather than a tab. The plan said "a tab toggle, not a
  route" to rule out react-router; an always-visible card rules it out with one less piece of state.
- **6.1** — dark mode remaps the handful of surface utilities under `.dark` in `index.css`
  instead of adding a `dark:` variant to every element. The plan's own risk list flagged
  "one missed element renders white-on-white, and no test can catch this"; remapping the utility
  removes the possibility of a miss rather than relying on a manual sweep to find one.


**Thesis.** Make the prompt a parsed `Token[]` that lives in one persisted, undoable draft.
Weights, negatives, LoRA, A1111/PNG import, share links and a saved library then each become a
small feature on top of that one model instead of five separate subsystems.

**Zero new runtime dependencies. Two removed. One dev dependency added (`@types/jest`, forced —
see Phase 0). The app builds and runs at the end of every phase.**

Produced by a 13-agent planning swarm (3 recon → 4 competing designs → 3 judges → synthesis →
2 adversarial stress passes). Panel scored the four design axes 9 / 8 / 7 / 6. The base is the
workflow axis with the depth axis's prompt engine, the data axis's tag index, and the product
axis's a11y/dark-mode fixes grafted in. All 27 stress findings are folded into the phases below.

---

## Verified facts this plan relies on

Measured against the repo, not assumed. Where the two stress passes disagreed with the synthesis,
the measured number wins and is marked.

| Fact | Value |
|---|---|
| Corpus size | 2619 entries, 2612 unique; 2610 after removing the blank and the case-duplicate |
| Blank entry | 1, last element of `artists.json` |
| Cross-file duplicates | exactly 7: `modare`, `yawning`, `sharp focus`, `film grain`, `volumetric lighting`, `bokeh`, `spread legs` |
| Case duplicate | 1: `hdr` (image-quality) / `HDR` (visual-effects) |
| Escaped-paren entries | **510** as shipped (synthesis said 511 — feasibility measured 510); **511** after Phase 1.2 escapes the last one |
| Unescaped-paren entries | **1**: `hanako (swimsuit) (blue archive)` in `character-attributes.json:14` |
| Colon entries | 2: `swkl:d`, `a:n \(angrynum\)` |
| Underscore entries | 0. All 78 hyphenated entries are artist names |
| Longest keyword | 5 words → n-gram scan needs n=1..5 |
| Commas / pipes / brackets / non-ASCII in corpus | zero → `URLSearchParams` round-trips losslessly, no encoding layer |
| `framer-motion`, `classnames` | installed, **zero imports** in `src/` |
| `react-select` installed | **5.10.1** (`package.json` says `^5.4.0`) — it *does* have the `classNames` prop |
| Chip glyph bug | raw **0xD7** (cp1252) at byte 3095 of `SelectedKeywordsDisplay.tsx`, the only non-UTF-8 byte under `src/`. Not a U+FFFD — that is produced at decode time |
| `npx tsc --noEmit` on clean tree | exits 0 |
| `react-scripts build` / `test --watchAll=false` on Node 22 | both green |
| `main.js` gzip, untouched tree | 95.99 kB |

---

## Stack decisions

**Stay on Create React App.** Measured, not assumed: `react-scripts` builds and tests green on
Node 22, and the 58 audit findings are build-time only. A Vite migration is the only L-sized item
with zero user-visible effect and it risks the documented `server.js` / Render deploy.
*Revisit trigger:* the day a build actually fails, or a dependency needs webpack config. The
migration is then Vite + `@vitejs/plugin-react` + Vitest, `public/index.html` to root, no env-var
work (none exist), and every test file here moves unchanged (bare `test`/`expect` globals, no
`setupTests.ts`).

**Keep `server.js`, `express`, and `react-select`.** `server.js` is 15 lines and is the deploy.
`react-select` is installed, keyboard- and screen-reader-correct, and at 5.10.1 supports
`classNames`, so dark-mode theming is Tailwind class strings — the hand-rolled combobox
contingency is deleted. Pin `^5.10.0` so the version matches reality.

**`Token[]` is the single prompt representation; the draft holds it directly.** Storing flat
strings and adding weights later means migrating the library, the share format and the import
path a second time.

**Weight parsing splits on the LAST colon inside parens and requires a numeric suffix.** Two real
corpus entries contain a colon (`swkl:d`, `a:n \(angrynum\)`); a first-colon split corrupts both.

**Tag lookup is keyed on the unescaped label.** `Token.text` holds the unescaped literal and
`serializePrompt` is the only place escaping happens, so the map the app reads must use the same
key or 510 artist tags silently lose their category, colour and NSFW flag.

**`Tag.categories` is `string[]`; category selection filters the picker only.** 7 keywords
genuinely live in two files. Multi-membership is the truth, it removes the silent-output-drop bug,
and it is what makes the NSFW gate catch `spread legs` (a first-wins map resolves it to Poses).

**Keep the 11 JSON files as flat `string[]`.** Deriving aliases mechanically makes all 510 escaped
artist names findable with zero hand-authored rows. Reshaping 2610 entries into objects is a
full-file diff plus a migration for metadata that is null on 99% of rows. The only data edits are
three: one blank, one case-duplicate, one paren escape.

**Never bump the storage key version.** Adding optional fields needs no migration —
`model: d.model ?? 'sdxl'` inside the shape check that has to exist anyway. Bumping `.v1` → `.v2`
silently discards every existing draft on the deploy that adds a dropdown: exactly the loss the
persistence feature exists to prevent. Bump only if a field's *meaning* changes. Nothing here does.

**Everything pure lives in `src/utils/`.** No `src/prompt/` directory — splitting pure code across
two folders means stopping to ask where a new function goes.

**Tests are CRA Jest, pure functions only, bare `test`/`expect`, no `setupTests.ts`.** All the
logic worth pinning is DOM-free by construction. Corpus invariants live in `tags.test.ts` rather
than a separate check script.

**Approximate token counter, not a CLIP BPE tokenizer.** The number answers one question — am I
near the 75-token boundary — and a heuristic answers it identically at 71 vs 74. The exact version
costs a 525KB committed vocab, a hand-rolled byte-level BPE, a lazy fetch, a fallback shown until
it resolves, and a correctness check needing a real A1111 install.

---

## Phase 0 — unblock the toolchain

Two lines. Everything else in the plan is blocked behind them.

**`@types/jest` is missing and CRA 5.0.1's test-file type-check exclusion is malformed.**
`node_modules/react-scripts/config/webpack.config.js:757` sets ForkTsChecker's
`issue.exclude` to `'**/src/**/?(*.){spec|test}.*'` — a brace group with a pipe where the
glob needs `?(*.)(spec|test).*` — so it matches nothing and sibling test files get type-checked.
The first `*.test.ts` this plan adds therefore makes `npm run build` fail with
`TS2582: Cannot find name 'test'`, and keeps failing. Verified empirically: adding
`src/utils/promptFormatter.test.ts` breaks the build; the identical file at
`src/__tests__/formatter.ts` does not.

This also breaks Phase 2's only structural mitigation — `npx tsc --noEmit` exits 2 the moment any
test file exists, so it cannot flag unconverted call sites when that is exactly what it is for.

- `npm i -D @types/jest` — dev-only, so the zero-runtime-dependency rule holds. Chosen over moving
  every test to `src/__tests__/` because sibling test files are the convention the rest of this plan uses.
- `npm rm framer-motion classnames` — zero imports in `src/`.
- Add `"test:run": "react-scripts test --watchAll=false"`. `npm test` defaults to watch mode, which
  would hang every check below.
- Pin `"react-select": "^5.10.0"`.

**Check:** `npm run build` succeeds with a `.test.ts` file present; `npx tsc --noEmit` exits 0;
`npm ls framer-motion` fails.
*Not* a bundle-size check — both removed packages had zero imports, so the bundle is byte-identical
(95.99 kB before and after, same content hash). The old "gzip drops below 96.02 kB" check passes
whether the work was done or not.

---

## Phase 1 — data spine and the verified bugs

All pure-function work plus three visible fixes. No component props change.

### 1.1 Tag index with derived aliases — `src/utils/tags.ts`, `tags.test.ts` · M

```ts
type Tag = { id: string; label: string; categories: string[]; search: string[]; nsfw: boolean }
```

- `id` = raw JSON string. `label` = `id` with `\(` `\)` unescaped.
- `norm(s)` = `s.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim()` — applied to
  **both** index keys and queries. The synthesis specified one direction only (`[-_]` → space),
  which fails its own check: `half body` has no hyphen, so `'half-body'` would never resolve, and
  `descriptionAnalyzer.ts:53` currently handles that case — deleting it would be a regression.
  Normalizing both sides is one function and covers both directions.
- `search` = normalized set of: the label, and each parenthesised part split out
  (`nanashi (nlo)` → `nanashi`, `nlo`).
- Exports `TAGS`, `TAG_BY_LABEL` (**keyed on the unescaped label**, not the escaped id — this is
  the key that `Token.text` will carry) and `TAG_BY_SEARCH`.
- `NSFW_EXTRA` is a `Set` of 6 ids at the top of this file, not a sidecar `overrides.json`. Six
  strings with one importer edited twice a year is a config file for a constant.

**Check:** `TAGS.length === 2610`; `TAG_BY_LABEL.get('bokeh').categories` has both `Visual Effects`
and `Image Quality/Technical`; `TAG_BY_LABEL.get('nanashi (nlo)')` resolves and its `search`
contains `nanashi`, `nlo`; `TAG_BY_SEARCH.get(norm('half-body'))` resolves to `half body`.

### 1.2 Three data fixes + corpus invariants as a test · S

- Delete the trailing `""` from `artists.json` (2140 → 2139). It renders as an invisible clickable
  option *and* makes `lowerDesc.includes('')` match every description.
- Delete `"HDR"` from `visual-effects.json` (58 → 57); `hdr` survives in `image-quality.json`.
- Escape the parens in `hanako (swimsuit) (blue archive)` → `hanako \(swimsuit\) \(blue archive\)`
  (`character-attributes.json:14`). It is the only unescaped-paren entry in 2619; under the parser
  rule it would otherwise split into three tokens with implicit weights instead of one tag. One
  character twice makes the corpus internally consistent and lets the round-trip test cover all 11 files.

**Check:** test asserts no entry is empty or untrimmed, no two ids differ only by case, and no
entry contains an unescaped `(`.

### 1.3 NSFW classification · S

`Tag.nsfw` = category is `Sexual Content/Actions` **OR** id ∈ `NSFW_EXTRA`. Seeded with the 6 ids
living outside that file: `breast press`, `breasts on glass`, `huge breasts`, `large areolae`,
`puffy nipples`, `spread legs`. A category-keyed gate alone cannot work — `spread legs` is in both
`poses.json` and `sexual-content.json`, and that category is literally named "SFW and NSFW".

**Check:** test fails if any `NSFW_EXTRA` id is absent from the corpus.
`TAG_BY_LABEL.get('spread legs').nsfw === true`; `…get('smile').nsfw === false`.

### 1.4 Formatter reads the index; category filter leaves the output · M

`promptFormatter.ts` shrinks to `sortByCategory(labels)` using `categories[0]` and the existing
order array; unknown ids sort last. Categories now filter only what the picker shows.

Today, picking `bokeh` and filtering to Visual Effects silently deletes it from the generated
prompt. **Confirmed a bug** — categories filter the picker only, and the output always contains
everything you chose.

In Phase 2 this function does not die: manual per-chip reordering would silently undo an automatic
sort, so `sortByCategory` becomes an explicit "Sort by category" button. Stating that now is what
keeps this M from being orphaned work with a test that stays green while nothing calls it.

**Check:** `formatPrompt(['bokeh','1girl'], ['Visual Effects'])` contains both (today returns `''`).
`rg keywordToCategory src/` returns nothing — the map is currently copy-pasted in two files.

### 1.5 Chip remove button · S

Replace the raw 0xD7 byte at offset 3095 with `×`, wrapped in
`<button aria-label={'Remove ' + label}>`. **Check:** the file decodes as UTF-8.
(Not "contains no U+FFFD" — it doesn't today either; the replacement char appears at decode time,
so that check passes on the broken file.)

### 1.6 Recommender — prune, don't preserve · S

- Delete `getSameCategoryKeywords` and its two call sites. It picks 2 random entries from the
  selected keyword's category — for Artists that is 2 names out of 2139 on no signal. Deleting it
  also deletes the corpus-mutation bug (`wordList[category].sort(...)` shuffles the imported array
  in place) and the determinism test written to guard it.
- Prune `keywordPairs`: **14 recommended values do not exist in the corpus** — `handsome`,
  `male focus`, `beautiful`, `female focus`, `beautiful lighting`, `detailed illustration`,
  `high quality`, `realistic`, `bright`, `clean background`, `breast emphasis`, `silver eyes`,
  `cute`, `shower`, plus the `high quality` fallback. Each produces a chip with no `Tag`: gray
  fallback colour from Phase 2, unclassifiable by the NSFW gate from Phase 5. Also drop the
  unreachable `"(shirabi:1.2)"` key.

**Check:** test asserts every value in `keywordPairs` resolves via `TAG_BY_LABEL`.

### 1.7 Description analyzer — n-gram lookup, ladders deleted · M

The `\([^)]*\)` strip turns `nanashi \(nlo\)` into `nanashi \`, so 510 artists can never match.
Substring containment fires `day` inside "friday" and `cap` inside "escape". 40 lines of hardcoded
if-statements re-detect what the generic loop already found.

Lowercase, split on `/[^a-z0-9()\\-]+/`, slide n=1..5 over token runs, `norm()` each run, look up
in `TAG_BY_SEARCH`. Delete the `hairColors` array, the pose/style ladders, the strip regex, and the
unconditional `masterpiece, best quality` append (Phase 3's model profile owns preambles).

**Make it synchronous.** It has one caller, which carries `isProcessing` state, a try/catch, an
`await` and a "Processing…" label for an n-gram scan over a `Map`. The caller diff is a net deletion.

**Check:** `analyzeDescription('escape from friday, foggy skyline')` yields none of cap/day/fog/sky;
`…('art by nanashi (nlo)')` yields the artist; `…('half-body shot of a girl with white hair')`
yields `half body` and `white hair`, each once.

**Phase 1 exit state.** Same UI, three visible fixes: chips show a real ×, the picker has no blank
option, a keyword in two categories is no longer dropped from the output. Description matching stops
false-positiving and starts finding parenthesised artists. Tests green under `npm run test:run`,
and `npm run build` still succeeds.

---

## Phase 2 — prompt engine and one persisted, undoable draft

The plan's only wide blast radius. Do it in the stated order — parser and its tests first, then the
draft type, then the components — and let `tsc` (clean as of Phase 0) flag every unconverted call site.

### 2.1 `parsePrompt` / `serializePrompt` — `src/utils/prompt.ts` · M

```ts
type Token =
  | { kind: 'tag';  text: string; weight: number }
  | { kind: 'lora'; name: string; weight: number }
  | { kind: 'break' }
```

Character-scanning loop, ~120 lines. Nested weights flatten by multiplication (`((a:1.2):.5)` →
0.6); `[a]` → 0.909. `text` holds the **unescaped** literal; escaping happens only in
`serializePrompt`. Weight suffix splits on the **last** colon and only counts if the suffix parses
as a number — this is what keeps `swkl:d` intact. `weight === 1` serializes bare.

**Check:** round-trip loop over **all 11 JSON files** (2610 entries), not just `artists.json` —
the one entry most likely to expose a paren bug lives in `character-attributes.json`.
Plus `parsePrompt('(a:1.2), [b], <lora:x:0.8>, BREAK, swkl:d')` → 5 tokens with weights
1.2 / 0.909 / lora x@0.8 / break / tag `swkl:d`. Weighted round-trip asserted semantically.

### 2.2 One draft object in one hook — `src/types.ts`, `src/hooks/useDraft.ts`, `App.tsx` · M

```ts
type Draft = { positive: Token[]; negative: Token[]; categories: string[]; model: ModelId; params: string }
```

**`description` is NOT in the draft.** It stays `useState` in `DescriptionInput.tsx`. Every
keystroke would otherwise push a `Draft` onto a `past[]` capped at 30 — type 30 characters and
every chip edit you wanted to undo is gone. The `INPUT`/`TEXTAREA` target exclusion suppresses the
*keyboard shortcut*, not the *history push*. Free text is transient input, not the artifact.

`useDraft` returns `{draft, update, undo, redo, canUndo, canRedo}`.

**Rule, not a check:** the draft holds the artifact; ephemeral UI state (positive/negative target
toggle, dialog open, library tab, theme) is plain `useState` in the component that owns it. The
synthesis proposed checking "App.tsx has no `useState`", which this phase violates by itself with
the target toggle — a check satisfiable by putting UI state somewhere awkward rather than by the
code being right.

### 2.3 Persistence + Reset app data · S

One settings-bearing key set, exported as `KEYS` from `useDraft.ts`:

| Key | Holds |
|---|---|
| `imagelexicon.draft.v1` | the draft |
| `imagelexicon.library.v1` | saved + history (Phase 4) |
| `imagelexicon.settings.v1` | NSFW toggle + usage counts (Phase 5) |
| `imagelexicon.theme` | read by the inline script in `index.html` (Phase 6) |

Synchronous, `try/catch` + shape check on read (wrong shape → empty draft, no throw), `??` defaults
for fields added later. **The write is wrapped in the same `try/catch` as the library write** — a
`QuotaExceededError` on the draft path must surface as a flag, not an unhandled throw.

"Reset app data" iterates `KEYS`, skips `theme` (clearing it mid-session leaves the DOM class
fighting storage), and reloads. It offers the library download first when the library is non-empty.
No `ErrorBoundary` component — the only crash this introduces is the loader, and the guard belongs
there.

**Check:** select 3 keywords, hard-reload, chips still there. Set the key to `'{oops'` and reload:
empty app, no white screen.

### 2.4 Undo / redo · M

`past: Draft[]` capped at 30, in memory only. Ctrl+Z / Ctrl+Shift+Z plus two toolbar buttons.
Handler ignores events targeting `INPUT`/`TEXTAREA` so native text undo still works.

**Check:** add a keyword, Ctrl+Z removes it, Ctrl+Shift+Z restores it. Type in the description box
and Ctrl+Z: text undoes, chips don't move.

### 2.5 Chips become tokens · M

Per chip: `−` / `+` stepping weight by 0.1 clamped 0.1–2.0 (1.0 renders bare), `←` / `→` to move
one position, `×` to remove. Arrow buttons rather than drag-and-drop — same size, and HTML5 DnD is
dead on touch and invisible to keyboards.

**Every chip button gets `min-w-[24px] min-h-[24px]`** (WCAG 2.2 AA 2.5.8). Named here rather than
discovered in Phase 6, whose Lighthouse check does not evaluate target size.

**Files — the synthesis omitted three that will not compile:** `SelectedKeywordsDisplay.tsx`,
`App.tsx`, plus `KeywordSelector.tsx:6-7`, `KeywordRecommendations.tsx:5-6` and
`DescriptionInput.tsx:5`, all typed against `string[]`.

**Check:** add `1girl`, click `+` three times → output shows `(1girl:1.3)` live; `←` moves it; step
back to 1.0 and the parens disappear.

### 2.6 Live output; delete `PromptGenerator`; clipboard that works over http · S

`Prompt = useMemo(() => serializePrompt(draft.positive), [draft.positive])`. `PromptGenerator.tsx`
is deleted — a Generate button produces state that goes stale, so you can copy something that no
longer matches the chips.

Copy sets an inline "Copied" label in an `aria-live="polite"` span for 1.5s instead of `alert()`.
**`server.js` serves plain http, where `navigator.clipboard` is `undefined` on any non-localhost
address** — so if it's missing, select the text and show "Press Ctrl+C". Add a "Sort by category"
button here, wired to Phase 1's `sortByCategory`.

### 2.7 Negative prompt as a second token list · S

A positive/negative target toggle next to the picker; the same chip component bound to
`draft.negative`. Output shows a second block with its own Copy.

**Check:** with negative active, adding `blurry` (via the free-text box — it is not in the corpus)
puts it in the negative list and the copied A1111 text contains `Negative prompt: blurry`.

### 2.8 Free-text and LoRA entry through the parser · S

`InputSuggestion.tsx` becomes a plain input + Add: `parsePrompt(value)` and append. Its own
substring-suggestion list and `useEffect` are deleted — the picker does search, and that effect is
the repo's one ESLint warning.

**Check:** type `<lora:add_detail:0.6>` → a LoRA chip with a strength control, that exact string in
the output. `npm run build` reports no ESLint warning.

**Phase 2 exit state.** A user adds a keyword, dials it to 1.3, moves it earlier, adds `blurry` to a
negative list and a `<lora:x:0.8>` by hand, sees the string update live with no Generate button,
reloads and finds it all still there, and Ctrl+Z's back out of any of it. Copy works on a LAN address.

---

## Phase 3 — model families, import, share

### 3.1 Model-family profiles — `src/data/models.ts` · M

One `Record` literal. The app currently appends SD1.5-era quality tags unconditionally, which is
wrong on Pony, redundant on Illustrious, and a no-op or harmful on Flux.

| Family | `qualityPreamble` |
|---|---|
| SD 1.5 / SDXL | `masterpiece, best quality` |
| Pony | `score_9, score_8_up, score_7_up` (positive-only default; a toggle, because guides disagree about where `score_5_up`/`score_4_up` go) |
| Illustrious / NoobAI | `masterpiece, best quality, newest, absurdres, highres` |

One button adds the active family's preamble at the front and removes it again; clicking twice
returns the exact original token array.

**Flux is dropped** (confirmed: not in use). It was the only row carrying *behaviour* rather than
data, so `ModelProfile` is `{label, qualityPreamble}` — four rows of pure data, no
`supportsWeights`/`supportsNegative`/`softLimit` fields, `75` as a constant in `tokenCount.ts`, and
no conditional UI in `PromptDisplay`, `SelectedKeywordsDisplay` or the counter. Re-adding it is one
row and one branch.

### 3.2 Two inline warnings — no linter panel · S

(1) `score_*` tags present while the family is not Pony → "Remove score tags" inline action.
(2) The same tag text in both positive and negative → name it.
Duplicate-tag needs no warning: the add path de-dupes. A seven-rule panel with a fix registry is
machinery for two `if`s.

### 3.3 A1111 parameters block — `src/utils/a1111.ts` · M

`toA1111(draft)` → positive line, `Negative prompt:` line if non-empty, then `draft.params`
verbatim. `parseA1111(text)` → `{positive, negative, params}` via `parsePrompt` on each side.

**Check:** `parseA1111(toA1111(draft))` deep-equals the draft's token lists; parse survives a real
Civitai block with a trailing `Steps: 30, Sampler: DPM++ 2M, …` line, a missing negative line, and
doubled commas.

### 3.4 Paste import — `src/components/ImportDialog.tsx` · M

Native `<dialog>` (focus trap, Esc, backdrop for free). Paste → `parseA1111` → replace the draft in
one undoable step.

**Reject input over ~100KB before parsing.** This is a trust boundary: unbounded text flows into
`parsePrompt` and then into a synchronous `localStorage.setItem`. A 6MB paste otherwise parses,
renders thousands of chips, and throws on write.

### 3.5 PNG metadata drop import · M

Native drag events → `FileReader` → `ArrayBuffer` → `DataView` walk of `length:u32 / type:4 / data
/ crc:u32` looking for a `tEXt` or `iTXt` chunk keyed `parameters`. ~40 lines.

**Bounds-check the length field before advancing:**
`if (len < 0 || offset + 12 + len > buf.byteLength) break;` — it is a 32-bit value read from an
untrusted file.

**Check:** drop an A1111 PNG → the editor populates. Drop a JPEG, a ComfyUI PNG (node-graph JSON)
or a NovelAI PNG (Comment chunk) → an explicit "no A1111 parameters found in this file". Never a
guess, never a silent no-op.

### 3.6 Generation params passthrough · S

**Check:** import a PNG, edit one tag, copy — the trailing `Steps: … Seed: …` line is byte-identical.

### 3.7 Share a draft by URL · S

`?p=<serialized positive>&n=<serialized negative>&m=<model>` via `URLSearchParams`. One format, no
base64, no lz-string: zero of the 2610 keywords contain a comma, pipe or non-ASCII byte, so this
round-trips losslessly and the links stay readable. `btoa` throws on non-Latin1; lz-string is a
dependency to shorten a URL that already fits.

On load the URL wins over localStorage exactly once, then `history.replaceState` clears it so a
later reload doesn't re-clobber an edited draft. Same ~100KB cap as paste import.
`encodeDraft`/`decodeDraft` are exported from `utils/` so they can be tested.

**Phase 3 exit state.** A user drags a downloaded Civitai PNG onto the page (or pastes the text) and
gets weighted, editable chips plus the negative and the Steps/Seed line, picks their model family
and gets the right preamble, and hands the result to someone else as a link.

---

## Phase 4 — library and history

### 4.1 Library store — `src/utils/library.ts` · S

Three exports: `load()`, `save()` (quota-guarded), `id()`. Append / remove / search / promote are
`[...saved, e]`, `.filter()`, `.filter()`, and `save({...})` inline in the panel — a named export
wrapping a `.filter()` the component was going to write anyway is not a module.

```ts
type Entry = { id: string; name?: string; positive: Token[]; negative: Token[]; model: ModelId; params: string; createdAt: number }
```

History is the same shape without a `name`, so "Save to library" is just setting one.
`id()` = `Date.now().toString(36) + Math.random().toString(36).slice(2)` —
`crypto.randomUUID` is `undefined` over the plain http `server.js` serves.

**Check:** history caps at 50 and evicts oldest; appending a duplicate of the newest is a no-op;
a `QuotaExceededError` on write is caught and surfaced as a flag.

### 4.2 Library panel — `src/components/LibraryPanel.tsx` · L

A tab toggle, not a route. Search is `.filter()` with `toLowerCase().includes()` over name and
serialized text. No favorites, no per-entry tags — three taxonomies over a few dozen personal
entries. Add a star past ~50 entries.

"Append" merges an entry's tokens into the current draft skipping duplicates — which is also the
entire preset feature, no second store.

**Check:** save with a name, reload, Load → exact chips, negative and model return, and Ctrl+Z
restores what was there before. Delete survives a reload.

### 4.3 History on copy · S

Append the draft to history on Copy only — deterministic trigger, no debounce, no junk intermediate
states, and it records what was actually shipped. Fires on the clipboard fallback path too.

### 4.4 Download `library.json` · S

`Blob` + `<a download>`. No validating import-side merger — build that when a second machine
exists. **Check:** click Export → a file downloads containing both arrays.

**Phase 4 exit state.** Named, searchable saved prompts plus a rolling 50-entry history of everything
copied; Load and Append both go through undo; the whole thing downloads as one JSON file. Usable as
a workspace from here even if nothing else is built.

---

## Phase 5 — finding tags

### 5.1 Ranked search — `src/utils/tagSearch.ts` · M

`searchTags(q, limit = 50)`: bucketed scan over `TAGS`' search arrays — exact > prefix > word-start
> substring, tiebroken by local usage count desc then id length asc. ~40 lines, sub-0.1ms at this
corpus size. `react-select` keeps its job: `filterOption={() => true}` and feed it ranked options
from `onInputChange`. The 50-cap also removes the 2139-option render that makes the artist list slow.

**Check:** `searchTags('sky')[0]` is `sky`; `searchTags('blue h')[0]` is `blue hair`;
`searchTags('nlo')` contains `nanashi (nlo)`; `searchTags('')` is `[]`; `searchTags('n').length === 50`.

### 5.2 Local usage counts · S

Folded into `imagelexicon.settings.v1`, `Record<string, number>`, bumped on add. ~8 lines.
Frequency ranking with no dataset, no backend and no invented popularity.

### 5.3 Category browser — `src/components/TagBrowser.tsx` · S

One `<details>` per category, rows carrying `[content-visibility:auto]
[contain-intrinsic-size:0_28px]`. **No 300-row cap and no "Show all" button** — that is a second
virtualization mechanism for one list. `content-visibility` already skips layout and paint for
offscreen rows, and the `<details>` is closed until clicked. If constructing 2139 buttons on open
ever measures slow, the cap is a three-line reintroduction.

**Check:** expand Artists → scrolling stays smooth, DevTools Performance shows no layout/paint for
offscreen rows. Clicking a name adds a chip.

### 5.4 SFW/NSFW gate that flags, never deletes · M

Default hidden, persisted in the settings key, with a **permanent one-line label** beside the toggle
("Adult tags hidden — toggle to show") — not a first-run hint, which is a second persisted flag plus
a dismiss handler, and which stops answering the question on run 400 when you've forgotten why a
category is missing.

Hides `nsfw` tags from search, browse, categories, recommendations and description analysis, keyed
on `Tag.nsfw` (category **or** `NSFW_EXTRA`). Already-selected nsfw tokens stay visible, stay in the
output, get a marker, and a banner offers "Remove N NSFW tags". A share link or imported prompt can
carry explicit tags to someone who didn't expect them, which is what the default-hidden state is for.

**Check:** first load with empty localStorage → no Sexual Content category and no nsfw tag anywhere.
Select `spread legs` with the gate off, turn it on: the chip stays, is marked, still appears in the
output, and the banner offers removal.

**Phase 5 exit state.** Typing three characters lands on the right tag including artists whose names
are half in parentheses, the artist list is browsable, repeat-used tags rank higher, and adult
content is hidden by default without any of it being deleted or unfindable.

---

## Phase 6 — polish

### 6.1 Dark mode with no flash · M

Tailwind `darkMode: 'class'` plus a 3-line inline script in `public/index.html` that reads
localStorage then `prefers-color-scheme` and sets the class before the bundle parses. No theme
context, no `next-themes` — neither can beat the inline script to first paint.

**Includes the two `react-select` controls** (`CategorySelector.tsx:24`, `KeywordSelector.tsx:33`).
They inject their own emotion styles — white control, white menu, dark text — and Tailwind `dark:`
classes on ancestors do not reach them. At 5.10.1 this is the `classNames` prop with Tailwind class
strings. Without this, the phase's exit state fails on the app's two most-used controls.

**Check:** load with OS dark → dark on first paint, no white flash. Toggle, reload → persists. Walk
all components in both themes: no element keeps a hardcoded light background (manual — jsdom has no
layout engine).

### 6.2 A11y and contrast · S

Every input gets a `<label htmlFor>`; a visible `:focus-visible` ring in `index.css`;
`bg-blue-500` → `blue-600`, `bg-green-500` → `green-700`, `text-gray-500` → `gray-600`, plus dark
counterparts. No axe-in-jsdom test — it cannot evaluate the contrast findings that motivate the
work. One manual Lighthouse run per theme is the honest check.

**Check:** Lighthouse accessibility ≥95 with zero contrast findings in both themes; every task
completes with the keyboard alone.

### 6.3 Approximate token counter and BREAK · S

~10-line word/punctuation heuristic labelled "approx", carrying a `ponytail:` comment naming the
ceiling and the real-BPE upgrade path.

**One "Add BREAK" button next to the output**, not one per chip — the operation happens at most
twice in a 60-tag prompt, and the existing `←` `→` arrows move it into place. A sixth per-chip
control multiplies by N what one control does, and would make the chip a toolbar at ~24px tall.

**Check:** a 90-word prompt reads over 75 and shows the warning band; Add BREAK appends a break
token that the arrows can move.

**Phase 6 exit state.** Legible and operable in light and dark, keyboard-only, no control under
4.5:1, and a visible warning before a prompt overruns a CLIP chunk. Feature-complete.

---

## Cut from scope

| Cut | Why |
|---|---|
| Exact CLIP BPE tokenizer + 525KB `merges.txt` | Advisory number; heuristic answers it. Untestable without an A1111 reference |
| Flux prose mode (textarea editor, caret insertion, lossless mode switch) | A second editor inside the first, for the one family whose users write prose anywhere they like |
| Seven-rule linter panel with a fix registry | Two inline warnings cover what the import path actually produces |
| External tag-pack import (100k-row Danbooru CSV, Cache Storage) | Infrastructure for a dataset the repo doesn't contain, whose storage API is undefined on plain http |
| `scripts/import-tags.mjs`, `scripts/check-tags.mjs` | A CLI for an edit made twice a year; the validator is six lines in a test file we're writing anyway |
| `overrides.json` sidecar | Six strings, one importer. A `Set` at the top of `tags.ts` |
| Favorites, per-entry tags, `<datalist>` autocomplete on the library | Three taxonomies over a few dozen entries. Substring search finds all of them |
| Whole-library JSON import with merge-by-id | A sync engine for a single-device user who has share links. The 5-line download is the backup |
| Vite/Vitest, ESLint flat config, GitHub Actions, Pages deploy | Zero user-visible effect, justified by a fragility measured not to manifest, risks the Render deploy |
| axe-in-jsdom, Lighthouse score gate | jsdom cannot evaluate the contrast violations that motivate the work |
| Hand-rolled combobox replacing react-select | Ranked options + 50-cap fixes the actual complaint; 5.10.1's `classNames` fixes the theming one |
| `ErrorBoundary` component | The only crash introduced is the loader; the guard belongs in the loader |
| DnD reorder, ComfyUI workflow JSON, wildcards `{a\|b\|c}`, remembered LoRA list, per-tag wiki, state library, react-router, IndexedDB, fuse.js, react-window, image gallery | Each is equal-sized and worse on edge cases, a dependency replacing ten lines, or needs a backend |

---

## Risks

- **Phase 2 is the only wide blast radius**: parser + draft type + eight components. Mitigated
  structurally — Phase 0 makes `tsc --noEmit` usable, Phase 1's tests are green first, `Token` is a
  plain discriminated union so `tsc` flags every unconverted call site.
- **Round-tripping is deliberately lossy on nesting**: `((x))` re-serializes as `(x:1.21)`, `[x]` as
  `(x:0.91)`. Numerically identical to the sampler, visually surprising to whoever pasted the
  original — show the normalized form immediately after import.
- **PNG metadata is not one format.** This reads A1111 `tEXt`/`iTXt` `parameters` only. ComfyUI
  embeds a node graph; NovelAI uses a Comment chunk. Both must hit the explicit unrecognized path.
- **The 6-entry NSFW list is a judgment call, not a derived fact.** One visible constant so it can
  be edited; review it before Phase 5 ships.
- **Model-family behaviour is community knowledge, not spec.** The Pony score preamble has a live
  disagreement about whether `score_5_up`/`score_4_up` belong in the negative — hence the toggle.
- **Undo is in-memory, capped at 30, and does not survive reload.** Deliberate: a persisted undo
  stack grows unboundedly. Phase 4's history covers cross-session recovery.
- **localStorage is per-origin and per-browser.** Share links and the JSON download are the entire
  sync story by design. Real sync is the one feature here that would need a backend.
- **Dark mode is per-Tailwind-class**, so one missed element renders white-on-white. No test catches
  this; it needs a manual pass over all components in both themes.

---

## Resolved

Both open questions answered before implementation started. Nothing outstanding.

**Category filter → a bug, picker-only.** The output always contains everything you chose. Phase 1.4
deletes the output filter; no per-chip include/exclude toggle is built.

**Flux → dropped.** `ModelProfile` is `{label, qualityPreamble}` × 4 rows of pure data. No
`supportsWeights`/`supportsNegative`/`softLimit`, no conditional UI, `75` as a constant.
