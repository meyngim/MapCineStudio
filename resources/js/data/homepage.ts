import type { LucideIcon } from 'lucide-react';
import {
    Camera,
    Clapperboard,
    Compass,
    Film,
    Gauge,
    Globe2,
    GraduationCap,
    Languages,
    Layers,
    MapPin,
    MousePointerClick,
    MoveHorizontal,
    Newspaper,
    Orbit,
    Palette,
    Plane,
    Route as RouteIcon,
    SlidersHorizontal,
    Sparkles,
    TrendingUp,
    Video,
    Youtube,
} from 'lucide-react';

export type NavLink = {
    label: string;
    href: string;
};

// Homepage anchors use "/#..." so they still work when the user is on
// /blog or another page. "/blog" is a real page, rendered with an Inertia Link.
export const navLinks: NavLink[] = [
    { label: 'Features', href: '/#features' },
    { label: 'Templates', href: '/#templates' },
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Presets', href: '/#presets' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'Blog', href: '/blog' },
];

// Kinds of teams MapCine is built for. Plain category names, not company logos.
export const collaboratorGroups = ['Newsroom', 'Documentary', 'Travel TV', 'Education', 'Trade Wire'];

export type UseCase = {
    icon: LucideIcon;
    label: string;
    blurb: string;
};

export const useCases: UseCase[] = [
    { icon: Newspaper, label: 'Newsrooms', blurb: 'Locators and explainers on deadline' },
    { icon: Clapperboard, label: 'Documentary', blurb: 'Slow, cinematic map sequences' },
    { icon: Youtube, label: 'YouTube', blurb: 'Essays, history, and geography videos' },
    { icon: Plane, label: 'Travel', blurb: 'Routes and itineraries that feel alive' },
    { icon: TrendingUp, label: 'Business & Trade', blurb: 'Investment and trade flows' },
    { icon: GraduationCap, label: 'Education', blurb: 'Geography lessons students remember' },
];

export type Step = {
    step: string;
    icon: LucideIcon;
    title: string;
    description: string;
};

export const steps: Step[] = [
    {
        step: '01',
        icon: MapPin,
        title: 'Pick places',
        description:
            'Search any place by name or coordinates, from world capitals to Cambodia provinces and districts, and drop in as many stops as your story needs.',
    },
    {
        step: '02',
        icon: Camera,
        title: 'Design camera and map',
        description:
            'Try a camera preset, tune the keyframes, pick a theme, and add Khmer labels, pins, highlights, and callouts until it looks like your brand made it.',
    },
    {
        step: '03',
        icon: Film,
        title: 'Export MP4',
        description:
            'Render a clean 1080p MP4 in 16:9 for YouTube or 9:16 for TikTok, Reels, and Shorts, ready to drop straight into your edit.',
    },
];

export type Feature = {
    icon: LucideIcon;
    title: string;
    description: string;
};

export type FeatureGroup = {
    title: string;
    description: string;
    features: Feature[];
};

export const featureGroups: FeatureGroup[] = [
    {
        title: 'Camera, fully in your hands',
        description: 'Presets to start fast, keyframes to finish exactly the way you imagined it.',
        features: [
            {
                icon: Sparkles,
                title: 'Camera presets',
                description:
                    'Globe to Street, Slow Push In, Fast Dive, Orbit, Flyover, and Pan Across. One click to try, then edit every keyframe.',
            },
            {
                icon: SlidersHorizontal,
                title: 'Per-stop keyframes',
                description:
                    'Set zoom, tilt, bearing, hold time, and flight speed for every stop, with a visual easing picker instead of guessing numbers.',
            },
            {
                icon: Gauge,
                title: 'Speed and easing control',
                description:
                    'Control the timing of every move, from a slow documentary push to a fast breaking-news dive.',
            },
            {
                icon: MousePointerClick,
                title: 'Move without a route',
                description:
                    'The Move segment is camera-only. Fly from place to place with no line, car, or walking animation, perfect for war, news, and trade stories.',
            },
        ],
    },
    {
        title: 'Maps that match your brand',
        description: 'Start with a built-in theme, then make it yours.',
        features: [
            {
                icon: Palette,
                title: 'Custom themes',
                description:
                    'Poipet Insider navy and orange, Dark, Light, Minimal, Vintage, and Satellite, plus a theme builder to save your own brand look.',
            },
            {
                icon: Languages,
                title: 'Khmer labels',
                description:
                    'Show labels in English, Khmer, or both, with Cambodia provinces and districts ready to highlight.',
            },
            {
                icon: MapPin,
                title: 'Custom pins',
                description:
                    'Upload your own icons or pick from a set for companies, projects, factories, ports, and places that matter to your story.',
            },
            {
                icon: Layers,
                title: 'Layer toggles',
                description:
                    'Turn roads, labels, borders, 3D buildings, and terrain on or off to keep every frame clean.',
            },
        ],
    },
    {
        title: 'Story, frame by frame',
        description: 'Routes, flows, numbers, and a timeline that works like a video editor.',
        features: [
            {
                icon: RouteIcon,
                title: 'Route segments',
                description:
                    'Fly, drive, walk, or draw a flight arc between places, following real-world geography.',
            },
            {
                icon: TrendingUp,
                title: 'Flow arrows',
                description:
                    'Animated arrows for trade and investment flows, with direction, pulse, count, and speed you control.',
            },
            {
                icon: Video,
                title: 'Data callouts',
                description:
                    'Big numbers, dates, and labels that appear exactly when the camera arrives, then fade out on cue.',
            },
            {
                icon: Film,
                title: 'Multi-track timeline',
                description:
                    'Camera, Route, Highlight, and Text tracks you can scrub, reorder, trim, and split, just like a video editor.',
            },
        ],
    },
];

