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

export type Callout = OverlayTiming & {
    anchor?: OverlayAnchor;
    id: string;
    destinationId: string;
    text: string;
    kind: 'number' | 'date' | 'label';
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
    type: 'company' | 'project' | 'factory' | 'port' | 'place';
    label: string;
    color: string;
};
