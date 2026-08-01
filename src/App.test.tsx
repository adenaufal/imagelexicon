import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import App from './App';
import { DRAFT_KEY, LIBRARY_KEY } from './hooks/useDraft';

// A render smoke test, not a UI test suite. Phase 2 rewired eight components onto a
// new state shape; tsc proves the types line up but not that the tree mounts.

declare global {
    // eslint-disable-next-line no-var
    var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    container = document.createElement('div');
    document.body.appendChild(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const render = () => {
    root = createRoot(container);
    act(() => root.render(<App />));
};

test('the app mounts with an empty draft', () => {
    render();
    expect(container.textContent).toContain('ImageLexicon');
    expect(container.textContent).toContain('Your prompt appears here as you build it');
});

test('a persisted draft is restored and rendered as chips', () => {
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
            positive: [
                { kind: 'tag', text: 'nanashi (nlo)', weight: 1.2 },
                { kind: 'lora', name: 'add_detail', weight: 0.6 },
            ],
            negative: [{ kind: 'tag', text: 'blurry', weight: 1 }],
            categories: [],
            model: 'sdxl',
            params: '',
        })
    );
    render();

    // The chip shows the readable label, and the output re-escapes it.
    expect(container.querySelector('[aria-label="Remove nanashi (nlo)"]')).not.toBeNull();
    expect(container.textContent).toContain('(nanashi \\(nlo\\):1.2)');
    expect(container.textContent).toContain('<lora:add_detail:0.6>');
    expect(container.textContent).toContain('Negative prompt');
});

test('a corrupt payload renders the empty app instead of white-screening', () => {
    localStorage.setItem(DRAFT_KEY, '{oops');
    expect(render).not.toThrow();
    expect(container.textContent).toContain('ImageLexicon');
});

test('a share link wins over stored state, then clears itself from the URL', () => {
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
            positive: [{ kind: 'tag', text: 'stored tag', weight: 1 }],
            negative: [],
            categories: [],
            model: 'sdxl',
            params: '',
        })
    );
    window.history.replaceState(null, '', '/?p=1girl%2C+%28white+hair%3A1.2%29&m=pony');
    render();

    expect(container.textContent).toContain('1girl, (white hair:1.2)');
    expect(container.textContent).not.toContain('stored tag');
    // Cleared so a later reload does not clobber whatever was edited since.
    expect(window.location.search).toBe('');
});

const seedDraft = (positive: unknown[], negative: unknown[] = []) =>
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ positive, negative, categories: [], model: 'sdxl', params: '' })
    );

const clickButton = (label: string) => {
    const button = Array.from(container.querySelectorAll('button')).find(
        b => b.textContent === label
    )!;
    act(() => {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
};

test('a saved entry loads back into the prompt', () => {
    localStorage.setItem(
        LIBRARY_KEY,
        JSON.stringify({
            saved: [
                {
                    id: 'a1',
                    name: 'night portrait',
                    positive: [{ kind: 'tag', text: 'moonlight', weight: 1.4 }],
                    negative: [],
                    model: 'sdxl',
                    params: '',
                    createdAt: 1,
                },
            ],
            history: [],
        })
    );
    render();
    expect(container.textContent).toContain('night portrait');

    clickButton('Load');

    expect(container.textContent).toContain('(moonlight:1.4)');
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).positive).toHaveLength(1);
});

test('copying records the prompt in history', () => {
    // jsdom has no navigator.clipboard, so this also exercises the http fallback path.
    seedDraft([{ kind: 'tag', text: '1girl', weight: 1 }]);
    render();
    expect(container.textContent).toContain('Prompts are recorded here when you copy them.');

    clickButton('Copy');

    expect(JSON.parse(localStorage.getItem(LIBRARY_KEY)!).history).toHaveLength(1);
});

test('adult tags are hidden by default but never deleted from an existing prompt', () => {
    // `spread legs` is also in the SFW-named poses category, which is what a
    // category-keyed gate would leak.
    seedDraft([{ kind: 'tag', text: 'spread legs', weight: 1 }]);
    render();

    expect(container.textContent).toContain('Adult tags are hidden.');
    expect(container.textContent).not.toContain('Sexual Content/Actions');
    // Still in the prompt, still in the output, offered for removal.
    expect(container.textContent).toContain('spread legs');
    expect(container.textContent).toContain('Remove 1 adult tag');

    clickButton('Remove 1 adult tag');
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).positive).toEqual([]);
});

test('removing a chip updates the output and persists', () => {
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
            positive: [
                { kind: 'tag', text: '1girl', weight: 1 },
                { kind: 'tag', text: 'white hair', weight: 1 },
            ],
            negative: [],
            categories: [],
            model: 'sdxl',
            params: '',
        })
    );
    render();
    expect(container.textContent).toContain('1girl, white hair');

    const remove = container.querySelector<HTMLButtonElement>('[aria-label="Remove 1girl"]')!;
    act(() => {
        remove.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).not.toContain('1girl, white hair');
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).positive).toHaveLength(1);
});
