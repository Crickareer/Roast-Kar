import React, { useState } from 'react';
import { generateFeatureGraphic } from '../services/iconService';
import { Download, RefreshCw, Loader2, ArrowLeft, Image as ImageIcon } from 'lucide-react';
import { motion } from 'framer-motion';

export const FeatureGraphicGenerator: React.FC = () => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = await generateFeatureGraphic();
      if (url) {
        setImageUrl(url);
      } else {
        setError("Failed to generate graphic data.");
      }
    } catch (err: any) {
      console.error('Failed to generate graphic:', err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const downloadImage = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = 'roast-my-ride-feature-graphic.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl w-full bg-zinc-900 border-2 border-zinc-800 p-8 rounded-3xl shadow-2xl text-center"
      >
        <button 
          onClick={() => window.location.href = '/'}
          className="mb-6 flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft size={16} />
          <span>Back to App</span>
        </button>

        <h1 className="text-3xl font-bold mb-2 text-yellow-400">Feature Graphic Generator</h1>
        <p className="text-zinc-500 text-sm mb-8">Generate your official 1024x500 Play Store banner</p>

        <div className="aspect-[1024/500] w-full max-w-3xl mx-auto mb-8 bg-black rounded-2xl border-4 border-zinc-800 flex items-center justify-center overflow-hidden shadow-inner relative group">
          {imageUrl ? (
            <img src={imageUrl} alt="Feature Graphic" className="w-full h-full object-cover" />
          ) : (
            <div className="text-zinc-700 font-bold text-xs uppercase tracking-widest px-4">
              {loading ? "Generating..." : error ? <span className="text-red-500 text-center block">{error}</span> : "No Graphic Generated"}
            </div>
          )}
          {loading && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
              <Loader2 className="animate-spin text-yellow-400" size={48} />
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="px-8 py-4 bg-yellow-400 text-black font-bold rounded-xl hover:bg-yellow-300 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {imageUrl ? <RefreshCw size={20} /> : <ImageIcon size={20} />}
            <span>{imageUrl ? "Regenerate Graphic" : "Generate Graphic"}</span>
          </button>

          {imageUrl && (
            <button
              onClick={downloadImage}
              className="px-8 py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-2"
            >
              <Download size={20} />
              <span>Download 1024x500 PNG</span>
            </button>
          )}
        </div>

        <div className="mt-8 p-4 bg-zinc-800/50 rounded-xl text-left border border-zinc-700">
          <h4 className="text-xs font-bold uppercase text-zinc-400 mb-2">Play Store Requirements:</h4>
          <ul className="text-[10px] text-zinc-500 space-y-1 list-disc pl-4">
            <li>JPEG or 24-bit PNG (no alpha)</li>
            <li>Dimensions: 1024 px by 500 px</li>
            <li>This generator creates a high-quality 16:9 image which fits perfectly.</li>
          </ul>
        </div>
      </motion.div>
    </div>
  );
};
