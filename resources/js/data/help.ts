import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';

// V7 help: one short how-to per tool. `tip` shows once, the first time the
// tool opens; `how` is the longer text in the Help dialog.
export type ToolHelp = { tool: StudioToolId; title: string; tip?: string; how: string };

export const toolHelp: ToolHelp[] = [
    {
        tool: 'place', title: 'Add places',
        how: 'Search for a city, address or coordinates and press Enter. Each new place becomes a scene, and MapCine animates the trip between them. Drag places in the list to change the order.',
    },
    {
        tool: 'camera', title: 'Frame each scene',
        tip: 'Move the map until the scene looks right, then press Use this view. Drag the round pad to tilt and turn the map.',
        how: 'Pick a scene, move and zoom the map, then press Use this view. The round Angle · Rotate pad tilts and turns the camera. Drag the edge of a scene in the storyboard to make it stay longer.',
    },
    {
        tool: 'route', title: 'Travel between places',
        tip: 'Choose how each trip travels: a flight arc, a road, or the sea. Longer trips take more time.',
        how: 'Each pair of places has a trip. Choose how it travels and how the line looks. Road routes follow real roads when a route can be found.',
    },
    {
        tool: 'highlight', title: 'Highlights and pins',
        tip: 'Draw a ring around an area or drop a pin with an icon. They show while their place is on screen.',
        how: 'Draw a ring or a shape around an area, or drop a pin and pick its icon. Highlights follow their scene, so they stay in step when scenes get longer or shorter.',
    },
    {
        tool: 'callout', title: 'Text on the map',
        tip: 'Text shows while its scene plays. Pick how it looks: a tag, a lower third, a big number, a quote or a headline.',
        how: 'Add text to a scene and pick a look and an entrance. Tags point at the map; the other looks sit in the safe area of the frame.',
    },
    {
        tool: 'titles', title: 'Titles, logo and brand',
        tip: 'Turn on a title card for the opening and an end card for the finish. Drag your logo on the map to move it.',
        how: 'The title card shows over the opening and the end card over the last place. Add a logo, pick your main colour and caption font, then save them as a brand kit to reuse.',
    },
    {
        tool: 'music', title: 'Music',
        tip: 'Music gets quieter on its own while narration speaks. Press Play to hear it with the video.',
        how: 'Pick a track or use your own file. Set the volume and the fade in and out. With narration, the music dips while the voice speaks.',
    },
    {
        tool: 'theme', title: 'Map look',
        tip: 'Pick a map look. Satellite suits nature and travel; the dark looks suit news.',
        how: 'Choose the map style, label language and which layers show. The look is part of the video.',
    },
];

export const tipsSeenKey = 'mapcine.studio.tips-seen';

export function helpFor(tool: StudioToolId) {
    return toolHelp.find((entry) => entry.tool === tool);
}
