import type { ProjectData } from '@/stores/project-data';

const backgrounds: Record<string, [string, string, string]> = {
    // land, line, dot
    dark: ['#16241f', '#2dd4bf', '#99f6e4'],
    light: ['#eef2ef', '#0f766e', '#0f766e'],
    minimal: ['#f6f5f1', '#334155', '#0f766e'],
    vintage: ['#efe3c8', '#8a5a2b', '#7c2d12'],
    satellite: ['#1d3a2c', '#fde68a', '#fef3c7'],
    'poipet-insider': ['#16241f', '#f59e0b', '#fde68a'],
};

const width = 160;
const height = 90;
const arcPadding = 8;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function buildCurvedRoutePath(points: ReadonlyArray<readonly [number, number]>): string {
    if (points.length < 2) {
        return '';
    }
    const segments = [`M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`];
    for (let i = 0; i < points.length - 1; i += 1) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[i + 1];
        const mx = (x0 + x1) / 2;
        const my = (y0 + y1) / 2;
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        if (len === 0) {
            segments.push(`Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
            continue;
        }
        const nx = -dy / len;
        const ny = dx / len;
        const direction = points.length === 2 ? (ny > 0 ? -1 : 1) : i % 2 === 0 ? 1 : -1;
        const curvature = points.length === 2 ? 0.18 : 0.16;
        const cx = clamp(mx + nx * len * curvature * direction, arcPadding, width - arcPadding);
        const cy = clamp(my + ny * len * curvature * direction, arcPadding, height - arcPadding);
        segments.push(`Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    }
    return segments.join(' ');
}

// A tiny animated map of a template: its places as dots and the route drawn
// in, on the template's theme colours. Static when reduced motion is on.
export default function TemplatePreview({ project }: { project: ProjectData }) {
    const [land, line, dot] = backgrounds[project.themeSettings.selectedId] ?? backgrounds.dark;
    const stops = project.destinations;
    const lngs = stops.map(({ lng }) => lng);
    const lats = stops.map(({ lat }) => lat);
    const spanLng = Math.max(0.02, Math.max(...lngs) - Math.min(...lngs));
    const spanLat = Math.max(0.02, Math.max(...lats) - Math.min(...lats));
    const scale = Math.min((width - 36) / spanLng, (height - 30) / spanLat);
    const midLng = (Math.max(...lngs) + Math.min(...lngs)) / 2;
    const midLat = (Math.max(...lats) + Math.min(...lats)) / 2;
    const points = stops.map(({ lng, lat }) => [width / 2 + (lng - midLng) * scale, height / 2 - (lat - midLat) * scale] as const);
    const path = buildCurvedRoutePath(points);
    const showLine = project.routes.some(({ showLine: shown }) => shown);
    const finalPoint = points[points.length - 1];
    return (
        <svg className="mc-template-preview" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <rect width={width} height={height} fill={land} />
            <g opacity="0.18" stroke={line} strokeWidth="0.5">
                {[1, 2, 3, 4, 5, 6, 7].map((index) => <line key={`v${index}`} x1={index * 20} y1="0" x2={index * 20} y2={height} />)}
                {[1, 2, 3, 4].map((index) => <line key={`h${index}`} x1="0" y1={index * 18} x2={width} y2={index * 18} />)}
            </g>
            {points.length > 1 && (
                <>
                    <path d={path} fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.25" />
                    <path d={path} fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        pathLength={1} className={showLine ? 'mc-template-route' : 'mc-template-move'} />
                </>
            )}
            {points.length === 1 && <circle cx={points[0][0]} cy={points[0][1]} r="14" fill="none" stroke={line} strokeWidth="2" className="mc-template-ring" />}
            {points.length > 1 && finalPoint && (
                <circle cx={finalPoint[0]} cy={finalPoint[1]} r="9" fill="none" stroke={line} strokeWidth="1.5" className="mc-template-arrival" />
            )}
            {points.map(([x, y], index) => <circle key={`halo-${stops[index].id}`} cx={x} cy={y} r="6" fill={dot} opacity="0.24" />)}
            {points.map(([x, y], index) => <circle key={stops[index].id} cx={x} cy={y} r="3.5" fill={dot} stroke={land} strokeWidth="1.5" />)}
        </svg>
    );
}
