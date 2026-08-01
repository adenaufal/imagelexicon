import React, { useState } from 'react';
import KeywordSelector from './components/KeywordSelector';
import CategorySelector from './components/CategorySelector';
import InputSuggestion from './components/InputSuggestion';
import PromptDisplay from './components/PromptDisplay';
import DescriptionInput from './components/DescriptionInput';
import KeywordRecommendations from './components/KeywordRecommendations';
import SelectedKeywordsDisplay from './components/SelectedKeywordsDisplay';
import Footer from './components/Footer';
import ImportDialog from './components/ImportDialog';
import LibraryPanel from './components/LibraryPanel';
import TagBrowser from './components/TagBrowser';
import ThemeToggle from './components/ThemeToggle';
import { useDraft } from './hooks/useDraft';
import { Entry, Library, PromptTarget } from './types';
import { Token, parsePrompt, tagToken, tokenText } from './utils/prompt';
import { sortTokensByCategory } from './utils/promptFormatter';
import { getTag } from './utils/tags';
import { visibleTags } from './utils/tagSearch';
import { countUse, loadSettings, saveSettings, Settings } from './utils/settings';
import { appendHistory, entryFromDraft, load as loadLibrary, save as saveLibrary } from './utils/library';
import { categories as ALL_CATEGORIES } from './data/categories';
import { NSFW_CATEGORY } from './utils/tags';

