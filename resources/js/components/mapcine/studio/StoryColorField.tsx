import { ChevronDown } from 'lucide-react';
import { useRef } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';

export default function StoryColorField({ label, color, onChange }: {
    label: string;
    color: string;
    onChange: (color: string) => void;
}) {
    const details = useRef<HTMLDetailsElement>(null);
    const summary = useRef<HTMLElement>(null);

    return (
        <details ref={details} name="studio-sidebar-colors" className="mc-sidebar-color"
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || !details.current?.open) return;
                event.preventDefault();
                event.stopPropagation();
                details.current.open = false;
                summary.current?.focus();
            }}>
            <summary ref={summary}>
                <span>{label}</span>
                <span className="mc-sidebar-color-value">
                    <span className="mc-sidebar-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="mc-sidebar-color-code">{color.toUpperCase()}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                </span>
            </summary>
            <div className="mc-sidebar-color-body">
                <HexColorPicker color={color} onChange={onChange} aria-label={label + ' picker'} />
                <label>
                    <span>Hex color</span>
                    <HexColorInput color={color} onChange={onChange} prefixed aria-label={label + ' hex'} spellCheck={false} autoComplete="off"
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} />
                </label>
            </div>
        </details>
    );
}
