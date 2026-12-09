import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { fetchOsrmRoute } from '@/data/routes';
import type { Coordinate, RouteGeometry, RoutedMode } from '@/data/routes';
import type { Destination, RouteSegment } from '@/types/project';

// OSRM drive/walk geometry for the routed segments. Kept out of the store:
// it is fetched, derived state (the store holds the segments, this hook
// resolves their road geometry one request per second, as the OSRM demo asks).
export type RoutingResult = { geometry?: RouteGeometry };

function routingKey(route: RouteSegment) {
    return `${route.id}:${route.travelMode}`;
}

export function getRoutingResult(route: RouteSegment, results: Record<string, RoutingResult>) {
    return results[routingKey(route)];
}

export function useRoutedGeometry(destinations: Destination[], routes: RouteSegment[]) {
    const [results, setResults] = useState<Record<string, RoutingResult>>({});
    const lastRequest = useRef(-Infinity);
    const routedSegments = routes.filter(({ kind, travelMode }) => kind === 'Route' && (travelMode === 'Drive' || travelMode === 'Walk'));
    const signature = routedSegments.map(routingKey).sort().join('|');

    const loadRoutes = useEffectEvent(() => {
        const activeKeys = new Set(routedSegments.map(routingKey));
        setResults((current) => Object.fromEntries(Object.entries(current).filter(([key]) => activeKeys.has(key))));

        const stops = new Map(destinations.map((destination) => [destination.id, destination]));
        const jobs = routedSegments.flatMap((route) => {
            const key = routingKey(route);
            const from = stops.get(route.fromId);
            const to = stops.get(route.toId);

            return from && to && !results[key] ? [{
                key,
                mode: route.travelMode as RoutedMode,
                from: [from.lng, from.lat] as Coordinate,
                to: [to.lng, to.lat] as Coordinate,
            }] : [];
        });
        const controller = new AbortController();
        let timer: number | undefined;

        function next() {
            const job = jobs.shift();
            if (!job || controller.signal.aborted) return;

            // The public demo asks clients to send at most one request per second.
            timer = window.setTimeout(async () => {
                lastRequest.current = performance.now();
                let geometry: RouteGeometry | undefined;

                try {
                    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
                    geometry = await fetchOsrmRoute(job.mode, job.from, job.to, signal);
                } catch {
                    // Without a routed geometry the map uses a straight line.
                }

                if (controller.signal.aborted) return;
                setResults((current) => ({ ...current, [job.key]: { geometry } }));
                next();
            }, Math.max(0, lastRequest.current + 1000 - performance.now()));
        }

        next();

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    });

    useEffect(() => loadRoutes(), [signature]);

    return results;
}
