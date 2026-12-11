import type { Feature, MultiPolygon, Polygon } from 'geojson';

export type Destination = {
    id: string;
    name: string;
    lng: number;
    lat: number;
    zoom: number;
    boundaryColor: string;
    icon: 'pin';
};

export type DestinationDraft = Pick<Destination, 'lng' | 'lat' | 'zoom'> & { name?: string };

export type DestinationActions = {
    add: (destination: DestinationDraft) => void;
    remove: (id: string) => void;
    reorder: (id: string, toIndex: number) => void;
    clear: () => void;
};

export type TravelMode = 'Fly' | 'Drive' | 'Walk' | 'Sail' | 'Transit';
export type LineStyle = 'Solid' | 'Dashed' | 'Dotted';
export type MovingIcon = 'plane' | 'car' | 'footprints' | 'ship' | 'train' | 'none';
export type CameraEasing = 'Linear' | 'Ease In' | 'Ease Out' | 'Smooth' | 'Slow Push In' | 'Fast Dive' | 'Glide' | 'Atlas';

export type HoldMotion = 'none' | 'float' | 'push' | 'orbit';

export type CameraKeyframe = {
    destinationId: string;
    zoom: number;
    tilt: number;
    bearing: number;
    holdSeconds: number;
    holdMotion?: HoldMotion;
    flightSpeed: number;
    easing: CameraEasing;
    // Where the camera looks while at this place, when "Use this view" framed
    // it off-center. Missing means the camera centers on the place itself.
    // Added in project version 2.
    center?: [longitude: number, latitude: number];
};

export type KeyframeChanges = Partial<Omit<CameraKeyframe, 'destinationId'>>;

export type RouteSegment = {
    id: string;
    fromId: string;
    toId: string;
    kind: 'Route' | 'Move';
    travelMode: TravelMode;
    duration: number;
    lineStyle: LineStyle;
    lineColor: string;
    lineWidth: number;
    showLine: boolean;
    movingIcon: MovingIcon;
};

export type RouteChanges = Partial<Omit<RouteSegment, 'id' | 'fromId' | 'toId'>>;

export type TripTiming = {
    destinations: Destination[];
    routes: RouteSegment[];
    keyframes: Record<string, CameraKeyframe>;
    earthZoomOpening: boolean;
};

export type NarrationMarker = { time: number; label: string };

export type NarrationMetadata = {
    filename: string;
    duration: number;
    markers: NarrationMarker[];
};

export type OverlayTiming = { startSeconds: number; endSeconds: number };
export type AreaPolygon = Feature<Polygon | MultiPolygon>;

// Which scene an overlay belongs to (project version 3). offset is seconds
// from the camera's arrival at that scene; fit 'stay' means the whole stay.
// See data/overlay-anchors.ts.
export type OverlayAnchor = { sceneId: string; offset: number; length: number; fit?: 'stay' };

export type Highlight = OverlayTiming & {
    anchor?: OverlayAnchor;
    id: string;
    name: string;
    source: 'country' | 'province' | 'district' | 'circle' | 'shape';
    geojson: AreaPolygon;
    fillColor: string;
    fillOpacity: number;
    borderColor: string;
    borderWidth: number;
    radiusKm?: number;
    center?: [longitude: number, latitude: number];
};

// How a text item is shown (project version 4). 'tag' is the box pinned
// above its place on the map, as before; the others sit on the screen.
export type CaptionPreset = 'tag' | 'lower-third' | 'big-number' | 'quote' | 'headline';
export type Entrance = 'none' | 'fade' | 'rise' | 'pop';

export type Callout = OverlayTiming & {
    anchor?: OverlayAnchor;
    id: string;
    destinationId: string;
    text: string;
    kind: 'number' | 'date' | 'label';
    // Missing means 'tag' and 'fade' (how version 3 projects looked).
    preset?: CaptionPreset;
    entrance?: Entrance;
};

// Story elements (project version 4). See data/story-styles.ts.
export type FontId = 'inter' | 'sora' | 'fraunces' | 'playfair' | 'bebas' | 'montserrat' | 'caveat' | 'kantumruy' | 'battambang' | 'moul';
export type TextStyleId = 'classic' | 'bold' | 'editorial' | 'headline' | 'handwritten' | 'minimal' | 'boxed' | 'ribbon' | 'news' | 'cinema';
export type CardBackground = 'dim' | 'solid' | 'clear';

export type StoryCard = {
    enabled: boolean;
    title: string;
    subtitle: string;
    style: TextStyleId;
    // Missing means the style's own font.
    font?: FontId;
    color: string;
    background: CardBackground;
    backgroundColor: string;
    size: 'small' | 'medium' | 'large';
    seconds: number;
};

// A picture shown over the whole video. x and y are the centre as a share of
// the frame (0 to 1); width is a share of the frame width. src is a small
// PNG data URL (downscaled on upload) so it saves with the project.
export type LogoOverlay = { src: string; x: number; y: number; width: number; opacity: number };

export type MusicTrackId = 'calm' | 'journey' | 'upbeat' | 'news' | 'ambient' | 'upload';
// Uploaded music lives in this browser (IndexedDB), like narration.
export type MusicSettings = { track: MusicTrackId; filename?: string; volume: number; fadeSeconds: number; duck: boolean };

export type SceneTransition = 'none' | 'fade' | 'wipe';

export type StorySettings = {
    titleCard?: StoryCard;
    endCard?: StoryCard;
    logo?: LogoOverlay;
    music?: MusicSettings;
    transition: SceneTransition;
    transitionColor: string;
    // Captions on the screen use these.
    font: FontId;
    accent: string;
};

export type FlowArrow = {
    id: string;
    fromId: string;
    toId: string;
    color: string;
    speed: number;
    count: number;
    direction: 'forward' | 'reverse';
    pulse: boolean;
};

export type CustomPin = {
    id: string;
    lng: number;
    lat: number;
    // The first five are version 1 to 3; the rest arrived in version 4.
    type: 'company' | 'project' | 'factory' | 'port' | 'place'
        | 'airport' | 'hotel' | 'food' | 'coffee' | 'camera' | 'mountain' | 'beach' | 'tree' | 'landmark' | 'museum'
        | 'school' | 'hospital' | 'shop' | 'home' | 'star' | 'heart' | 'flag' | 'info' | 'warning' | 'people' | 'train' | 'bus';
    label: string;
    color: string;
};
