import { usePage } from '@inertiajs/react';
import { useEffect, useEffectEvent, useState } from 'react';
import { isBundledNarration, poipetTemplateId } from '@/data/templates';
import type { useNarration } from '@/hooks/use-narration';
import { readGuestDraft, resolveBrowserDraft, startAutosave } from '@/stores/project-autosave';
import { useStudioStore } from '@/stores/studio-store';

// What the page URL says about this studio session: a template preview, the
// previous browser draft, or a local-only draft. Moved unchanged from pages/studio.tsx.
export function useStudioRoute() {
    const { props: { auth: { user } }, url } = usePage();
    const params = new URLSearchParams(url.split('?')[1]);
    const templatePreview = params.get('template') === poipetTemplateId;
    const previousDraft = params.get('draft') === 'previous';
    const localOnly = previousDraft || params.get('draft') === 'local' || (!templatePreview && params.get('design') === 'preview');
    const [draftSlot] = useState(() => resolveBrowserDraft(previousDraft));
    return { user, templatePreview, previousDraft, localOnly, draftSlot };
}

type ProjectLoaderOptions = ReturnType<typeof useStudioRoute> & {
    audio: ReturnType<typeof useNarration>;
    onTemplatePreview: () => void;
};

// Loads the saved project (cloud for signed-in users, browser draft for
// guests), starts the debounced guest autosave, and syncs narration audio
// when a project loads. Moved unchanged from pages/studio.tsx.
export function useProjectLoader({ user, templatePreview, localOnly, draftSlot, audio, onTemplatePreview }: ProjectLoaderOptions) {
    const hydrate = useStudioStore((state) => state.hydrate);
    const projectKey = useStudioStore((state) => state.projectKey);
    const narration = useStudioStore((state) => state.narration);
    const narrationAudioUrl = useStudioStore((state) => state.narrationAudioUrl);
    const isSignedIn = useStudioStore((state) => state.isSignedIn);
    const [browserDraftLinks, setBrowserDraftLinks] = useState({ local: false, previous: false });
    const templateOpened = useEffectEvent(onTemplatePreview);

    useEffect(() => {
        if (templatePreview) {
            useStudioStore.getState().loadTemplate(poipetTemplateId);
            templateOpened();
            return;
        }
        const stopAutosave = startAutosave(useStudioStore);
        void hydrate(!localOnly && !!user, draftSlot);
        return stopAutosave;
    }, [hydrate, draftSlot, localOnly, templatePreview, user]);

    useEffect(() => {
        setBrowserDraftLinks({
            local: !!(readGuestDraft('primary') || readGuestDraft('previous')),
            previous: draftSlot === 'primary' && !!readGuestDraft('previous'),
        });
    }, [draftSlot]);

    // No narration clears the track; a cloud URL fetches it back; a guest
    // project relies on the IndexedDB restore in use-narration.
    useEffect(() => {
        if (projectKey === 0) return;
        if (!narration) {
            audio.clear();
            return;
        }
        // Built-in narration is shared app media, not a recording from the draft.
        const bundled = isBundledNarration(narrationAudioUrl);
        if (narrationAudioUrl && (bundled || isSignedIn)) {
            audio.clear();
            void audio.loadRemote(narrationAudioUrl, narration);
        }
        // Runs when a project (or template) loads, not on every narration edit.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectKey]);

    return { browserDraftLinks };
}
