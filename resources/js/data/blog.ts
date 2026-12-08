export type BlogPost = {
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    date: string;
    readTime: string;
    author: string;
    tags: string[];
    featured: boolean;
    content: string[];
};

export const blogCategories = ['All', 'News', 'Camera', 'Trade', 'Storytelling', 'Map style', 'Product'] as const;

export const blogPosts: BlogPost[] = [
    {
        slug: 'news-locator-map-in-two-minutes',
        title: 'How to make a news locator map in 2 minutes',
        excerpt:
            'Breaking news does not wait for a motion designer. Here is the fastest way to turn a dateline into a broadcast-ready locator map.',
        category: 'News',
        date: 'Dec 8, 2026',
        readTime: '4 min read',
        author: 'MapCine Team',
        tags: ['News', 'Locator', 'Beginner'],
        featured: true,
        content: [
            'A locator map answers one question in a few seconds: where did this happen? If the viewer has to work to find the place, the map has already failed, no matter how good it looks.',
            'Start by searching for the place, not by drawing it. Type the city, province, or address, drop a pin, and let the map do the geography. A locator built from real map data is accurate by default, which is exactly what a newsroom needs on deadline.',
            'Pick the Globe to Street preset. It opens on the globe, dives down, and lands on your first stop, which gives the viewer the context of the country before the detail of the street. Keep the whole move short, around four seconds, so it fits a news package without eating into the voiceover.',
            'Add one label and one hold. Name the place, hold the camera still for a beat so the viewer can read it, then export. If the story needs a second place, add it as a Move segment with no route line, the camera simply flies there, and the viewer follows.',
            'Before you export, check two things: that the label is readable at the size your audience will see it, and that the aspect ratio matches where it will air, 16:9 for broadcast and YouTube, 9:16 for social. Then render at 1080p and drop the clip straight into your edit.',
            'That is the whole workflow. The next time a story breaks, you will spend your two minutes on the story, not on the map.',
        ],
    },
    {
        slug: 'camera-presets-explained',
        title: 'Camera presets explained: Globe to Street vs Fast Dive',
        excerpt:
            'Two presets, two very different feelings. Learn when to open from space and when to drop straight onto the street.',
        category: 'Camera',
        date: 'Dec 5, 2026',
        readTime: '5 min read',
        author: 'MapCine Team',
        tags: ['Camera', 'Presets', 'Keyframes'],
        featured: false,
        content: [
            'Every preset in MapCine is a set of keyframes with a point of view. Globe to Street and Fast Dive both end on the same place, but they tell the viewer two different things about how to feel about it.',
            'Globe to Street starts on the globe in space, then dives through the clouds and lands on your first stop. It is the right opening when the viewer needs context first: which country, which region, and then which city. News locators, explainers, and documentaries all benefit from that slow zoom-out-to-zoom-in logic.',
            'Fast Dive skips the context and goes straight for impact. It drops from high above to street level in about two and a half seconds, which suits breaking news, big reveals, and moments where the place itself is the news. The speed is the message: something just happened here.',
            'The rule of thumb is simple. If the viewer does not know where the story is, open with Globe to Street. If the viewer already knows the place and you want their attention on it right now, use Fast Dive.',
            'Both presets are only starting points. After you pick one, open the keyframes and tune the hold time, the flight speed, and the easing. A slightly longer hold at the end of a Fast Dive, for example, gives the viewer a beat to read the label before the voiceover moves on.',
            'Try each preset on the same route once. You will feel the difference in two minutes, and you will never pick one by accident again.',
        ],
    },
    {
        slug: 'trade-flows-phnom-penh-beijing',
        title: 'Trade flows: telling a Phnom Penh to Beijing story',
        excerpt:
            'A trade story is a story about movement. Flow arrows, data callouts, and a calm camera are all you need to tell it clearly.',
        category: 'Trade',
        date: 'Dec 3, 2026',
        readTime: '5 min read',
        author: 'MapCine Team',
        tags: ['Trade', 'Flow arrows', 'Callouts'],
        featured: false,
        content: [
            'Trade is hard to film. You cannot point a camera at an investment flow, so you draw it. A good trade map turns an abstract relationship between two places into something the viewer can follow with their eyes.',
            'Start with the two endpoints. Phnom Penh is the origin, Beijing is the destination, and the arrow between them is the story. Use a flow arrow, not a plain line: direction, animated dashes, and a pulse tell the viewer which way things move, without a single word.',
            'Add one data callout at a time, and tie each one to the timeline. A number should appear exactly when the camera arrives at the place it describes, and fade out before the next one appears. Two numbers on screen at once is already one too many.',
            'Keep the camera calm. A Slow Push In or a gentle Flyover lets the viewer read the flow, while a Fast Dive would fight the data for attention. The map is the evidence here, so let it sit still long enough to be read.',
            'Finish on the destination with a hold. The viewer should remember where the flow ends up, not just that it moved. Then export in 16:9 for your main video, and the same project in 9:16 for social, without rebuilding anything.',
            'If the story has more than two places, add them as stops in order and let the camera visit each one. The timeline is your script: one stop, one idea, one callout.',
        ],
    },
    {
        slug: 'move-without-a-route',
        title: 'Move without a route: camera-only moves for war and conflict explainers',
        excerpt:
            'Some stories do not need a driving car or a drawn line. The Move segment lets the camera fly between places on its own, with timing you control.',
        category: 'Storytelling',
        date: 'Dec 1, 2026',
        readTime: '4 min read',
        author: 'MapCine Team',
        tags: ['Storytelling', 'Move segment', 'Explainers'],
        featured: false,
        content: [
            'Not every journey on a map is a journey in real life. When you explain a conflict, a frontline, or a chain of events, the camera needs to move between places, but there is no road, no car, and no walking to show.',
            'That is what the Move segment is for. It is camera-only: the camera flies from place A to place B to place C, with no route line drawn underneath it. The viewer follows the geography without being told a false story about how someone travelled.',
            'Timing is the whole craft here. Give each stop its own hold time, and set the flight speed per segment, so the camera lingers where the story is and moves quickly past the places that are only on the way. A slow move says this place matters. A fast move says we are passing through.',
            'Pair each stop with a highlight, not a line. Fill a region, outline a frontline, or drop a pin on a city, and let the highlight appear as the camera arrives. The map stays honest: here is the place, here is the area, here is what happened.',
            'Keep the styling restrained. Muted themes, plain labels, and no decoration fit a serious story better than bright colours and effects. The map should feel like evidence, not entertainment.',
            'Build the sequence as a list of stops, in the order the story tells them. When the order is right, the camera work disappears and only the story is left.',
        ],
    },
    {
        slug: 'khmer-labels-cambodia-provinces',
        title: 'Khmer labels and Cambodia provinces on your map',
        excerpt:
            'Your audience reads Khmer. Your map should too. How to use Khmer labels and highlight provinces and districts clearly.',
        category: 'Map style',
        date: 'Nov 28, 2026',
        readTime: '4 min read',
        author: 'MapCine Team',
        tags: ['Khmer', 'Cambodia', 'Themes'],
        featured: false,
        content: [
            'A map made for a Cambodian audience should speak Khmer. Labels in English only force part of your audience to translate in their head, which is the opposite of what a good map does.',
            'MapCine lets you show labels in English, Khmer, or both. Both is usually the right choice for a general audience: the Khmer name for local viewers, the English name for everyone else. For a video aimed squarely at a Khmer-speaking audience, Khmer alone is cleaner.',
            'Use the Kantumruy Pro font for Khmer text. It is clean and modern at small sizes, which matters, because map labels are almost always small. A font that looks good in a headline can still be unreadable at label size.',
            'Provinces and districts work the same way as countries: pick one, and MapCine fills and outlines it. Highlight one province at a time, so the viewer knows exactly where to look. Highlighting five provinces at once is the same as highlighting none of them.',
            'Pair the highlight with a pin and a short label. A province name, a city pin, and a one-line callout are enough to anchor a whole story about that place.',
            'If your map is for a client, save the whole look as a custom theme, land, water, roads, borders, and labels in your brand colours, so every video you make for them looks like it came from the same team.',
        ],
    },
    {
        slug: 'from-map-to-3d-city',
        title: 'From map to 3D city: what is coming in v2',
        excerpt:
            'The map is v1. The city is v2. Here is how block-to-block 3D city animation will work, and what stays the same.',
        category: 'Product',
        date: 'Nov 25, 2026',
        readTime: '3 min read',
        author: 'MapCine Team',
        tags: ['Product', '3D city', 'Roadmap'],
        featured: false,
        content: [
            'MapCine v1 is about the map: countries, provinces, routes, and camera moves across the world. V2 goes one level deeper, into the city itself, flying from one block to the next and from one building to the next.',
            'The idea is the same as the map, just closer. Instead of flying from Phnom Penh to Beijing, the camera flies from one building to another in the same city, tilting down so the buildings rise around it. The story changes from where a place is to what it looks like up close.',
            '3D buildings and terrain are the foundation. Buildings rise to their real heights as the camera comes in low, and the ground shows its relief, so a flyover through a city feels like the place it is, not a flat picture of it.',
            'What stays the same is everything you already learned in v1. The same camera presets, the same keyframes, the same timeline, and the same Move segment, only now the stops are buildings and blocks instead of cities and countries.',
            'We are building v1 first and building it well, because a shaky map would make a shaky city. The 3D city arrives in v2, when the map animation is already solid.',
        ],
    },
];

export function getBlogPost(slug: string): BlogPost | undefined {
    return blogPosts.find((post) => post.slug === slug);
}

export function getRelatedPosts(slug: string, count = 3): BlogPost[] {
    const current = getBlogPost(slug);
    if (!current) {
        return blogPosts.slice(0, count);
    }
    const sameCategory = blogPosts.filter((post) => post.slug !== slug && post.category === current.category);
    const others = blogPosts.filter((post) => post.slug !== slug && post.category !== current.category);
    return [...sameCategory, ...others].slice(0, count);
}
