import { useEffect, useState } from 'react';
import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';
import { useStudioStore } from '@/stores/studio-store';

type SceneStripOptions = {
    activeTool: StudioToolId;
    onOpenScene: (id: string) => void;
    onSearch: () => void;
    stopPlayback: () => void;
};

// Actions for the scene storyboard (V3). "+" between two cards opens the
// place search and remembers where the new place should go; the page calls
// placeAdded once the search added it.
export function useSceneStrip({ activeTool, onOpenScene, onSearch, stopPlayback }: SceneStripOptions) {
    const reorderStop = useStudioStore((state) => state.reorderStop);
    const duplicateScene = useStudioStore((state) => state.duplicateScene);
    const destinationActions = useStudioStore((state) => state.destinationActions);
    const changeKeyframe = useStudioStore((state) => state.changeKeyframe);
    const endHistoryGroup = useStudioStore((state) => state.endHistoryGroup);
    const setSelectedStopId = useStudioStore((state) => state.setSelectedStopId);
    const [insertAt, setInsertAt] = useState<number>();

    // Leaving the place search forgets a pending "+".
    useEffect(() => { if (activeTool !== 'place') setInsertAt(undefined); }, [activeTool]);

    function placeAdded(id: string) {
        if (insertAt === undefined) return;
        const count = useStudioStore.getState().destinations.length;
        if (insertAt < count - 1) reorderStop(id, insertAt);
        setInsertAt(undefined);
    }

    return {
        insertAt,
        placeAdded,
        strip: {
            onSelect: onOpenScene,
            onReorder(id: string, index: number) {
                stopPlayback();
                reorderStop(id, index);
            },
            onStay: (id: string, seconds: number) => changeKeyframe(id, { holdSeconds: seconds }),
            onStayEnd: endHistoryGroup,
            onInsert(index: number) {
                stopPlayback();
                onSearch();
                setInsertAt(index);
            },
            onDuplicate(id: string) {
                stopPlayback();
                const copy = duplicateScene(id);
                if (copy) onOpenScene(copy);
            },
            onDelete(id: string) {
                stopPlayback();
                destinationActions.remove(id);
                setSelectedStopId(undefined);
            },
        },
    };
}
