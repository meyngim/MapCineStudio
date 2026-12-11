import { Music, Pause, Play, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { musicTracks } from '@/data/music';
import { defaultMusic } from '@/data/story-styles';
import { renderMusic, storeUploadedMusic } from '@/lib/music-render';
import { useStudioStore } from '@/stores/studio-store';
import type { MusicSettings, MusicTrackId } from '@/types/project';
import { useSidebarScroll } from './use-sidebar-scroll';

const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm';
const action = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-40';
const musicLimitMB = 30;

type MusicPanelProps = { status: { loading: boolean; error: string }; hasNarration: boolean };

// Background music (V4): a code-made track or the user's own file, with
// volume, fades, and a dip under the narration.
export default function MusicPanel({ status, hasNarration }: MusicPanelProps) {
    const music = useStudioStore((state) => state.story?.music);
    const changeStory = useStudioStore((state) => state.changeStory);
    const panel = useSidebarScroll('music');
    const input = useRef<HTMLInputElement>(null);
    const [sample, setSample] = useState<MusicTrackId>();
    const [uploadError, setUploadError] = useState('');
    const player = useRef<{ context: AudioContext; source: AudioBufferSourceNode } | undefined>(undefined);

    function setMusic(next: MusicSettings | undefined, group?: string) {
        changeStory((current) => {
            const { music: _music, ...rest } = current;
            return next ? { ...rest, music: next } : rest;
        }, group);
    }
    const edit = (changes: Partial<MusicSettings>, group?: string) => setMusic({ ...(music ?? defaultMusic()), ...changes }, group);

    function stopSample() {
        const current = player.current;
        player.current = undefined;
        setSample(undefined);
        if (!current) return;
        try { current.source.stop(); } catch { /* ended */ }
        void current.context.close().catch(() => undefined);
    }

    async function playSample(track: MusicTrackId) {
        stopSample();
        setSample(track);
        const context = new AudioContext();
        const buffer = await renderMusic(track, 8);
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = 0.7;
        source.connect(gain).connect(context.destination);
        source.onended = () => { if (player.current?.source === source) stopSample(); };
        player.current = { context, source };
        source.start();
    }
    useEffect(() => stopSample, []);

    async function upload(file: File | undefined) {
        if (!file) return;
        setUploadError('');
        if (file.size > musicLimitMB * 1_000_000 || !/\.(mp3|wav|m4a|ogg)$/i.test(file.name)) {
            setUploadError(`Choose an MP3, WAV, M4A, or OGG file up to ${musicLimitMB} MB.`);
            return;
        }
        try {
            await storeUploadedMusic(file);
            edit({ track: 'upload', filename: file.name });
        } catch {
            setUploadError('This browser could not keep the file. Try a smaller file.');
        }
    }

    return (
        <section ref={panel} aria-label="Music settings" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="font-display text-sm font-semibold">Background music</h2>
            <div className="mc-music-tracks" role="radiogroup" aria-label="Music track">
                <button type="button" role="radio" aria-checked={!music} onClick={() => setMusic(undefined)} className="mc-music-track">
                    <span className="mc-music-name">No music</span>
                </button>
                {musicTracks.map(({ id, label, mood }) => (
                    <div key={id} className="mc-music-row">
                        <button type="button" role="radio" aria-checked={music?.track === id} onClick={() => edit({ track: id, filename: undefined })} className="mc-music-track">
                            <span className="mc-music-name">{label}</span>
                            <span className="mc-music-mood">{mood}</span>
                        </button>
                        <button type="button" className="mc-music-listen" aria-label={sample === id ? `Stop ${label}` : `Listen to ${label}`}
                            onClick={() => (sample === id ? stopSample() : void playSample(id))}>
                            {sample === id ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                        </button>
                    </div>
                ))}
                {music?.track === 'upload' && (
                    <button type="button" role="radio" aria-checked className="mc-music-track">
                        <span className="mc-music-name"><Music size={13} className="mr-1 inline" aria-hidden="true" />{music.filename ?? 'Your music'}</span>
                        <span className="mc-music-mood">Your file, kept in this browser</span>
                    </button>
                )}
            </div>
            <input ref={input} type="file" accept=".mp3,.wav,.m4a,.ogg" hidden aria-label="Choose a music file"
                onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
            <button type="button" className={action} onClick={() => input.current?.click()}>
                <Upload size={14} aria-hidden="true" /> Use your own music
            </button>
            <p className="text-[11px] text-slate-300">Use only music you have the right to use. The built-in tracks are made by MapCine and free to use in your videos.</p>
            {uploadError && <p role="alert" className="text-xs text-red-300">{uploadError}</p>}
            {music && (
                <div className="grid gap-2.5">
                    <label className="grid gap-1 text-xs font-medium">Volume
                        <input type="range" min={0} max={1} step={0.05} value={music.volume} aria-valuetext={`${Math.round(music.volume * 100)}%`}
                            onChange={(event) => edit({ volume: Number(event.target.value) }, 'music-volume')} />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">Fade in and out
                        <select className={field} value={music.fadeSeconds} onChange={(event) => edit({ fadeSeconds: Number(event.target.value) })}>
                            <option value={0}>No fade</option>
                            <option value={1}>1 second</option>
                            <option value={2}>2 seconds</option>
                            <option value={4}>4 seconds</option>
                        </select>
                    </label>
                    <label className="flex items-start gap-2 text-xs">
                        <input type="checkbox" checked={music.duck} onChange={(event) => edit({ duck: event.target.checked })} />
                        <span>Lower the music while the narration speaks{!hasNarration && <span className="block text-slate-400">No narration yet, so nothing to lower.</span>}</span>
                    </label>
                    <button type="button" className={action} onClick={() => setMusic(undefined)}>
                        <Trash2 size={14} aria-hidden="true" /> Remove music
                    </button>
                </div>
            )}
            <p role="status" className="text-[11px] text-slate-300">{status.error || (music && status.loading ? 'Preparing the music…' : music ? 'Press Play to hear it with the video.' : '')}</p>
        </section>
    );
}
