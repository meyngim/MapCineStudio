export type MockCity = {
    x: number;
    y: number;
    label: string;
    khmer?: string;
};

type MapMockProps = {
    route: string;
    secondaryRoute?: string;
    cities: MockCity[];
    animated?: boolean;
    duration?: number;
    showLabels?: boolean;
    uid?: string;
    className?: string;
};

/**
 * Pure CSS/SVG stand-in for a real map. No map library is loaded yet.
 * A dotted route flows across a stylised dark teal map while a marker
 * travels along it with SMIL animation.
 */
export default function MapMock({
    route,
    secondaryRoute,
    cities,
    animated = true,
    duration = 8,
    showLabels = true,
    uid = 'map',
    className = '',
}: MapMockProps) {
    return (
        <svg
            viewBox="0 0 800 500"
            className={className}
            role="img"
            aria-label="Animated map preview"
            preserveAspectRatio="xMidYMid slice"
        >
            <defs>
                <pattern
                    id={`mapcine-grid-${uid}`}
                    width="40"
                    height="40"
                    patternUnits="userSpaceOnUse"
                >
                    <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="rgba(148,163,184,0.12)"
                        strokeWidth="1"
                    />
                </pattern>
                <radialGradient id={`mapcine-glow-${uid}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <rect width="800" height="500" fill="#0D1512" />
            <rect width="800" height="500" fill={`url(#mapcine-grid-${uid})`} />
            <path
                d="M-20 120 Q 140 60 260 140 T 520 120 Q 640 90 820 160 L 820 -20 L -20 -20 Z"
                fill="#1A2E26"
                opacity="0.8"
            />
            <path
                d="M-20 520 Q 180 340 360 430 T 820 380 L 820 520 Z"
                fill="#14241E"
                opacity="0.9"
            />
            <path
                d="M520 220 Q 640 180 760 240 Q 700 330 580 320 Q 500 290 520 220 Z"
                fill="#1E332B"
                opacity="0.9"
            />
            <circle cx="400" cy="250" r="190" fill={`url(#mapcine-glow-${uid})`} />
            {secondaryRoute ? (
                <path
                    d={secondaryRoute}
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="2"
                    strokeDasharray="3 8"
                    strokeLinecap="round"
                    className={animated ? 'mapcine-route-flow' : undefined}
                    opacity="0.85"
                />
            ) : null}
            <path
                d={route}
                fill="none"
                stroke="#14B8A6"
                strokeWidth="2.5"
                strokeDasharray="2 10"
                strokeLinecap="round"
                className={animated ? 'mapcine-route-flow' : undefined}
            />
            {cities.map((city) => (
                <g key={city.label}>
                    <circle
                        cx={city.x}
                        cy={city.y}
                        r="10"
                        fill="#14B8A6"
                        opacity="0.25"
                        className="mapcine-soft-pulse"
                    />
                    <circle cx={city.x} cy={city.y} r="5" fill="#14B8A6" stroke="#fff" strokeWidth="1.5" />
                    {showLabels ? (
                        <text
                            x={city.x + 12}
                            y={city.y + 4}
                            fill="#E2E8F0"
                            fontSize="13"
                            fontWeight="600"
                            style={{ fontFamily: "'Sora', sans-serif" }}
                        >
                            {city.label}
                        </text>
                    ) : null}
                    {showLabels && city.khmer ? (
                        <text
                            x={city.x + 12}
                            y={city.y + 20}
                            fill="#94A3B8"
                            fontSize="11"
                            style={{ fontFamily: "'Kantumruy Pro', sans-serif" }}
                        >
                            {city.khmer}
                        </text>
                    ) : null}
                </g>
            ))}
            {animated ? (
                <g>
                    <circle r="7" fill="#14B8A6" stroke="#fff" strokeWidth="2">
                        <animateMotion dur={`${duration}s`} repeatCount="indefinite" path={route} />
                    </circle>
                    <circle r="8" fill="none" stroke="#14B8A6" strokeWidth="1.5" opacity="0.6">
                        <animateMotion dur={`${duration}s`} repeatCount="indefinite" path={route} />
                        <animate attributeName="r" values="8;18;8" dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.7;0;0.7" dur="2s" repeatCount="indefinite" />
                    </circle>
                </g>
            ) : null}
        </svg>
    );
}
