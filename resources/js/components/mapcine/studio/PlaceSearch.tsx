import { Search, X } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { PlaceResult } from '@/data/map';
import { combinePlaces, coordinateResult, searchLivePlaces, searchLocalPlaces } from '@/data/place-search';

type PlaceSearchProps = {
    autoFocus?: boolean;
    quickAdd?: boolean;
    placeholder?: string;
    // Distinguishes this search box when two are on screen at once.
    label?: string;
    disabled: boolean;
    getCenter: () => { lng: number; lat: number } | undefined;
    onSelect: (place: PlaceResult) => void;
    onAdd: (place: PlaceResult, name?: string) => void;
};

type SearchState = { results: PlaceResult[]; status: 'idle' | 'loading' | 'done' | 'unavailable' | 'invalid' };
const idle: SearchState = { results: [], status: 'idle' };

const typeLabels: Record<string, string> = {
    city: 'City / town', state: 'State / region', county: 'County', district: 'District',
    country: 'Country / territory', locality: 'Locality', street: 'Street', village: 'Village',
    town: 'Town', suburb: 'Suburb', island: 'Island', coordinates: 'Coordinates', airport: 'Airport',
};

function labelType(type?: string) {
    if (!type) return '';
    return typeLabels[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

export default function PlaceSearch({
    autoFocus, quickAdd = false, placeholder = 'Find a place or enter coordinates', label = 'Search for a place', disabled, getCenter, onSelect, onAdd,
}: PlaceSearchProps) {
    const [query, setQuery] = useState('');
    const [state, setState] = useState<SearchState>(idle);
    const [composing, setComposing] = useState(false);
    const [submitCount, setSubmitCount] = useState(0);
    const submitQuery = useRef<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const hintId = useId();
    const getSearchCenter = useEffectEvent(() => getCenter());
    const term = query.trim();

    useEffect(() => {
        if (autoFocus) input.current?.focus();
        // Only on mount: typing or hovering another control should not move focus.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (disabled || composing || !term) return;
        const coordinates = coordinateResult(term);
        if (coordinates) {
            setState(coordinates === 'invalid' ? { results: [], status: 'invalid' } : { results: [coordinates], status: 'done' });
            return;
        }
        if (term.length < 2) return;

        const request = new AbortController();
        const explicitlySubmitted = submitQuery.current === term;
        submitQuery.current = null;
        setState({ results: [], status: 'loading' });
        let local: PlaceResult[] = [];
        let localReady = false;
        let live: PlaceResult[] = [];
        let liveReady = false;
        let localDone = false;
        let liveDone = false;

        function update() {
            if (request.signal.aborted) return;
            const results = combinePlaces(term, local, live);
            const finished = localDone && liveDone;
            setState({
                results,
                status: !finished ? 'loading' : results.length || (localReady && (liveReady || term.length < 3)) ? 'done' : 'unavailable',
            });
        }

        void searchLocalPlaces(term).then((results) => {
            local = results;
            localReady = true;
        }).catch(() => { /* The live provider can still return results. */ }).finally(() => {
            localDone = true;
            update();
        });

        // Short queries use the local index. Wait for typing to settle before calling Photon.
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (term.length < 3) {
            liveDone = true;
        } else {
            timer = setTimeout(() => {
                void searchLivePlaces(term, getSearchCenter(), request.signal).then((results) => {
                    live = results;
                    liveReady = true;
                }).catch(() => { /* Keep showing available local matches. */ }).finally(() => {
                    liveDone = true;
                    update();
                });
            }, explicitlySubmitted ? 0 : 500);
        }

        return () => {
            clearTimeout(timer);
            request.abort();
        };
    }, [term, disabled, composing, submitCount]);

    function clear() {
        submitQuery.current = null;
        setQuery('');
        setState(idle);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!term || disabled || composing) return;
        submitQuery.current = term;
        setSubmitCount((count) => count + 1);
    }

    function choose(place: PlaceResult, add: boolean) {
        if (quickAdd) input.current?.focus();
        clear();
        if (add) onAdd(place, place.properties.name);
        else onSelect(place);
    }

    const { results, status } = state;
    const localShown = results.some(({ properties }) => properties.source === 'local');
    const liveShown = results.some(({ properties }) => properties.source === 'live');
    const feedback = results.length ? `${results.length} matching ${results.length === 1 ? 'place' : 'places'}.`
        : status === 'loading' ? 'Searching…'
        : status === 'invalid' ? 'Those coordinates are out of range. Latitude goes from −90 to 90 and longitude from −180 to 180.'
        : status === 'unavailable' ? 'Search needs an internet connection and seems to be offline. Try a big city name, or turn on Pick places and click the map.'
        : status === 'done' ? 'Nothing found. Try a nearby city or a country, or turn on Pick places and click the map.'
        : term.length === 1 ? 'Type a little more to search.' : '';

    return (
        <div className="relative w-full min-w-0 mc-place-search">
            <form className="flex rounded-lg border border-white/15 bg-[#0D1512] focus-within:border-teal-400" role="search" onSubmit={submit}>
                <input
                    ref={input}
                    type="search"
                    aria-label={label}
                    aria-describedby={hintId}
                    placeholder={placeholder}
                    autoComplete="off"
                    disabled={disabled}
                    value={query}
                    onCompositionStart={() => setComposing(true)}
                    onCompositionEnd={() => setComposing(false)}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        if (event.target.value.trim() !== term) setState(idle);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowDown' && results.length) {
                            event.preventDefault();
                            list.current?.querySelector<HTMLButtonElement>('button')?.focus();
                        }
                    }}
                    className="min-w-0 flex-1 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-400"
                />
                {term && <button type="button" aria-label="Clear place search" onClick={() => { clear(); input.current?.focus(); }}
                    className="grid w-8 shrink-0 place-items-center text-slate-300 hover:bg-white/10">
                    <X size={16} aria-hidden="true" />
                </button>}
                <button type="submit" aria-label="Search places" disabled={disabled || !term}
                    className="grid min-h-10 w-10 shrink-0 place-items-center rounded-r-lg text-teal-300 hover:bg-white/10 disabled:opacity-40">
                    <Search size={18} aria-hidden="true" />
                </button>
            </form>
            <p id={hintId} className="px-1 pt-1.5 text-xs text-slate-300">City, country, region, or lat, lng (e.g. 11.5564, 104.9282)</p>
            <p role="status" className={feedback && !results.length ? 'px-1 py-1.5 text-xs text-slate-300' : 'sr-only'}>{feedback}</p>
            {results.length > 0 && (
                <div className="mt-2 min-w-0 rounded-lg border border-white/15 bg-[#12211C]">
                    <ul ref={list} aria-label="Search results" className="max-h-[min(14rem,32svh)] overflow-y-auto p-1">
                        {results.map((place) => {
                            const { name = 'Unnamed place', city, state, country, type, code } = place.properties;
                            const location = [...new Set([city, state, country].filter((value) => value && value !== name))];
                            const details = [labelType(type), code, ...location].filter(Boolean).join(' · ');
                            const accessibleName = [name, details].filter(Boolean).join(', ');

                            return (
                                <li key={`${name}-${place.geometry.coordinates.join(',')}-${type}`} className="flex items-center gap-1">
                                    <button type="button"
                                        aria-label={quickAdd ? `Add ${accessibleName} as destination` : `Center map on ${accessibleName}`}
                                        className="block min-w-0 flex-1 rounded-md px-2 py-1.5 text-left text-sm wrap-break-word text-white hover:bg-white/10 focus-visible:bg-white/10"
                                        onClick={() => choose(place, quickAdd)}>
                                        {name}
                                        {details && <span className="block text-xs text-slate-300">{details}</span>}
                                    </button>
                                    {!quickAdd && <button type="button" aria-label={`Add ${accessibleName} as destination`}
                                        className="mr-1 min-h-9 shrink-0 rounded-md border border-teal-400/40 px-2 text-xs font-semibold text-teal-200 hover:bg-teal-400/15"
                                        onClick={() => choose(place, true)}>Add</button>}
                                </li>
                            );
                        })}
                    </ul>
                    {(localShown || liveShown) && <div className="border-t border-white/15 px-2 py-1 text-xs text-slate-300">
                        {localShown && <a className="underline" href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>}
                        {localShown && liveShown && ' · '}
                        {liveShown && <>Photon · <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></>}
                    </div>}
                </div>
            )}
        </div>
    );
}
