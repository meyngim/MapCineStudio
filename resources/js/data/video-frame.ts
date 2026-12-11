type Size = { width: number; height: number };

export type ExportQuality = '720p' | '1080p';

// A composition has real dimensions independent of the editor chrome. Keep
// at least the landscape working area when switching formats, so a vertical
// frame gains room above/below instead of cutting off the sides of the route.
const landscape: Size = { width: 640, height: 360 };

export function compositionSize(aspect: Size): Size {
    const units = Math.ceil(Math.max(landscape.width / aspect.width, landscape.height / aspect.height));
    return { width: aspect.width * units, height: aspect.height * units };
}

export function fitComposition(frame: Size, available: Size) {
    return Math.min(available.width / frame.width, available.height / frame.height);
}

export function videoDimensions(aspect: Size, quality: ExportQuality): Size {
    const shortEdge = quality === '720p' ? 720 : 1080;
    const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
    return aspect.width >= aspect.height
        ? { width: even(shortEdge * aspect.width / aspect.height), height: shortEdge }
        : { width: shortEdge, height: even(shortEdge * aspect.height / aspect.width) };
}
