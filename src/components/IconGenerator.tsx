import React, { useState } from 'react';
import { generateAppIcon } from '../services/iconService';
import { Download, RefreshCw, Loader2, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';

export const IconGenerator: React.FC = () => {
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = await generateAppIcon();
      if (url) {
        setIconUrl(url);
      } else {
        setError("Failed to generate icon data.");
      }
    } catch (err: any) {
      console.error('Failed to generate icon:', err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const downloadIcon = () => {
    if (!iconUrl) return;
    const link = document.createElement('a');
    link.href = iconUrl;
    link.download = 'roast-my-ride-icon.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-zinc-900 border-2 border-zinc-800 p-8 rounded-3xl shadow-2xl text-center"
      >
        <button 
          onClick={() => window.location.href = '/'}
          className="mb-6 flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft size={16} />
          <span>Back to App</span>
        </button>

        <h1 className="text-3xl font-bold mb-2 text-yellow-400">Icon Generator</h1>
        <p className="text-zinc-500 text-sm mb-8">Generate your official 512x512 Play Store icon</p>

        <div className="aspect-square w-64 h-64 mx-auto mb-8 bg-black rounded-3xl border-4 border-zinc-800 flex items-center justify-center overflow-hidden shadow-inner relative group">
          {iconUrl ? (
            <img src={iconUrl} alt="App Icon" className="w-full h-full object-cover" />
          ) : (
            <div className="text-zinc-700 font-bold text-xs uppercase tracking-widest px-4">
              {loading ? "Generating..." : error ? <span className="text-red-500 text-center block">{error}</span> : "No Icon Generated"}
            </div>
          )}
          {loading && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
              <Loader2 className="animate-spin text-yellow-400" size={48} />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-4 bg-yellow-400 text-black font-bold rounded-xl hover:bg-yellow-300 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {iconUrl ? <RefreshCw size={20} /> : <Sparkles size={20} />}
            <span>{iconUrl ? "Regenerate Icon" : "Generate Icon"}</span>
          </button>

          {iconUrl && (
            <button
              onClick={downloadIcon}
              className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-2"
            >
              <Download size={20} />
              <span>Download 512x512 PNG</span>
            </button>
          )}
        </div>

        <p className="mt-6 text-[10px] text-zinc-600 uppercase font-bold tracking-widest">
          Ready for Google Play Console
        </p>
      </motion.div>
    </div>
  );
};

const Sparkles = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
  </svg>
);
