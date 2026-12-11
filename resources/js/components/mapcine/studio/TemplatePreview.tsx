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
    const path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const showLine = project.routes.some(({ showLine: shown }) => shown);
    return (
        <svg className="mc-template-preview" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <rect width={width} height={height} fill={land} />
            <g opacity="0.18" stroke={line} strokeWidth="0.5">
                {[1, 2, 3, 4, 5, 6, 7].map((index) => <line key={`v${index}`} x1={index * 20} y1="0" x2={index * 20} y2={height} />)}
                {[1, 2, 3, 4].map((index) => <line key={`h${index}`} x1="0" y1={index * 18} x2={width} y2={index * 18} />)}
            </g>
            {points.length > 1 && (
                <path d={path} fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    pathLength={1} className={showLine ? 'mc-template-route' : 'mc-template-move'} />
            )}
            {points.length === 1 && <circle cx={points[0][0]} cy={points[0][1]} r="14" fill="none" stroke={line} strokeWidth="2" className="mc-template-ring" />}
            {points.map(([x, y], index) => <circle key={stops[index].id} cx={x} cy={y} r="3.5" fill={dot} stroke={land} strokeWidth="1.5" />)}
        </svg>
    );
}
