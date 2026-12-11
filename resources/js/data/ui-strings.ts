// V7: the studio chrome in Khmer. Keys are the English text, so anything not
// translated yet falls back to English and the English studio is unchanged.
// Only the chrome is translated (tools, panel titles, top bar, start screen,
// guide, settings); panel contents stay English for now.
//
// These translations were written without a native reader. A Khmer reader
// should check them before they are presented as finished (see PROGRESS.md).

export type UiLanguage = 'en' | 'km';

export const uiLanguages: { value: UiLanguage; label: string }[] = [
    { value: 'en', label: 'English' },
    { value: 'km', label: 'ខ្មែរ (Khmer)' },
];

export const khmerStrings: Record<string, string> = {
    // Tool rail
    'Add place': 'បន្ថែមទីកន្លែង',
    Scenes: 'ឈុត',
    Route: 'ផ្លូវ',
    Highlight: 'គូសចំណាំ',
    Text: 'អត្ថបទ',
    Titles: 'ចំណងជើង',
    Music: 'តន្ត្រី',
    Theme: 'រចនាប័ទ្ម',
    'Add places (stops)': 'បន្ថែមទីកន្លែង',
    'Scenes: frame each place (camera)': 'ឈុត៖ កំណត់ស៊ុមកាមេរ៉ាសម្រាប់ទីកន្លែងនីមួយៗ',
    'How you travel between places': 'របៀបធ្វើដំណើររវាងទីកន្លែង',
    'Highlight areas and add pins': 'គូសចំណាំតំបន់ និងបន្ថែមម្ជុលចំណាំ',
    'Text on the map and captions (callouts)': 'អត្ថបទលើផែនទី និងចំណងជើងរង',
    'Title and end cards, logo, brand kit, transitions': 'ផ្ទាំងចំណងជើង ផ្ទាំងបញ្ចប់ ឡូហ្គោ ម៉ាកយីហោ និងការផ្លាស់ប្តូរឈុត',
    'Background music': 'តន្ត្រីផ្ទៃខាងក្រោយ',
    'Map colours and layers': 'ពណ៌ និងស្រទាប់ផែនទី',
    // Panel titles
    Places: 'ទីកន្លែង',
    'Travel between places': 'ការធ្វើដំណើររវាងទីកន្លែង',
    'Highlight areas': 'គូសចំណាំតំបន់',
    'Text on the map': 'អត្ថបទលើផែនទី',
    'Titles and branding': 'ចំណងជើង និងម៉ាកយីហោ',
    'Map appearance': 'រូបរាងផែនទី',
    // Top bar
    Templates: 'គំរូ',
    Preview: 'មើលជាមុន',
    Pause: 'ផ្អាក',
    Export: 'នាំចេញ',
    Help: 'ជំនួយ',
    'Saved in this browser': 'បានរក្សាទុកក្នុងកម្មវិធីរុករកនេះ',
    'Saved to your account': 'បានរក្សាទុកក្នុងគណនីរបស់អ្នក',
    'Not saved yet': 'មិនទាន់រក្សាទុក',
    'Saving…': 'កំពុងរក្សាទុក…',
    'Couldn’t save': 'មិនអាចរក្សាទុកបាន',
    'Template preview · changes are not saved': 'មើលគំរូជាមុន · ការកែប្រែមិនត្រូវបានរក្សាទុកទេ',
    // Guide strip
    Step: 'ជំហាន',
    ', done': ' រួចរាល់',
    'Add places': 'បន្ថែមទីកន្លែង',
    'Pick a look': 'ជ្រើសរើសរូបរាង',
    'Preview and download': 'មើលជាមុន និងទាញយក',
    // Start screen
    'New map video': 'វីដេអូផែនទីថ្មី',
    'Where to first?': 'ទៅណាមុនគេ?',
    'Search for a place. Add a second one and MapCine flies the camera between them.': 'ស្វែងរកទីកន្លែងមួយ។ បន្ថែមទីកន្លែងទីពីរ ហើយ MapCine នឹងហោះកាមេរ៉ាពីមួយទៅមួយ។',
    'Try Phnom Penh, Tokyo, or Paris': 'សាកល្បង ភ្នំពេញ តូក្យូ ឬ ប៉ារីស',
    'or start from a template': 'ឬចាប់ផ្តើមពីគំរូ',
    // Play bar
    'Advanced timeline': 'បន្ទាត់ពេលវេលាលម្អិត',
    Storyboard: 'ផ្ទាំងរឿង',
    // Settings
    Settings: 'ការកំណត់',
    'Editor language': 'ភាសាកម្មវិធី',
    'Editor appearance': 'រូបរាងកម្មវិធី',
    Light: 'ភ្លឺ',
    Dark: 'ងងឹត',
    'Map label language': 'ភាសាឈ្មោះលើផែនទី',
    English: 'អង់គ្លេស',
    'Khmer (ខ្មែរ)': 'ខ្មែរ',
    'Khmer and English': 'ខ្មែរ និងអង់គ្លេស',
    'Changes place names on this map, not the editor language.': 'ប្តូរឈ្មោះទីកន្លែងលើផែនទីនេះ មិនមែនភាសាកម្មវិធីទេ។',
    'Show advanced settings': 'បង្ហាញការកំណត់លម្អិត',
    'Opens camera numbers, motion curves, and the track timeline everywhere.': 'បើកលេខកាមេរ៉ា ខ្សែកោងចលនា និងបន្ទាត់ពេលវេលាតាមបទ នៅគ្រប់កន្លែង។',
    'Menus and buttons. Some panels are still in English.': 'ម៉ឺនុយ និងប៊ូតុង។ ផ្ទាំងខ្លះនៅតែជាភាសាអង់គ្លេស។',
    // Make it yours
    'Make it yours': 'ធ្វើជារបស់អ្នក',
    Replace: 'ជំនួស',
    Change: 'ប្តូរ',
    Done: 'រួចរាល់',
};

export function translate(language: UiLanguage, text: string) {
    return language === 'km' ? (khmerStrings[text] ?? text) : text;
}