export type Template = {
    id: string;
    title: string;
    tag: string;
    description: string;
    route: string;
    secondaryRoute?: string;
    cities: { x: number; y: number; label: string }[];
    duration: string;
    comingSoon?: boolean;
};

export const templates: Template[] = [
    {
        id: 'news-locator',
        title: 'News locator',
        tag: 'News',
        description:
            'From the globe to one street in seconds. Built for breaking news and explainers.',
        route: 'M120 330 Q 400 110 660 150',
        cities: [
            { x: 120, y: 330, label: 'Phnom Penh' },
            { x: 660, y: 150, label: 'Ho Chi Minh City' },
        ],
        duration: '0:08',
    },
    {
        id: 'trade-flow',
        title: 'Trade flow: Phnom Penh to Beijing',
        tag: 'Trade',
        description:
            'Animated arrows carry investment and trade from Cambodia to China, with data callouts along the way.',
        route: 'M150 350 Q 420 90 650 130',
        secondaryRoute: 'M150 350 Q 380 210 560 300',
        cities: [
            { x: 150, y: 350, label: 'Phnom Penh' },
            { x: 650, y: 130, label: 'Beijing' },
        ],
        duration: '0:12',
    },
    {
        id: 'war-explainer',
        title: 'War and conflict explainer',
        tag: 'Explainer',
        description:
            'Move the camera between frontlines and cities with no route line, and highlight regions as the story unfolds.',
        route: 'M140 220 L 360 190 L 580 260',
        cities: [
            { x: 140, y: 220, label: 'Frontline' },
            { x: 580, y: 260, label: 'Capital' },
        ],
        duration: '0:15',
    },
    {
        id: 'travel-route',
        title: 'Travel route',
        tag: 'Travel',
        description:
            'A multi-stop journey with pins and a camera that follows the road, from city to coast.',
        route: 'M120 360 L 280 300 L 430 330 L 600 240',
        cities: [
            { x: 120, y: 360, label: 'Siem Reap' },
            { x: 600, y: 240, label: 'Sihanoukville' },
        ],
        duration: '0:18',
    },
    {
        id: 'city-flyover',
        title: 'City flyover',
        tag: '3D city',
        description:
            'Fly from block to block through a 3D city, from one building to the next. Arriving in v2.',
        route: 'M150 320 Q 400 170 650 320',
        cities: [
            { x: 150, y: 320, label: 'Block A' },
            { x: 650, y: 320, label: 'Block B' },
        ],
        duration: '0:10',
        comingSoon: true,
    },
];

export type CameraPreset = {
    id: string;
    name: string;
    icon: LucideIcon;
    description: string;
    duration: string;
    seconds: number;
    easing: string;
    bestFor: string;
};

