import React, { useState } from 'react';
import { Entry, Library } from '../types';
import { entryText, matches } from '../utils/library';

interface LibraryPanelProps {
    library: Library;
    saveCurrent: (name: string) => void;
    promote: (entry: Entry) => void;
    load: (entry: Entry) => void;
    append: (entry: Entry) => void;
    remove: (entry: Entry) => void;
    canSave: boolean;
    error: boolean;
}

const preview = (entry: Entry): string => {
    const text = entryText(entry).replace(' | ', ' — negative: ');
    return text.length > 140 ? `${text.slice(0, 140)}…` : text;
};

const when = (createdAt: number): string => new Date(createdAt).toLocaleString();

const download = (library: Library) => {
    const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `imagelexicon-library-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
};

const ACTION = 'text-sm underline hover:no-underline';

const LibraryPanel: React.FC<LibraryPanelProps> = ({
    library,
    saveCurrent,
    promote,
    load,
    append,
    remove,
    canSave,
    error
}) => {
    const [name, setName] = useState('');
    const [query, setQuery] = useState('');

    // A personal store holds a few dozen entries, so a substring filter finds
    // everything. Favourites and per-entry tags would be taxonomy over a short list.
    const saved = library.saved.filter(entry => matches(entry, query));
    const history = library.history.filter(entry => matches(entry, query));

    return (
        <div className="bg-white p-5 rounded-lg shadow mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-xl font-bold">
                    <span className="text-purple-600 mr-2">4</span>Library
                </h2>
                <button
                    onClick={() => download(library)}
                    disabled={library.saved.length === 0 && library.history.length === 0}
                    className="border border-gray-300 px-3 py-1 rounded-md text-sm hover:bg-gray-50 disabled:opacity-40"
                >
                    Export JSON
                </button>
            </div>

            {error && (
                <div className="mb-3 p-3 rounded-md bg-amber-100 text-amber-900 text-sm">
                    Your browser refused to save the library. Export it before closing this tab.
                </div>
            )}

            <form
                className="flex gap-2 mb-4"
                onSubmit={e => {
                    e.preventDefault();
                    saveCurrent(name.trim());
                    setName('');
                }}
            >
                <label htmlFor="save-name" className="sr-only">
                    Name for the current prompt
                </label>
                <input
                    id="save-name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Name this prompt"
                    className="flex-grow px-3 py-2 border border-gray-300 rounded-md"
                />
                <button
                    type="submit"
                    disabled={!canSave}
                    className="bg-purple-600 text-white px-4 py-2 rounded-md text-sm hover:bg-purple-700 disabled:opacity-40"
                >
                    Save current
                </button>
            </form>

            <label htmlFor="library-search" className="sr-only">
                Search the library
            </label>
            <input
                id="library-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search saved prompts and history"
                className="w-full px-3 py-2 border border-gray-300 rounded-md mb-4"
            />

            <h3 className="font-medium mb-2">Saved ({saved.length})</h3>
            {saved.length === 0 ? (
                <p className="text-sm text-gray-600 mb-4">Nothing saved yet.</p>
            ) : (
                <ul className="mb-4 divide-y">
                    {saved.map(entry => (
                        <li key={entry.id} className="py-2">
                            <div className="font-medium text-sm">{entry.name || 'Untitled'}</div>
                            <div className="text-sm text-gray-600 break-words">{preview(entry)}</div>
                            <div className="flex gap-3 mt-1">
                                <button onClick={() => load(entry)} className={ACTION}>
                                    Load
                                </button>
                                <button onClick={() => append(entry)} className={ACTION}>
                                    Append
                                </button>
                                <button
                                    onClick={() => remove(entry)}
                                    className={`${ACTION} text-red-700`}
                                >
                                    Delete
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            <h3 className="font-medium mb-2">Recently copied ({history.length})</h3>
            {history.length === 0 ? (
                <p className="text-sm text-gray-600">
                    Prompts are recorded here when you copy them.
                </p>
            ) : (
                <ul className="divide-y">
                    {history.map(entry => (
                        <li key={entry.id} className="py-2">
                            <div className="text-xs text-gray-600">{when(entry.createdAt)}</div>
                            <div className="text-sm text-gray-700 break-words">{preview(entry)}</div>
                            <div className="flex gap-3 mt-1">
                                <button onClick={() => load(entry)} className={ACTION}>
                                    Load
                                </button>
                                <button onClick={() => promote(entry)} className={ACTION}>
                                    Save to library
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default LibraryPanel;
