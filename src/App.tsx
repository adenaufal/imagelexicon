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
import { useDraft } from './hooks/useDraft';
import { Entry, Library, PromptTarget } from './types';
import { Token, parsePrompt, tagToken, tokenText } from './utils/prompt';
import { sortTokensByCategory } from './utils/promptFormatter';
import { getTag } from './utils/tags';
import { appendHistory, entryFromDraft, load as loadLibrary, save as saveLibrary } from './utils/library';

const App: React.FC = () => {
    const { draft, update, replace, undo, redo, canUndo, canRedo, storageError, reset } = useDraft();
    // Ephemeral UI state stays out of the draft: putting it in would make every toggle
    // an undo entry and persist it to localStorage.
    const [target, setTarget] = useState<PromptTarget>('positive');
    const [importing, setImporting] = useState(false);
    const [library, setLibraryState] = useState<Library>(loadLibrary);
    const [libraryError, setLibraryError] = useState(false);

    const setLibrary = (next: Library) => {
        setLibraryState(next);
        setLibraryError(!saveLibrary(next));
    };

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
        if (fresh.length > 0) setTokens([...tokens, ...fresh]);
    };

    const applyDescription = (keywordIds: string[], categories: string[]) => {
        update({
            positive: keywordIds.map(id => tagToken(getTag(id)?.label ?? id)),
            categories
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
                        <div className="flex gap-2">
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

                        <div className="mb-4">
                            <CategorySelector
                                selectedCategories={draft.categories}
                                setSelectedCategories={categories => update({ categories })}
                            />
                        </div>

                        <div className="mb-4">
                            <KeywordSelector
                                tokens={tokens}
                                setTokens={setTokens}
                                selectedCategories={draft.categories}
                            />
                            <KeywordRecommendations tokens={tokens} addText={addText} />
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