const App: React.FC = () => {
    const { draft, update, replace, undo, redo, canUndo, canRedo, storageError, reset } = useDraft();
    // Ephemeral UI state stays out of the draft: putting it in would make every toggle
    // an undo entry and persist it to localStorage.
    const [target, setTarget] = useState<PromptTarget>('positive');
    const [importing, setImporting] = useState(false);
    const [library, setLibraryState] = useState<Library>(loadLibrary);
    const [libraryError, setLibraryError] = useState(false);
    const [settings, setSettingsState] = useState<Settings>(loadSettings);

    const setLibrary = (next: Library) => {
        setLibraryState(next);
        setLibraryError(!saveLibrary(next));
    };

    const setSettings = (next: Settings) => {
        setSettingsState(next);
        saveSettings(next);
    };

    const { showNsfw } = settings;
    const pickerPool = visibleTags(showNsfw, draft.categories);
    const browsePool = visibleTags(showNsfw);
    const shownCategories = showNsfw
        ? ALL_CATEGORIES
        : ALL_CATEGORIES.filter(c => c !== NSFW_CATEGORY);

    /** Already-picked adult tags are never deleted behind the user's back: they stay
     *  in the prompt and are offered for removal instead. */
    const gatedTokens = showNsfw
        ? []
        : [...draft.positive, ...draft.negative].filter(
              t => t.kind === 'tag' && getTag(t.text)?.nsfw === true
          );

    const draftOf = (entry: Entry) => ({
        ...draft,
        positive: entry.positive,
        negative: entry.negative,
        model: entry.model,
        params: entry.params
    });

    /** Merging an entry into the current draft is also the whole preset feature — no
     *  second store, no separate concept. */
    const appendEntry = (entry: Entry) => {
        const merge = (current: Token[], incoming: Token[]) => {
            const seen = new Set(current.map(tokenText));
            return [...current, ...incoming.filter(t => !seen.has(tokenText(t)))];
        };
        update({
            positive: merge(draft.positive, entry.positive),
            negative: merge(draft.negative, entry.negative)
        });
    };

    const tokens = draft[target];
    const setTokens = (next: Token[]) => update({ [target]: next });

    /** Everything that adds to the prompt goes through the parser, so weights, LoRA
     *  syntax and escaped parens behave the same however they were entered. */
    const addText = (text: string) => {
        const existing = new Set(tokens.map(tokenText));
        const fresh = parsePrompt(text).filter(token => !existing.has(tokenText(token)));
        if (fresh.length === 0) return;
        setTokens([...tokens, ...fresh]);
        setSettings(
            countUse(
                settings,
                fresh.filter(t => t.kind === 'tag').map(t => (t as { text: string }).text)
            )
        );
    };

    const applyDescription = (keywordIds: string[], categories: string[]) => {
        const allowed = keywordIds.filter(id => showNsfw || getTag(id)?.nsfw !== true);
        update({
            positive: allowed.map(id => tagToken(getTag(id)?.label ?? id)),
            categories: categories.filter(c => shownCategories.includes(c))
        });
    };

    const onReset = () => {
        if (window.confirm('Clear the saved draft and library on this browser?')) reset();
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <div className="flex-grow py-8">
                <div className="max-w-5xl mx-auto px-4">
                    <div className="flex items-center justify-between mb-8">
                        <h1 className="text-3xl font-bold">ImageLexicon</h1>
                        <div className="flex flex-wrap gap-2">
                            <ThemeToggle />
                            <button
                                onClick={() => setImporting(true)}
                                className="border border-gray-300 px-3 py-1 rounded-md text-sm hover:bg-white"
                            >
                                Import
                            </button>
                            <button
                                onClick={undo}
                                disabled={!canUndo}
                                className="border border-gray-300 px-3 py-1 rounded-md text-sm disabled:opacity-40 hover:bg-white"
                            >
                                Undo
                            </button>
                            <button
                                onClick={redo}
                                disabled={!canRedo}
                                className="border border-gray-300 px-3 py-1 rounded-md text-sm disabled:opacity-40 hover:bg-white"
                            >
                                Redo
                            </button>
                            <button
                                onClick={onReset}
                                className="border border-gray-300 px-3 py-1 rounded-md text-sm hover:bg-white"
                            >
                                Reset app data
                            </button>
                        </div>
                    </div>

                    {storageError && (
                        <div className="mb-4 p-3 rounded-md bg-amber-100 text-amber-900 text-sm">
                            Your browser is refusing to save. The prompt still works, but it will be
                            lost when this tab closes.
                        </div>
                    )}

                    <DescriptionInput onAnalyzed={applyDescription} />

                    <div className="bg-white p-5 rounded-lg shadow mb-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h2 className="text-xl font-bold">
                                <span className="text-purple-600 mr-2">2</span>Review &amp; Customize
                            </h2>
                            <div className="flex rounded-md border border-gray-300 overflow-hidden text-sm">
                                {(['positive', 'negative'] as PromptTarget[]).map(option => (
                                    <button
                                        key={option}
                                        onClick={() => setTarget(option)}
                                        aria-pressed={target === option}
                                        className={`px-3 py-1 capitalize ${
                                            target === option
                                                ? 'bg-purple-600 text-white'
                                                : 'bg-white hover:bg-gray-50'
                                        }`}
                                    >
                                        {option}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mb-4">
                            <SelectedKeywordsDisplay
                                tokens={tokens}
                                setTokens={setTokens}
                                emptyHint={
                                    target === 'negative'
                                        ? 'No negative keywords yet. Anything you add now goes in the negative prompt.'
                                        : undefined
                                }
                            />
                        </div>

                        <div className="mb-4 flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={showNsfw}
                                    onChange={e =>
                                        setSettings({ ...settings, showNsfw: e.target.checked })
                                    }
                                    className="min-w-[16px] min-h-[16px]"
                                />
                                {/* A permanent label rather than a first-run hint: no second
                                    persisted flag, and it still answers the question on the
                                    four-hundredth run when you have forgotten why a category
                                    is missing. */}
                                Show adult tags
                            </label>
                            {!showNsfw && (
                                <span className="text-sm text-gray-600">
                                    Adult tags are hidden.
                                </span>
                            )}
                        </div>

                        {gatedTokens.length > 0 && (
                            <div className="mb-4 p-3 rounded-md bg-amber-100 text-amber-900 text-sm flex flex-wrap items-center gap-2">
                                <span>
                                    This prompt contains {gatedTokens.length} adult tag
                                    {gatedTokens.length === 1 ? '' : 's'}, kept as you chose them.
                                </span>
                                <button
                                    onClick={() => {
                                        const clean = (list: Token[]) =>
                                            list.filter(
                                                t =>
                                                    !(
                                                        t.kind === 'tag' &&
                                                        getTag(t.text)?.nsfw === true
                                                    )
                                            );
                                        update({
                                            positive: clean(draft.positive),
                                            negative: clean(draft.negative)
                                        });
                                    }}
                                    className="underline font-medium"
                                >
                                    Remove {gatedTokens.length} adult tag
                                    {gatedTokens.length === 1 ? '' : 's'}
                                </button>
                            </div>
                        )}

                        <div className="mb-4">
                            <CategorySelector
                                selectedCategories={draft.categories}
                                setSelectedCategories={categories => update({ categories })}
                                categories={shownCategories}
                            />
                        </div>

                        <div className="mb-4">
                            <KeywordSelector
                                tokens={tokens}
                                setTokens={setTokens}
                                pool={pickerPool}
                                usage={settings.usage}
                            />
                            <KeywordRecommendations
                                tokens={tokens}
                                addText={addText}
                                showNsfw={showNsfw}
                            />
                        </div>

                        <div className="mb-4">
                            <TagBrowser pool={browsePool} onAdd={addText} />
                        </div>

                        <div className="mb-4">
                            <InputSuggestion addText={addText} />
                        </div>
                    </div>

                    <div className="bg-white p-5 rounded-lg shadow mb-6">
                        <h2 className="text-xl font-bold mb-4">
                            <span className="text-purple-600 mr-2">3</span>Your Prompt
                        </h2>
                        <PromptDisplay
                            draft={draft}
                            update={update}
                            onSort={() => setTokens(sortTokensByCategory(tokens))}
                            onCopied={() => setLibrary(appendHistory(library, entryFromDraft(draft)))}
                        />
                    </div>

                    <LibraryPanel
                        library={library}
                        canSave={draft.positive.length > 0 || draft.negative.length > 0}
                        error={libraryError}
                        saveCurrent={name =>
                            setLibrary({
                                ...library,
                                saved: [entryFromDraft(draft, name || 'Untitled'), ...library.saved]
                            })
                        }
                        promote={entry =>
                            setLibrary({
                                ...library,
                                saved: [{ ...entry, name: entry.name ?? 'Untitled' }, ...library.saved]
                            })
                        }
                        load={entry => replace(draftOf(entry))}
                        append={appendEntry}
                        remove={entry =>
                            setLibrary({
                                ...library,
                                saved: library.saved.filter(e => e.id !== entry.id)
                            })
                        }
                    />
                </div>
            </div>

            <ImportDialog
                open={importing}
                onClose={() => setImporting(false)}
                onImport={result =>
                    // One undoable step: Ctrl+Z takes the whole import back.
                    replace({ ...draft, ...result })
                }
            />

            <Footer />
        </div>
    );
};

export default App;