export const cameraPresets: CameraPreset[] = [
    {
        id: 'globe-to-street',
        name: 'Globe to Street',
        icon: Globe2,
        description:
            'Start on the globe in space, then dive down through the clouds and land right on your first stop.',
        duration: '4.0s',
        seconds: 8,
        easing: 'Ease in-out',
        bestFor: 'Openers and news locators',
    },
    {
        id: 'slow-push-in',
        name: 'Slow Push In',
        icon: Camera,
        description:
            'A slow, steady push toward one place. Calm, deliberate, and documentary-like.',
        duration: '5.0s',
        seconds: 12,
        easing: 'Ease out',
        bestFor: 'Documentary and explainers',
    },
    {
        id: 'fast-dive',
        name: 'Fast Dive',
        icon: Compass,
        description:
            'A quick drop from high above to street level. Energy for breaking news and big reveals.',
        duration: '2.5s',
        seconds: 5,
        easing: 'Ease in',
        bestFor: 'Breaking news and reveals',
    },
    {
        id: 'orbit',
        name: 'Orbit',
        icon: Orbit,
        description:
            'Circle around a city or region while the camera stays locked on it.',
        duration: '6.0s',
        seconds: 12,
        easing: 'Linear',
        bestFor: 'City showcases and regions',
    },
    {
        id: 'flyover',
        name: 'Flyover',
        icon: Plane,
        description:
            'Sweep low over the map from one place to the next, like a drone shot.',
        duration: '5.5s',
        seconds: 10,
        easing: 'Ease in-out',
        bestFor: 'Travel and journeys',
    },
    {
        id: 'pan-across',
        name: 'Pan Across',
        icon: MoveHorizontal,
        description:
            'Glide sideways across a region to compare places side by side.',
        duration: '4.5s',
        seconds: 10,
        easing: 'Ease in-out',
        bestFor: 'Comparisons and trade routes',
    },
];

export type PricingTier = {
    name: string;
    price: string;
    period: string;
    tagline: string;
    features: string[];
    cta: string;
    highlighted?: boolean;
    comingSoon?: boolean;
};

export const pricingTiers: PricingTier[] = [
    {
        name: 'Free',
        price: '$0',
        period: 'forever',
        tagline: 'For trying ideas and personal videos.',
        features: [
            'Unlimited 1080p MP4 exports',
            'Core map themes',
            '5 destinations per map',
            'Country and region highlights',
            'MapCine watermark on exports',
        ],
        cta: 'Start creating free',
    },
    {
        name: 'Pro',
        price: 'Coming soon',
        period: '',
        tagline: 'For videos that go out into the world.',
        features: [
            'No watermark',
            '4K export',
            'Satellite theme',
            'Custom map themes',
            'Unlimited destinations',
            'Earth zoom opening',
        ],
        cta: 'Coming soon',
        highlighted: true,
        comingSoon: true,
    },
];

export type Faq = {
    q: string;
    a: string;
};

export const faqs: Faq[] = [
    {
        q: 'What is MapCine?',
        a: 'MapCine is a browser-based map animation studio. Add places, design the camera and the map, and export an MP4 video. No software to install, no motion design skills needed.',
    },
    {
        q: 'Is MapCine free?',
        a: 'Yes. The Free plan includes unlimited 1080p exports, core themes, and up to 5 destinations per map, with a small MapCine watermark. Pro is coming soon and there is no payment yet.',
    },
    {
        q: 'What can I export?',
        a: 'MP4 video in 1080p, in 16:9 for YouTube and 9:16 for TikTok, Reels, and Shorts. 4K and transparent exports arrive with Pro.',
    },
    {
        q: 'Do I need After Effects or Blender?',
        a: 'No. MapCine gives you the same kind of camera moves, keyframes, and timeline in the browser, without the learning curve of After Effects, Blender, or DaVinci Resolve.',
    },
    {
        q: 'Does it support Khmer labels and Cambodia provinces?',
        a: 'Yes. You can show labels in English, Khmer, or both, and highlight Cambodia provinces and districts, plus any country, state, or region.',
    },
    {
        q: 'Can I move the camera without a route line?',
        a: 'Yes. The Move segment is camera-only: fly from one place to another, or across several places, with no line, car, or walking animation, and full control of the timing.',
    },
];

export const heroRoute = 'M150 350 C 240 300 300 280 350 300 S 430 360 480 350';
export const heroSecondaryRoute = 'M150 350 Q 420 90 650 130';
export const heroCities = [
    { x: 150, y: 350, label: 'Phnom Penh', khmer: 'ភ្នំពេញ' },
    { x: 350, y: 300, label: 'Ho Chi Minh City' },
    { x: 480, y: 350, label: 'Singapore' },
    { x: 650, y: 130, label: 'Beijing' },
];

export const footerProductLinks = [
    { label: 'Features', href: '/#features' },
    { label: 'Templates', href: '/#templates' },
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Presets', href: '/#presets' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'Blog', href: '/blog' },
];
