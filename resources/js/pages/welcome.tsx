import { useState } from 'react';
import { Head } from '@inertiajs/react';
import Header from '@/components/mapcine/Header';
import Hero from '@/components/mapcine/Hero';
import Collaborators from '@/components/mapcine/Collaborators';
import UseCases from '@/components/mapcine/UseCases';
import HowItWorks from '@/components/mapcine/HowItWorks';
import Features from '@/components/mapcine/Features';
import Templates from '@/components/mapcine/Templates';
import Presets from '@/components/mapcine/Presets';
import Pricing from '@/components/mapcine/Pricing';
import Faq from '@/components/mapcine/Faq';
import Footer from '@/components/mapcine/Footer';
import { cameraPresets } from '@/data/homepage';

export default function Welcome() {
    const [activePresetId, setActivePresetId] = useState(cameraPresets[0].id);
    const activePreset = cameraPresets.find((preset) => preset.id === activePresetId) ?? cameraPresets[0];

    return (
        <div className="mapcine min-h-screen overflow-x-hidden bg-white font-sans text-slate-900 dark:bg-[#0D1512] dark:text-white">
            <Head title="MapCine — Cinematic Map Animation Studio" />
            <Header />
            <main>
                <Hero
                    activePreset={activePreset}
                    onPresetChange={(preset) => setActivePresetId(preset.id)}
                />
                <Collaborators />
                <UseCases />
                <HowItWorks />
                <Features />
                <Templates />
                <Presets
                    activePreset={activePreset}
                    onPresetChange={(preset) => setActivePresetId(preset.id)}
                />
                <Pricing />
                <Faq />
            </main>
            <Footer />
        </div>
    );
}
