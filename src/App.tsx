/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Camera, Trash2, Flame, Car, AlertCircle, Loader2, Share2, Sparkles, Zap, ThumbsUp, ThumbsDown, KeyRound, Download, MessageCircle, Twitter, Instagram } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Markdown from 'react-markdown';
import html2canvas from 'html2canvas';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getRoast } from './services/geminiService';
import { db, auth } from './firebase';
import { 
  doc, 
  onSnapshot, 
  updateDoc, 
  increment, 
  setDoc, 
  getDoc,
  addDoc,
  collection,
  arrayUnion,
  serverTimestamp 
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged,
  User
} from 'firebase/auth';

import { PrivacyPolicy } from './components/PrivacyPolicy';
import { IconGenerator } from './components/IconGenerator';
import { FeatureGraphicGenerator } from './components/FeatureGraphicGenerator';
import { ScreenshotGenerator } from './components/ScreenshotGenerator';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [isPrivacyPage, setIsPrivacyPage] = useState(window.location.pathname === '/privacy');
  const [isIconPage, setIsIconPage] = useState(window.location.pathname === '/generate-icon');
  const [isGraphicPage, setIsGraphicPage] = useState(window.location.pathname === '/generate-graphic');
  const [isScreenshotPage, setIsScreenshotPage] = useState(window.location.pathname === '/generate-screenshots');
  const [image, setImage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authTimeout, setAuthTimeout] = useState(false);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [hasSelectedKey, setHasSelectedKey] = useState<boolean | null>(null);

  useEffect(() => {
    let interval: any;
    
    const checkKeys = async () => {
      // 1. Check client-side env vars and globalThis.process (platform injection)
      const gProcess = (globalThis as any).process;
      const winProcess = (window as any).process;
      const buildTimeKey = (typeof __BUILD_TIME_GEMINI_API_KEY__ !== 'undefined' ? __BUILD_TIME_GEMINI_API_KEY__ : "");
      
      const clientHasKey = !!(gProcess?.env?.API_KEY) || 
                           !!(gProcess?.env?.GEMINI_API_KEY) ||
                           !!(winProcess?.env?.API_KEY) || 
                           !!(winProcess?.env?.GEMINI_API_KEY) ||
                           !!((import.meta as any).env?.VITE_API_KEY) ||
                           !!((import.meta as any).env?.VITE_GEMINI_API_KEY) ||
                           (!!buildTimeKey && buildTimeKey !== "MY_GEMINI_API_KEY" && buildTimeKey !== "");
      
      if (clientHasKey) {
        setApiKeyMissing(false);
        if (interval) clearInterval(interval);
        return;
      }

      // 2. Check window.aistudio (Key Selection Dialog)
      if (window.aistudio?.hasSelectedApiKey) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasSelectedKey(selected);
        if (selected) {
          setApiKeyMissing(false);
          if (interval) clearInterval(interval);
          return;
        }
      }

      // 3. Check server-side (Secrets)
      try {
        const res = await fetch(`${window.location.origin}/api/health?t=${Date.now()}`);
        const data = await res.json();
        if (data.hasGeminiKey || data.hasApiKey) {
          setApiKeyMissing(false);
          if (interval) clearInterval(interval);
        } else {
          setApiKeyMissing(true);
        }
      } catch (e) {
        console.error("Health check failed:", e);
        setApiKeyMissing(!clientHasKey);
      }
    };

    // Initial check with a small delay
    const timeout = setTimeout(checkKeys, 1000);
    
    // Poll every 5 seconds if key is still missing
    interval = setInterval(checkKeys, 5000);

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
    });
    
    // Fallback if auth state is stuck
    const timer = setTimeout(() => {
      setAuthTimeout(true);
    }, 5000);

    return () => {
      unsubscribe();
      clearTimeout(timer);
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setIsPrivacyPage(window.location.pathname === '/privacy');
      setIsIconPage(window.location.pathname === '/generate-icon');
      setIsGraphicPage(window.location.pathname === '/generate-graphic');
      setIsScreenshotPage(window.location.pathname === '/generate-screenshots');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [roast, setRoast] = useState<string | null>(null);
  const [currentRoastId, setCurrentRoastId] = useState<string | null>(null);
  const [userReaction, setUserReaction] = useState<'like' | 'dislike' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roastCount, setRoastCount] = useState(0);
  const [leaderboard, setLeaderboard] = useState<{ name: string; count: number }[]>([]);
  const [userRoastCount, setUserRoastCount] = useState(0);
  const [lastRoastAt, setLastRoastAt] = useState<any>(null);
  const [anonRoasts, setAnonRoasts] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem('roast_anon_count') || '0');
    } catch (e) {
      return 0;
    }
  });
  const [showLogin, setShowLogin] = useState(false);
  const [preferredName, setPreferredName] = useState<string | null>(null);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [tempName, setTempName] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const roastCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    }
  };

  useEffect(() => {
    // Listen to global stats
    const statsDoc = doc(db, 'stats', 'global');
    const unsubscribe = onSnapshot(statsDoc, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setRoastCount(data.roastCount || 0);
        
        const carStats = data.carStats || {};
        const sortedLeaderboard = Object.entries(carStats)
          .sort(([, a], [, b]) => (b as number) - (a as number))
          .slice(0, 3)
          .map(([name, count]) => ({ name, count: count as number }));
        setLeaderboard(sortedLeaderboard);
      } else {
        // Initialize stats if they don't exist
        setDoc(statsDoc, { roastCount: 0, carStats: {} });
      }
    }, (error) => {
      console.error("Firestore Error (Stats):", error);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      const userDoc = doc(db, 'users', user.uid);
      const unsubscribeUser = onSnapshot(userDoc, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setUserRoastCount(data.roastCount || 0);
          setLastRoastAt(data.lastRoastAt || null);
          
          if (data.preferredName) {
            setPreferredName(data.preferredName);
            setShowNamePrompt(false);
          } else {
            setShowNamePrompt(true);
          }
        }
      });
      return () => unsubscribeUser();
    } else {
      setPreferredName(null);
      setShowNamePrompt(false);
    }
  }, [user]);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#FFD700] flex flex-col items-center justify-center p-8 text-center">
        <Loader2 className="animate-spin text-black mb-4" size={48} />
        <h2 className="font-display text-2xl uppercase mb-2">Loading Savage AI...</h2>
        {authTimeout && (
          <div className="mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <p className="font-sans font-bold mb-4">Auth state is taking too long. Maybe a network issue?</p>
            <button 
              onClick={() => setIsAuthReady(true)}
              className="funky-button bg-black text-[#FFD700]"
            >
              Force Load App
            </button>
          </div>
        )}
      </div>
    );
  }

  if (isPrivacyPage) {
    return <PrivacyPolicy />;
  }

  if (isIconPage) {
    return <IconGenerator />;
  }

  if (isGraphicPage) {
    return <FeatureGraphicGenerator />;
  }

  if (isScreenshotPage) {
    return <ScreenshotGenerator />;
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("Bhai, itni badi photo? (Max 5MB)");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const imageData = reader.result as string;
        setImage(imageData);
        setRoast(null);
        setError(null);
        // Auto-trigger roast
        performRoast(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  const performRoast = async (imageData: string) => {
    // Check limit
    if (!user && anonRoasts >= 5) {
      setShowLogin(true);
      setError("Bhai, 5 free roasts ho gaye! Login karo to get 5 more free roasts.");
      return;
    }



    setLoading(true);
    setError(null);
    setRoast(null);
    setCurrentRoastId(null);
    setUserReaction(null);

    try {
      const result = await getRoast(imageData);
      if (result) {
        const modelMatch = result.match(/\[MODEL:\s*(.*?)\]/i);
        const carModel = modelMatch ? modelMatch[1].trim() : "Unknown Car";
        const displayRoast = result.replace(/\[MODEL:\s*.*?\]/i, '').trim();
        
        setRoast(displayRoast);

        // Store Roast in History
        try {
          const roastRef = await addDoc(collection(db, 'roasts'), {
            userId: user?.uid || null,
            userEmail: user?.email || null,
            carModel,
            roastText: displayRoast,
            likes: 0,
            dislikes: 0,
            createdAt: serverTimestamp()
          });
          setCurrentRoastId(roastRef.id);

          // Update Firestore Stats
          const statsDoc = doc(db, 'stats', 'global');
          // Normalize car model name
          const modelAliases: Record<string, string> = {
            "mahindra thar": "Thar",
            "thar": "Thar",
            "maruti swift": "Swift",
            "swift": "Swift",
            "maruti 800": "Maruti 800",
            "800": "Maruti 800",
            "toyota fortuner": "Fortuner",
            "fortuner": "Fortuner",
            "hyundai creta": "Creta",
            "creta": "Creta"
          };
          const rawModel = carModel.toLowerCase();
          const normalizedModel = modelAliases[rawModel] || 
            carModel.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');

          const statsUpdate: any = {
            roastCount: increment(1),
            carStats: {
              [normalizedModel]: increment(1)
            }
          };
          
          await setDoc(statsDoc, statsUpdate, { merge: true });

          // Update User Stats if logged in
          if (user) {
            const userDoc = doc(db, 'users', user.uid);
            await setDoc(userDoc, {
              email: user.email,
              roastCount: increment(1),
              lastRoastAt: serverTimestamp(),
              roastedCars: arrayUnion(normalizedModel)
            }, { merge: true });
          } else {
            const newCount = anonRoasts + 1;
            setAnonRoasts(newCount);
            localStorage.setItem('roast_anon_count', newCount.toString());
            if (newCount >= 5) {
              setShowLogin(true);
            }
          }
        } catch (dbErr) {
          console.error("DB Update Error (ignoring for roast display):", dbErr);
        }
      } else {
        setRoast("AI ne haath khade kar diye. Try again!");
      }
    } catch (err: any) {
      console.error("Roast Error:", err);
      const errorMsg = err.message || "Unknown error";
      if (errorMsg.includes("API key")) {
        setError("Bhai, API Key ka chakkar hai. Secrets check karo ya 'SELECT API KEY' use karo.");
      } else if (errorMsg.includes("quota")) {
        setError("Bhai, quota khatam! Kal aana ya apni key use karo.");
      } else {
        setError(`Locha ho gaya: ${errorMsg}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReaction = async (type: 'like' | 'dislike') => {
    if (!currentRoastId || userReaction) return;

    try {
      const roastRef = doc(db, 'roasts', currentRoastId);
      await updateDoc(roastRef, {
        [type === 'like' ? 'likes' : 'dislikes']: increment(1)
      });
      setUserReaction(type);
    } catch (err) {
      console.error("Reaction Error:", err);
    }
  };

  const triggerRoast = () => {
    if (image) performRoast(image);
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const loggedInUser = result.user;
      
      // Check if user exists in Firestore, if not create
      const userDoc = doc(db, 'users', loggedInUser.uid);
      const userSnap = await getDoc(userDoc);
      
      if (!userSnap.exists()) {
        await setDoc(userDoc, {
          email: loggedInUser.email,
          roastCount: 5,
          createdAt: serverTimestamp()
        });
      }
      
      setShowLogin(false);
    } catch (err) {
      console.error("Login Error:", err);
      setError("Login fail ho gaya bhai. Try again!");
    }
  };

  const handleSelectKey = async () => {
    if (window.aistudio?.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        // After selection, we assume success and refresh health
        setTimeout(async () => {
          try {
            const res = await fetch(`${window.location.origin}/api/health?t=${Date.now()}`);
            const data = await res.json();
            if (data.hasGeminiKey || data.hasApiKey) {
              setApiKeyMissing(false);
              setHasSelectedKey(true);
              window.location.reload();
            }
          } catch (e) {}
        }, 2000);
      } catch (e) {
        console.error("Failed to open key selector", e);
      }
    } else {
      alert("Bhai, Settings (top right) mein jao aur 'Secrets' tab mein VITE_API_KEY dalo!");
    }
  };

  const handleSaveName = async () => {
    if (!user || !tempName.trim()) return;
    try {
      const userDoc = doc(db, 'users', user.uid);
      await setDoc(userDoc, {
        preferredName: tempName.trim()
      }, { merge: true });
      setShowNamePrompt(false);
    } catch (err) {
      console.error("Failed to save name:", err);
    }
  };

  const downloadRoastCard = async () => {
    if (!roastCardRef.current) return;
    try {
      setLoading(true);
      const canvas = await html2canvas(roastCardRef.current, {
        useCORS: true,
        backgroundColor: '#FFD700',
        scale: 2,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `roast-kar-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to generate roast card", err);
      setError("Failed to generate image. Try again!");
    } finally {
      setLoading(false);
    }
  };

  const shareToPlatform = async (platform: 'whatsapp' | 'twitter' | 'instagram') => {
    if (!roastCardRef.current) return;
    const text = `Check out this savage roast of my ride! Roast yours at: ${window.location.origin}`;
    
    try {
      setLoading(true);
      const canvas = await html2canvas(roastCardRef.current, {
        useCORS: true,
        backgroundColor: '#FFD700',
        scale: 2,
      });
      
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Failed to create blob');
      
      const file = new File([blob], `roast-kar-${platform}.png`, { type: 'image/png' });
      
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Roast Kar!',
          text: text,
        });
      } else {
        // Fallback for desktop or browsers that don't support file sharing
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `roast-kar-${platform}.png`;
        link.href = dataUrl;
        link.click();
        
        if (platform === 'whatsapp') {
          window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
        } else if (platform === 'twitter') {
          window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
        }
        alert(`Image downloaded! You can now attach it to your ${platform} post.`);
      }
    } catch (err: any) {
      console.error(`Failed to share to ${platform}`, err);
      
      const errorMessage = err?.message?.toLowerCase() || '';
      const errorName = err?.name || '';
      
      // If the user cancelled the share, or if a share is already pending, don't trigger the fallback.
      if (
        errorName === 'AbortError' || 
        errorMessage.includes('cancel') ||
        errorMessage.includes('earlier share')
      ) {
        return;
      }

      // Fallback if it fails for other reasons
      if (platform === 'whatsapp') {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
      } else if (platform === 'twitter') {
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
      }
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setImage(null);
    setRoast(null);
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFD700]">
      {/* Compact Top Bar */}
      <div className="bg-black text-[#FFD700] py-2 px-6 flex justify-between items-center border-b-4 border-black">
        <div className="flex items-center gap-3">
          <Car size={24} />
          <div className="flex flex-col">
            <h1 className="font-display text-2xl tracking-tighter leading-none">Roast Kar</h1>
            {preferredName && (
              <span className="text-[10px] uppercase font-bold text-[#FFD700]/70 tracking-widest mt-0.5">
                Sup, {preferredName}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-6 items-center">
          {apiKeyMissing && (
            <button 
              onClick={handleSelectKey}
              className="bg-red-600/20 text-red-500 px-2 py-0.5 rounded-sm text-[8px] font-bold flex items-center gap-1 border border-red-500/30 hover:bg-red-600/40 transition-colors"
            >
              <AlertCircle size={10} />
              {hasSelectedKey === false ? "SELECT KEY" : "KEY CHECKING..."}
            </button>
          )}
          {deferredPrompt && (
            <button 
              onClick={handleInstall}
              className="hidden md:flex items-center gap-2 bg-[#FFD700] text-black px-3 py-1 rounded-sm font-display text-xs hover:bg-white transition-colors border-2 border-black"
            >
              <Zap size={14} className="fill-current" />
              Install App
            </button>
          )}
          <div className="flex flex-col items-end">
            <span className="text-[8px] uppercase font-bold opacity-70">Total Roasts</span>
            <span className="font-display text-lg leading-none">{roastCount.toLocaleString()}</span>
          </div>
          {user && (
            <div className="flex flex-col items-end border-l border-[#FFD700]/30 pl-6">
              <span className="text-[8px] uppercase font-bold opacity-70">Your Roasts</span>
              <span className="font-display text-lg leading-none">{userRoastCount}</span>
            </div>
          )}
          <div className="hidden md:flex flex-col items-end border-l border-[#FFD700]/30 pl-6">
            <span className="text-[8px] uppercase font-bold opacity-70">Most Roasted</span>
            <span className="font-display text-lg leading-none truncate max-w-[100px]">{leaderboard[0]?.name || "N/A"}</span>
          </div>
        </div>
      </div>

      <main className="flex-grow container mx-auto p-2 max-w-6xl flex flex-col lg:flex-row gap-4">
        {/* Left: Main Action Area */}
        <div className="lg:flex-[2.5] flex flex-col gap-3">
          {!image ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="funky-card bg-white flex-grow flex flex-col items-center justify-center py-8 cursor-pointer hover:bg-zinc-50 transition-colors group relative"
              onClick={() => fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleImageUpload}
              />
              <div className="w-16 h-16 bg-[#FFD700] border-4 border-black rounded-full flex items-center justify-center mb-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] group-hover:scale-110 transition-transform">
                <Camera size={32} />
              </div>
              <h2 className="font-display text-2xl uppercase mb-1">Apni Khatara Upload Kar</h2>
              <p className="font-sans font-bold text-[10px] opacity-50 uppercase tracking-widest">Click to select photo</p>
              <div className="absolute top-3 right-3 bg-black text-[#FFD700] px-2 py-0.5 font-display text-[10px] rotate-6">
                EMI BHARO!
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-3 h-full">
              <div ref={roastCardRef} className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-grow bg-[#FFD700] p-2 -m-2 rounded-xl relative">
                {/* Watermark for downloaded image */}
                {roast && (
                  <div className="absolute bottom-2 right-4 opacity-50 font-display text-xs z-0 pointer-events-none">
                    roastkar.com
                  </div>
                )}
                {/* Image Preview */}
                <div className="relative h-full min-h-[250px] z-10">
                    <div className="absolute -top-2 -left-2 z-10 bg-black text-[#FFD700] px-2 py-0.5 font-display text-xs border-2 border-[#FFD700] rotate-[-2deg]">
                      MY CAR
                    </div>
                    <div className="funky-card bg-black p-1.5 relative flex items-center justify-center h-full">
                  <img src={image} alt="Ride" className="max-w-full max-h-full object-contain" />
                  <button 
                    onClick={reset}
                    data-html2canvas-ignore="true"
                    className="absolute top-2 right-2 bg-black text-[#FFD700] p-1.5 border-2 border-[#FFD700] hover:bg-red-600 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                  </div>
                </div>

                {/* Roast Result */}
                <div className="relative h-full min-h-[250px]">
                  <div className="absolute -top-2 -left-2 z-10 bg-[#FF00E4] text-white px-2 py-0.5 font-display text-xs border-2 border-black rotate-[2deg]">
                    ROAST
                  </div>
                  <div className="funky-card bg-white p-4 relative flex flex-col overflow-y-auto h-full">
                    <div className="absolute top-0 right-0 bg-black text-[#FFD700] px-2 py-0.5 font-display text-[10px]">
                      SAVAGE!
                    </div>
                  <AnimatePresence mode="wait">
                    {roast ? (
                      <motion.div 
                        key="roast"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col h-full"
                      >
                        <div className="flex-grow overflow-y-auto pr-2 custom-scrollbar prose prose-zinc max-w-none font-sans text-lg font-bold leading-tight text-black">
                          <Markdown>{roast}</Markdown>
                        </div>
                        
                        {/* Reaction Buttons */}
                        <div data-html2canvas-ignore="true" className="flex items-center gap-4 mt-4 pt-4 border-t-2 border-dashed border-black/10">
                          <button 
                            onClick={() => handleReaction('like')}
                            disabled={!!userReaction}
                            className={cn(
                              "flex items-center gap-2 px-3 py-1.5 border-2 border-black transition-all font-display text-xs uppercase",
                              userReaction === 'like' ? "bg-green-500 text-white" : "bg-white hover:bg-green-50"
                            )}
                          >
                            <ThumbsUp size={16} fill={userReaction === 'like' ? "currentColor" : "none"} />
                            Savage
                          </button>
                          <button 
                            onClick={() => handleReaction('dislike')}
                            disabled={!!userReaction}
                            className={cn(
                              "flex items-center gap-2 px-3 py-1.5 border-2 border-black transition-all font-display text-xs uppercase",
                              userReaction === 'dislike' ? "bg-red-500 text-white" : "bg-white hover:bg-red-50"
                            )}
                          >
                            <ThumbsDown size={16} fill={userReaction === 'dislike' ? "currentColor" : "none"} />
                            Lame
                          </button>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="flex-grow flex items-center justify-center text-black/20 font-display text-xl uppercase text-center">
                        {loading ? "Analyzing your junk..." : "Waiting for the burn..."}
                      </div>
                    )}
                  </AnimatePresence>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pb-2">
                {roast ? (
                  <>
                    <button 
                      onClick={reset}
                      className="funky-button min-w-[200px] py-3 text-black"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Zap size={20} fill="currentColor" />
                        <span className="font-display text-lg">Roast Another</span>
                      </div>
                    </button>
                    <button 
                      onClick={downloadRoastCard}
                      disabled={loading}
                      className={cn("funky-button px-6 py-3 text-black", loading && "opacity-50 cursor-not-allowed")}
                      title="Download Roast Card"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Download size={20} />
                        <span className="font-display text-lg hidden sm:inline">Save</span>
                      </div>
                    </button>
                    <button 
                      onClick={() => shareToPlatform('whatsapp')}
                      disabled={loading}
                      className={cn("funky-button px-6 py-3 text-black", loading && "opacity-50 cursor-not-allowed")}
                      title="Share on WhatsApp"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <MessageCircle size={20} />
                        <span className="font-display text-lg hidden sm:inline">WhatsApp</span>
                      </div>
                    </button>
                    <button 
                      onClick={() => shareToPlatform('instagram')}
                      disabled={loading}
                      className={cn("funky-button px-6 py-3 text-black", loading && "opacity-50 cursor-not-allowed")}
                      title="Share on Instagram"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Instagram size={20} />
                        <span className="font-display text-lg hidden sm:inline">Instagram</span>
                      </div>
                    </button>
                    <button 
                      onClick={() => shareToPlatform('twitter')}
                      disabled={loading}
                      className={cn("funky-button px-6 py-3 text-black", loading && "opacity-50 cursor-not-allowed")}
                      title="Share on X"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Twitter size={20} />
                        <span className="font-display text-lg hidden sm:inline">Post</span>
                      </div>
                    </button>
                  </>
                ) : (
                  <button 
                    disabled={loading}
                    onClick={triggerRoast}
                    className={cn(
                      "funky-button min-w-[240px] py-3",
                      loading ? "bg-zinc-200 cursor-not-allowed" : "bg-black text-[#FFD700]"
                    )}
                  >
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="animate-spin" size={20} />
                        <span className="font-display text-lg">Roasting...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <Flame size={20} fill="currentColor" />
                        <span className="font-display text-lg">ROAST KARO!</span>
                      </div>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Leaderboard Drawer/Sidebar */}
        <div className="lg:flex-1 flex flex-col gap-3">
          <div className="funky-card bg-white p-4 flex flex-col h-full">
            <div className="flex items-center gap-2 mb-3">
              <Zap size={18} className="fill-current" />
              <h3 className="font-display text-lg uppercase">Leaderboard</h3>
            </div>
            <div className="space-y-2 flex-grow">
              {leaderboard.map((car, i) => (
                <div key={car.name} className="flex items-center gap-3 p-2 bg-zinc-50 border-2 border-black/5">
                  <span className="font-display text-xl text-black/20">{i + 1}</span>
                  <div className="flex-grow">
                    <p className="font-bold text-xs leading-none mb-1">{car.name}</p>
                    <div className="w-full bg-zinc-200 h-1">
                      <div 
                        className="bg-black h-full transition-all duration-1000" 
                        style={{ width: `${(car.count / (leaderboard[0]?.count || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="font-mono text-[10px] font-bold bg-[#FFD700] px-1.5 py-0.5 border border-black">
                    {car.count}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t-2 border-dashed border-black/10 text-center">
              <p className="font-mono text-[8px] uppercase font-bold opacity-40 mb-2">
                Savage Level: 100% Guaranteed
              </p>
              <div className="flex justify-center gap-4 text-[8px] font-mono uppercase font-bold opacity-40">
                <a href="/privacy" className="hover:underline">Privacy</a>
                <a href="/terms" className="hover:underline">Terms</a>
                <a href="/generate-icon" className="hover:underline text-yellow-600">Icon</a>
                <a href="/generate-graphic" className="hover:underline text-yellow-600">Graphic</a>
                <a href="/generate-screenshots" className="hover:underline text-yellow-600">Screenshots</a>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Debug Info */}
      <div className="fixed bottom-4 left-4 z-40">
        <button 
          onClick={async () => {
            try {
              const res = await fetch(`${window.location.origin}/api/health?t=${Date.now()}`);
              const serverData = await res.json();
              const clientData = {
                processEnv: {
                  GEMINI_API_KEY: (typeof __BUILD_TIME_GEMINI_API_KEY__ !== 'undefined' && __BUILD_TIME_GEMINI_API_KEY__ !== "MY_GEMINI_API_KEY") ? "EXISTS" : "MISSING",
                },
                globalProcessEnv: (globalThis as any).process?.env ? "EXISTS" : "MISSING",
                windowProcessEnv: (window as any).process?.env ? "EXISTS" : "MISSING",
                hasSelectedApiKey: window.aistudio?.hasSelectedApiKey ? await window.aistudio.hasSelectedApiKey() : "N/A"
              };
              alert(JSON.stringify({ server: serverData, client: clientData }, null, 2));
              console.log("Full Debug Data:", { server: serverData, client: clientData });
            } catch (e) {
              alert("Health check failed: " + e);
            }
          }}
          className="bg-black/20 hover:bg-black/40 text-black text-[8px] p-1 rounded transition-colors"
        >
          DEBUG HEALTH
        </button>
      </div>

      {error && (
        <div className="fixed bottom-4 right-4 z-50">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-red-500 text-white p-4 border-4 border-black font-bold flex flex-col gap-3 shadow-lg"
          >
            <div className="flex items-center gap-3">
              <AlertCircle size={20} />
              {error}
              <button onClick={() => setError(null)} className="ml-2 hover:opacity-70">×</button>
            </div>
          </motion.div>
        </div>
      )}

      {/* API Key Setup Overlay */}
      <AnimatePresence>
        {apiKeyMissing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-md flex items-center justify-center p-6"
          >
            <div className="bg-[#FFD700] border-4 border-black p-8 max-w-lg w-full shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-4 mb-6">
                <AlertCircle size={48} className="text-red-600" />
                <h2 className="font-display text-4xl uppercase leading-none">API Key Missing!</h2>
              </div>
              
              <div className="space-y-4 font-sans font-bold text-black uppercase tracking-tight">
                <p className="text-xl border-b-2 border-black pb-2">Bhai, bina key ke AI roast kaise karega?</p>
                
                <div className="bg-black/5 p-4 border-2 border-dashed border-black">
                  <p className="text-sm mb-2">Aapke screenshot mein dikh raha hai:</p>
                  <code className="block bg-black text-[#FFD700] p-2 text-xs">
                    "hasGeminiKey": false
                  </code>
                </div>

                <p className="text-sm">Isko theek karne ke liye:</p>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  <li>AI Studio ke <span className="bg-black text-white px-1">Settings</span> (top right) mein jao.</li>
                  <li><span className="bg-black text-white px-1">Secrets</span> tab mein <span className="text-red-600">VITE_API_KEY</span> naam se apni key dalo.</li>
                  <li>Ya fir niche button dabao:</li>
                </ol>
              </div>

              <button 
                onClick={handleSelectKey}
                className="w-full mt-8 funky-button bg-black text-[#FFD700] py-4 font-display text-2xl uppercase flex items-center justify-center gap-3"
              >
                <KeyRound size={28} />
                Select API Key Now
              </button>
              
              <p className="mt-4 text-[10px] text-center opacity-50 font-bold uppercase">
                Note: Key dalne ke baad app ko refresh karein.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Login Modal */}
      <AnimatePresence>
        {showLogin && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#FFD700] border-4 border-black p-8 max-w-md w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex justify-between items-start mb-6">
                <h2 className="font-display text-3xl uppercase leading-none">Limit Khatam!</h2>
                <button onClick={() => setShowLogin(false)} className="text-black hover:opacity-50 text-2xl font-bold">×</button>
              </div>
              <p className="font-sans font-bold text-black mb-6 uppercase tracking-tight text-center">
                5 free roasts ho gaye! Ab Google se login kar aur 5 aur free roasts enjoy kar.
              </p>
              <div className="flex flex-col gap-4">
                <button 
                  onClick={handleLogin}
                  className="funky-button bg-black text-[#FFD700] py-4 font-display text-xl uppercase flex items-center justify-center gap-3"
                >
                  <Sparkles size={24} className="fill-current" />
                  Google Se Login Kar
                </button>
              </div>
              <p className="mt-4 text-[10px] uppercase font-bold opacity-50 text-center">
                We promise not to spam (AI is too busy roasting).
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Name Prompt Modal */}
      <AnimatePresence>
        {showNamePrompt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#FFD700] border-4 border-black p-8 max-w-md w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex justify-between items-start mb-6">
                <h2 className="font-display text-3xl uppercase leading-none">What should we call you?</h2>
              </div>
              <p className="font-sans font-bold text-black mb-6 uppercase tracking-tight text-center">
                Enter a name so we can roast you properly.
              </p>
              <div className="flex flex-col gap-4">
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  placeholder="Your Name / Nickname"
                  className="w-full bg-white border-4 border-black p-4 font-display text-xl uppercase placeholder:text-black/30 focus:outline-none focus:ring-4 focus:ring-black/20"
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                />
                <button 
                  onClick={handleSaveName}
                  disabled={!tempName.trim()}
                  className="funky-button bg-black text-[#FFD700] py-4 font-display text-xl uppercase flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save Name
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
