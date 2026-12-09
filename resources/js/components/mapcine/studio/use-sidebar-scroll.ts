import { useLayoutEffect, useRef } from 'react';

// The sidebar itself scrolls. Reset it when replacing a long list with a
// details form or returning to the list, without shifting the map/page.
export function useSidebarScroll(view: string) {
    const panel = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        const scroller = panel.current?.closest('.mc-inspector-content');
        if (scroller) scroller.scrollTop = 0;
    }, [view]);
    return panel;
}
