import React, { useState } from 'react';
import { generateScreenshot } from '../services/iconService';
import { Download, RefreshCw, Loader2, ArrowLeft, Smartphone } from 'lucide-react';
import { motion } from 'framer-motion';

type ScreenshotType = 'home' | 'roast' | 'leaderboard';

export const ScreenshotGenerator: React.FC = () => {
  const [screenshots, setScreenshots] = useState<Record<ScreenshotType, string | null>>({
    home: null,
    roast: null,
    leaderboard: null
  });
  const [loading, setLoading] = useState<Record<ScreenshotType, boolean>>({
    home: false,
    roast: false,
    leaderboard: false
  });
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (type: ScreenshotType) => {
    setLoading(prev => ({ ...prev, [type]: true }));
    setError(null);
    try {
      const url = await generateScreenshot(type);
      if (url) {
        setScreenshots(prev => ({ ...prev, [type]: url }));
      }
    } catch (err: any) {
      console.error(`Failed to generate ${type} screenshot:`, err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(prev => ({ ...prev, [type]: false }));
    }
  };

  const downloadImage = (type: ScreenshotType) => {
    const url = screenshots[type];
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `roast-my-ride-screenshot-${type}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const types: { id: ScreenshotType; label: string }[] = [
    { id: 'home', label: 'Home Screen' },
    { id: 'roast', label: 'Roast Result' },
    { id: 'leaderboard', label: 'Leaderboard' }
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-6 font-sans">
      <div className="max-w-6xl mx-auto">
        <button 
          onClick={() => window.location.href = '/'}
          className="mb-8 flex items-center gap-2 text-zinc-500 hover:text-white transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Back to App</span>
        </button>

        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-2 text-yellow-400">Screenshot Generator</h1>
          <p className="text-zinc-500">Generate professional 9:16 screenshots for Google Play Console</p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500/50 text-red-500 rounded-xl text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {types.map(({ id, label }) => (
            <motion.div 
              key={id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-zinc-900 border-2 border-zinc-800 p-6 rounded-3xl flex flex-col items-center"
            >
              <h3 className="text-lg font-bold mb-4 text-zinc-300">{label}</h3>
              
              <div className="aspect-[9/16] w-full bg-black rounded-2xl border-4 border-zinc-800 flex items-center justify-center overflow-hidden shadow-inner relative mb-6 group">
                {screenshots[id] ? (
                  <img src={screenshots[id]!} alt={label} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-zinc-700 font-bold text-[10px] uppercase tracking-widest text-center px-4">
                    {loading[id] ? "Generating..." : "No Image"}
                  </div>
                )}
                {loading[id] && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                    <Loader2 className="animate-spin text-yellow-400" size={32} />
                  </div>
                )}
              </div>

              <div className="w-full space-y-3">
                <button
                  onClick={() => handleGenerate(id)}
                  disabled={loading[id]}
                  className="w-full py-3 bg-zinc-800 text-white font-bold rounded-xl hover:bg-zinc-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                >
                  {screenshots[id] ? <RefreshCw size={16} /> : <Smartphone size={16} />}
                  <span>{screenshots[id] ? "Regenerate" : "Generate"}</span>
                </button>

                {screenshots[id] && (
                  <button
                    onClick={() => downloadImage(id)}
                    className="w-full py-3 bg-yellow-400 text-black font-bold rounded-xl hover:bg-yellow-300 transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    <Download size={16} />
                    <span>Download PNG</span>
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-12 p-6 bg-zinc-900/50 rounded-2xl border border-zinc-800 text-center">
          <h4 className="text-sm font-bold uppercase text-zinc-400 mb-2">Play Store Screenshot Tips:</h4>
          <p className="text-xs text-zinc-500 max-w-2xl mx-auto">
            Google Play requires at least 2 screenshots. These AI-generated mockups are designed to match your app's 
            vibe and meet the 9:16 aspect ratio requirements. You can also take real screenshots on your phone 
            and upload them alongside these!
          </p>
        </div>
      </div>
    </div>
  );
};
