import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { searchPlaces } from '@/data/map';
import type { PlaceResult } from '@/data/map';

type PlaceSearchProps = {
    // Focus the field on mount (the search opens in a popover); off elsewhere.
    autoFocus?: boolean;
    quickAdd?: boolean;
    placeholder?: string;
    disabled: boolean;
    getCenter: () => { lng: number; lat: number } | undefined;
    onSelect: (place: PlaceResult) => void;
    onAdd: (place: PlaceResult, name?: string) => void;
};

// The provider can return the same place twice under one name; the label
// tells a city apart from a province of the same name.
const typeLabels: Record<string, string> = {
    city: 'City', state: 'Province', county: 'County', district: 'District',
    country: 'Country', locality: 'Locality', street: 'Street', village: 'Village',
    town: 'Town', suburb: 'Suburb', island: 'Island',
};

function typeLabel(type?: string) {
    if (!type) return '';
    return typeLabels[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

export default function PlaceSearch({ autoFocus, quickAdd = false, placeholder = 'Search for a place', disabled, getCenter, onSelect, onAdd }: PlaceSearchProps) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<PlaceResult[]>([]);
    const [provider, setProvider] = useState('Photon');
    const [message, setMessage] = useState('');
    const request = useRef<AbortController | null>(null);
    const input = useRef<HTMLInputElement>(null);

    useEffect(() => () => request.current?.abort(), []);

    // The popover mounts this fresh each time it opens, so focusing on
    // mount focuses the field exactly when the search opens.
    useEffect(() => {
        if (autoFocus) input.current?.focus();
        // Runs once, on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function dismiss() {
        request.current?.abort();
        setResults([]);
        setMessage('');
    }

    async function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const term = query.trim();
        if (!term || disabled) return;

        dismiss();
        const controller = new AbortController();
        request.current = controller;
        setMessage('Searching…');

        try {
            const { places, provider } = await searchPlaces(term, getCenter(), controller.signal);
            if (controller.signal.aborted) return;

            setResults(places);
            setProvider(provider);
            setMessage(places.length ? `${places.length} places found.` : 'No places found. Try another name.');
        } catch {
            if (!controller.signal.aborted) setMessage('Place search is unavailable. Try again.');
        }
    }

    return (
        <div
            className="relative w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1"
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) dismiss();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    dismiss();
                    input.current?.focus();
                }
            }}
        >
            <form className="flex rounded-lg border border-white/15 bg-[#0D1512] focus-within:border-teal-400" role="search" onSubmit={search}>
                <input
                    ref={input}
                    type="search"
                    aria-label="Search for a place"
                    placeholder={placeholder}
                    autoComplete="off"
                    disabled={disabled}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        dismiss();
                    }}
                    className="min-w-0 flex-1 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-400"
                />
                <button
                    type="submit"
                    aria-label="Search places"
                    disabled={disabled || !query.trim()}
                    className="grid min-h-10 w-11 shrink-0 place-items-center text-teal-300 hover:bg-white/10 disabled:opacity-40"
                >
                    <Search size={18} />
                </button>
            </form>
            <p role="status" className={message && !results.length ? 'mt-1 text-xs text-slate-300' : 'sr-only'}>
                {message}
            </p>
            {results.length > 0 && (
                <div className="absolute inset-x-0 top-full z-20 mt-2 rounded-lg border border-white/15 bg-[#12211C] shadow-xl">
                    <div className="flex items-center justify-between px-3 py-1 text-xs text-slate-300">
                        <span>Results by {provider} · <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></span>
                        <button type="button" aria-label="Close search results" onClick={() => { dismiss(); input.current?.focus(); }} className="grid size-9 place-items-center rounded-lg hover:bg-white/10">
                            <X size={16} />
                        </button>
                    </div>
                    <ul aria-label="Search results" className="max-h-60 overflow-y-auto pb-1">
                        {results.map((place, index) => {
                            const { name, city, state, country, type } = place.properties;
                            const [title, ...context] = [...new Set([name, city, state, country].filter(Boolean))];
                            const label = typeLabel(type);
                            const contextLine = label
                                ? `${label}${context.length ? ` · ${context.join(', ')}` : ''}`
                                : context.join(', ');
                            // The accessible name carries the type too, so a
                            // screen reader can tell same-named results apart.
                            const accessibleName = [title ?? 'Unnamed place', label, ...context].filter(Boolean).join(', ');

                            return (
                                <li key={index} className="flex items-center">
                                    <button
                                        type="button"
                                        aria-label={quickAdd ? `Add ${accessibleName} as destination` : `Center map on ${accessibleName}`}
                                        className="block min-w-0 flex-1 px-3 py-2 text-left text-sm wrap-break-word text-white hover:bg-white/10 focus-visible:bg-white/10"
                                        onClick={() => {
                                            if (quickAdd) onAdd(place, title);
                                            else onSelect(place);
                                            setQuery(quickAdd ? '' : title ?? query);
                                            dismiss();
                                            input.current?.focus();
                                        }}
                                    >
                                        {title ?? 'Unnamed place'}
                                        {contextLine && <span className="block text-xs text-slate-300">{contextLine}</span>}
                                    </button>
                                    {!quickAdd && <button
                                        type="button"
                                        aria-label={`Add ${accessibleName} as destination`}
                                        className="mr-2 min-h-9 shrink-0 rounded-md border border-teal-400/40 px-2 text-xs font-semibold text-teal-200 hover:bg-teal-400/15"
                                        onClick={() => {
                                            onAdd(place, title);
                                            setQuery(title ?? query);
                                            dismiss();
                                            input.current?.focus();
                                        }}
                                    >
                                        Add
                                    </button>}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
