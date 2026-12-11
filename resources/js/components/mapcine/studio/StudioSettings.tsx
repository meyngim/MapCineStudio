import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Languages, Moon, Settings, SlidersHorizontal, Sun } from 'lucide-react';
import type { LabelLanguage } from '@/data/themes';
import { useEditorPreferences } from '@/stores/editor-preferences';
import type { EditorAppearance } from './StudioTopBar';

type StudioSettingsProps = {
    appearance: EditorAppearance;
    onToggleAppearance?: () => void;
    language: LabelLanguage;
    onLanguageChange: (language: LabelLanguage) => void;
};

const languages = [
    { value: 'en', label: 'English' },
    { value: 'km', label: 'Khmer (ខ្មែរ)' },
    { value: 'both', label: 'Khmer and English' },
] as const;

function Selected() {
    return <DropdownMenu.ItemIndicator className="mc-settings-check">
        <Check className="size-4" aria-hidden="true" />
    </DropdownMenu.ItemIndicator>;
}

export default function StudioSettings({ appearance, onToggleAppearance, language, onLanguageChange }: StudioSettingsProps) {
    const advanced = useEditorPreferences((state) => state.advanced);
    const setAdvanced = useEditorPreferences((state) => state.setAdvanced);
    return (
        <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger type="button" className="mc-settings-trigger" aria-label="Settings" title="Settings">
                <Settings className="size-4" aria-hidden="true" />
            </DropdownMenu.Trigger>
            {/* Keep the menu inside the Studio so it inherits the chosen editor palette. */}
            <DropdownMenu.Content className="mc-settings-menu" align="end" sideOffset={7} collisionPadding={10} aria-label="Studio settings">
                <DropdownMenu.Label className="mc-settings-title">Settings</DropdownMenu.Label>
                <DropdownMenu.Label className="mc-settings-label">Editor appearance</DropdownMenu.Label>
                <DropdownMenu.RadioGroup aria-label="Editor appearance" value={appearance}
                    onValueChange={(next) => { if (next !== appearance) onToggleAppearance?.(); }}>
                    <DropdownMenu.RadioItem value="light" className="mc-settings-option" onSelect={(event) => event.preventDefault()}>
                        <Sun className="size-4" aria-hidden="true" /> Light <Selected />
                    </DropdownMenu.RadioItem>
                    <DropdownMenu.RadioItem value="dark" className="mc-settings-option" onSelect={(event) => event.preventDefault()}>
                        <Moon className="size-4" aria-hidden="true" /> Dark <Selected />
                    </DropdownMenu.RadioItem>
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="mc-settings-divider" />
                <DropdownMenu.Label className="mc-settings-label">Map label language</DropdownMenu.Label>
                <DropdownMenu.RadioGroup aria-label="Map label language" value={language}
                    onValueChange={(next) => {
                        if (next === 'en' || next === 'km' || next === 'both') onLanguageChange(next);
                    }}>
                    {languages.map(({ value, label }) => (
                        <DropdownMenu.RadioItem key={value} value={value} className="mc-settings-option" onSelect={(event) => event.preventDefault()}>
                            <Languages className="size-4" aria-hidden="true" /> {label} <Selected />
                        </DropdownMenu.RadioItem>
                    ))}
                </DropdownMenu.RadioGroup>
                <p className="mc-settings-note">Changes place names on this map, not the editor language.</p>
                <DropdownMenu.Separator className="mc-settings-divider" />
                <DropdownMenu.CheckboxItem className="mc-settings-option" checked={advanced}
                    onCheckedChange={(checked) => setAdvanced(checked === true)} onSelect={(event) => event.preventDefault()}>
                    <SlidersHorizontal className="size-4" aria-hidden="true" /> Show advanced settings
                    <DropdownMenu.ItemIndicator className="mc-settings-check"><Check className="size-4" aria-hidden="true" /></DropdownMenu.ItemIndicator>
                </DropdownMenu.CheckboxItem>
                <p className="mc-settings-note">Opens camera numbers, motion curves, and the track timeline everywhere.</p>
            </DropdownMenu.Content>
        </DropdownMenu.Root>
    );
}
