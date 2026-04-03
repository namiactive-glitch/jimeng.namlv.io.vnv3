
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BookOpen, 
  Sparkles, 
  ChevronRight, 
  Loader2, 
  Clock, 
  History, 
  Send, 
  ArrowLeft, 
  Zap, 
  Copy, 
  Check,
  RotateCcw,
  Plus,
  Minus,
  Film,
  Scissors
} from 'lucide-react';
import { generateContinuityEpisode, generateFinalPrompt } from '../services/promptService';
import { Scene, Character, ContinuityResult } from '../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { loadState, saveState } from '../services/persistenceService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CHARACTER_COLORS = [
  'bg-orange-500', 
  'bg-amber-500', 
  'bg-yellow-500', 
  'bg-red-500', 
  'bg-orange-600', 
  'bg-amber-600', 
  'bg-yellow-600', 
  'bg-red-600'
];

const MAIN_CHARACTER_NAMES = [
  'lê tuấn', 'đình thược', 'ngân thơm', 'hà út', 'tuyết mai', 'sato', 'tuấn', 'thược', 'thơm', 'út', 'mai'
];

const detectCharacters = (text: string, existingCharacters: Character[] = []): Character[] => {
  const characters: Character[] = [...existingCharacters];
  const lowerText = text.toLowerCase();
  
  const regex = /(?:@(\d+)\s*\(([^)]+)\)|\[([^\]]+)\])/g;
  let match;
  let idCounter = characters.length + 1;
  
  while ((match = regex.exec(text)) !== null) {
    const id = match[1] || String(idCounter++);
    const name = (match[2] || match[3]).trim();
    
    const remainingText = text.substring(regex.lastIndex);
    const descMatch = remainingText.match(/^\s*-\s*([^.\n,\[]+)/);
    const description = descMatch ? descMatch[1].trim() : undefined;
    
    const existing = characters.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (!existing) {
      addCharacter(name, id, characters, description);
    } else if (description && !existing.description) {
      existing.description = description;
    }
  }

  MAIN_CHARACTER_NAMES.forEach(mainName => {
    if (lowerText.includes(mainName)) {
      if (!characters.find(c => c.name.toLowerCase().includes(mainName))) {
        const startIdx = lowerText.indexOf(mainName);
        const rawName = text.substring(startIdx, startIdx + 20).split(/[.,!?;:\n]/)[0].trim();
        addCharacter(rawName || mainName, String(idCounter++), characters);
      }
    }
  });
  
  return characters;
};

const addCharacter = (name: string, id: string, characters: Character[], description?: string) => {
  const lowerName = name.toLowerCase();
  let gender: 'male' | 'female' = 'male';
  const femaleMarkers = ['thị', 'mai', 'lan', 'hồng', 'tuyết', 'ngọc', 'linh', 'trang', 'thảo', 'phương', 'hạnh', 'hiền', 'anh', 'nhi', 'vy', 'quỳnh', 'ngân', 'thom'];
  const maleMarkers = ['văn', 'tuấn', 'hùng', 'dũng', 'cường', 'minh', 'nam', 'sơn', 'hải', 'long', 'thành', 'trung', 'kiên', 'hoàng', 'huy', 'đức', 'việt', 'thược'];

  const isFemale = femaleMarkers.some(m => lowerName.includes(m));
  const isMale = maleMarkers.some(m => lowerName.includes(m));

  if (isFemale && !isMale) gender = 'female';
  else if (isMale) gender = 'male';
  
  const isMain = MAIN_CHARACTER_NAMES.some(mainName => lowerName.includes(mainName));
  
  characters.push({
    id,
    name,
    gender,
    isMain,
    useCameoOutfit: isMain,
    color: CHARACTER_COLORS[characters.length % CHARACTER_COLORS.length],
    description
  });
};

const SeriesDirectorModule: React.FC = () => {
  const [step, setStep] = useState(() => loadState('series_step', 1));
  const [loading, setLoading] = useState(false);
  
  // Inputs
  const [previousScript, setPreviousScript] = useState(() => loadState('series_previousScript', ''));
  const [nextEpisodeIdea, setNextEpisodeIdea] = useState(() => loadState('series_nextEpisodeIdea', ''));
  const [episodeNumber, setEpisodeNumber] = useState(() => loadState('series_episodeNumber', 10));
  const [duration, setDuration] = useState(() => loadState('series_duration', 3));
  const [intensityLevel, setIntensityLevel] = useState<'storytelling' | 'action-drama' | 'hardcore'>(() => loadState('series_intensityLevel', 'action-drama' as const));
  
  // Results
  const [result, setResult] = useState<ContinuityResult | null>(() => loadState('series_result', null));
  const resultRef = useRef<ContinuityResult | null>(null);
  
  useEffect(() => {
    resultRef.current = result;
    saveState('series_result', result);
  }, [result]);

  useEffect(() => {
    saveState('series_step', step);
  }, [step]);

  useEffect(() => {
    saveState('series_previousScript', previousScript);
  }, [previousScript]);

  useEffect(() => {
    saveState('series_nextEpisodeIdea', nextEpisodeIdea);
  }, [nextEpisodeIdea]);

  useEffect(() => {
    saveState('series_episodeNumber', episodeNumber);
  }, [episodeNumber]);

  useEffect(() => {
    saveState('series_duration', duration);
  }, [duration]);

  useEffect(() => {
    saveState('series_intensityLevel', intensityLevel);
  }, [intensityLevel]);

  const [copied, setCopied] = useState<string | null>(null);

  const handleGenerateContinuity = async () => {
    if (!previousScript) return;
    setLoading(true);
    try {
      const res = await generateContinuityEpisode(
        previousScript, 
        episodeNumber, 
        duration,
        intensityLevel,
        nextEpisodeIdea || undefined
      );
      
      // Auto detect characters for scenes
      const scenesWithChars = res.scenes.map(s => ({
        ...s,
        characters: detectCharacters(s.description)
      }));
      
      setResult({ ...res, scenes: scenesWithChars });
      setStep(2);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePrompt = async (sceneId: string) => {
    const currentResult = resultRef.current;
    if (!currentResult) return;
    const scene = currentResult.scenes.find(s => s.id === sceneId);
    if (!scene) return;

    const updateSceneLoading = (isLoading: boolean) => {
      setResult(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          scenes: prev.scenes.map(s => s.id === sceneId ? { ...s, loading: isLoading, progress: isLoading ? 0 : 100 } : s)
        };
      });
    };

    updateSceneLoading(true);

    const progressInterval = setInterval(() => {
      setResult(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          scenes: prev.scenes.map(s => {
            if (s.id === sceneId && s.loading) {
              const currentProgress = s.progress || 0;
              const increment = currentProgress < 30 ? 5 : currentProgress < 70 ? 2 : currentProgress < 95 ? 1 : 0.2;
              const nextProgress = Math.min(99, currentProgress + increment);
              return { ...s, progress: nextProgress };
            }
            return s;
          })
        };
      });
    }, 200);

    try {
      const latestResult = resultRef.current;
      if (!latestResult) return;
      
      const sceneIndex = latestResult.scenes.findIndex(s => s.id === sceneId);
      let previousSceneDesc = undefined;
      let previousTechnicalPrompt = undefined;
      
      if (sceneIndex > 0) {
        const prevScene = latestResult.scenes[sceneIndex - 1];
        previousSceneDesc = prevScene.description;
        previousTechnicalPrompt = prevScene.finalPrompt?.prompt;
      }

      const context = `TẬP ${episodeNumber}: ${latestResult.title}\n${latestResult.summary}\n\nBỐI CẢNH TRƯỚC ĐÓ:\n${previousScript.slice(-1000)}`;

      const res = await generateFinalPrompt(
        scene.description, 
        context, 
        scene.characters || [], 
        intensityLevel,
        previousSceneDesc,
        previousTechnicalPrompt
      );
      
      clearInterval(progressInterval);

      setResult(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          scenes: prev.scenes.map(s => s.id === sceneId ? { ...s, finalPrompt: res, loading: false, progress: 100 } : s)
        };
      });
    } catch (error) {
      console.error(error);
      clearInterval(progressInterval);
      updateSceneLoading(false);
    }
  };

  const handleGenerateAll = async () => {
    if (!result) return;
    setLoading(true);
    try {
      for (const scene of result.scenes) {
        if (scene.finalPrompt) continue;
        await handleGeneratePrompt(scene.id);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const toggleCharacterCameoOutfit = (sceneId: string, characterId: string) => {
    if (!result) return;
    setResult({
      ...result,
      scenes: result.scenes.map(s => s.id === sceneId ? { 
        ...s, 
        characters: s.characters?.map(c => c.id === characterId ? { ...c, useCameoOutfit: !c.useCameoOutfit } : c)
      } : s)
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-3xl mx-auto space-y-8"
          >
            <div className="luxury-card relative overflow-hidden">
              <div className="flex items-center gap-4 mb-10">
                <div className="p-4 bg-luxury-gold/10 rounded-2xl border border-luxury-gold/20">
                  <BookOpen className="w-6 h-6 text-luxury-gold" />
                </div>
                <div>
                  <h2 className="text-2xl font-serif text-white font-bold tracking-tight">Series Director</h2>
                  <p className="text-luxury-gold/40 text-[10px] font-black uppercase tracking-[0.3em]">Duy trì Kịch bản & Phân cảnh Chi tiết</p>
                </div>
              </div>

              <div className="space-y-8">
                <div>
                  <label className="luxury-label">Dán kịch bản các tập trước</label>
                  <textarea 
                    value={previousScript}
                    onChange={(e) => setPreviousScript(e.target.value)}
                    placeholder="Dán nội dung từ tập 1 đến tập hiện tại vào đây để AI hiểu bối cảnh..."
                    rows={8}
                    className="input-field resize-none custom-scrollbar"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="luxury-label">Tập tiếp theo (Số)</label>
                    <div className="flex items-center bg-luxury-purple border border-white/10 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-luxury-gold/40 focus-within:border-luxury-gold transition-all h-[52px] px-4">
                      <input 
                        type="number"
                        value={episodeNumber}
                        onChange={(e) => setEpisodeNumber(parseInt(e.target.value) || 0)}
                        className="flex-1 bg-transparent border-none text-left focus:ring-0 p-0 text-white font-bold text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="luxury-label">Thời lượng (Phút)</label>
                    <div className="flex items-center bg-luxury-purple border border-white/10 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-luxury-gold/40 focus-within:border-luxury-gold transition-all h-[52px] px-4">
                      <input 
                        type="number"
                        value={duration}
                        onChange={(e) => setDuration(parseInt(e.target.value) || 0)}
                        className="flex-1 bg-transparent border-none text-left focus:ring-0 p-0 text-white font-bold text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="luxury-label">Ý tưởng tập mới (Không bắt buộc)</label>
                  <textarea 
                    value={nextEpisodeIdea}
                    onChange={(e) => setNextEpisodeIdea(e.target.value)}
                    placeholder="Nếu để trống, AI sẽ tự động viết tiếp diễn biến kịch tính nhất..."
                    rows={3}
                    className="input-field resize-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {(['storytelling', 'action-drama', 'hardcore'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setIntensityLevel(level)}
                      className={cn(
                        "p-4 rounded-xl border transition-all text-left",
                        intensityLevel === level 
                          ? "bg-luxury-gold/10 border-luxury-gold" 
                          : "bg-black/20 border-white/5 hover:border-white/20"
                      )}
                    >
                      <p className={cn(
                        "text-[9px] font-bold uppercase tracking-widest",
                        intensityLevel === level ? "text-luxury-gold" : "text-white/40"
                      )}>
                        {level === 'storytelling' ? 'Bình thường' : level === 'action-drama' ? 'Kịch tính' : 'Hardcore'}
                      </p>
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleGenerateContinuity}
                  disabled={loading || !previousScript}
                  className="btn-primary w-full py-4"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                  {nextEpisodeIdea ? 'TRIỂN KHAI Ý TƯỞNG & CHIA CẢNH' : 'AI TỰ VIẾT TIẾP & CHIA CẢNH'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {step === 2 && result && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="luxury-card">
              <div className="flex justify-between items-start mb-10">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-luxury-gold/10 rounded-2xl border border-luxury-gold/20">
                    <Film className="w-6 h-6 text-luxury-gold" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-serif text-white font-bold tracking-tight">Tập {episodeNumber}: {result.title}</h2>
                    <p className="text-luxury-gold/40 text-[10px] font-black uppercase tracking-[0.3em]">Kịch bản đã được triển khai</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setStep(1)} className="p-3 hover:bg-white/10 rounded-2xl transition-colors border border-white/10">
                    <ArrowLeft className="w-5 h-5 text-luxury-gold" />
                  </button>
                  <button onClick={handleGenerateAll} disabled={loading} className="btn-secondary px-6">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                    TẠO TẤT CẢ PROMPT
                  </button>
                </div>
              </div>

              <div className="p-6 bg-black/20 rounded-2xl border border-white/5 mb-10">
                <p className="text-sm text-white/80 leading-relaxed font-medium italic">"{result.summary}"</p>
              </div>

              <div className="space-y-8">
                {result.scenes.map((scene, idx) => (
                  <div key={scene.id} className="bg-luxury-purple-light/20 border border-white/10 rounded-3xl p-8 hover:border-luxury-gold/40 transition-all">
                    <div className="flex justify-between items-center mb-6">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 bg-luxury-gold text-black rounded-full flex items-center justify-center text-[10px] font-black">
                          {idx + 1}
                        </span>
                        <h3 className="text-lg font-serif font-bold text-white">Cảnh {idx + 1}</h3>
                      </div>
                      <div className="flex gap-2">
                        {scene.characters?.map(char => (
                          <button
                            key={char.id}
                            onClick={() => toggleCharacterCameoOutfit(scene.id, char.id)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all border",
                              char.useCameoOutfit 
                                ? "bg-luxury-gold text-black border-luxury-gold" 
                                : "bg-white/5 text-white/40 border-white/10"
                            )}
                          >
                            {char.name} {char.useCameoOutfit ? '• CAMEO' : ''}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-sm text-white/70 mb-8 leading-relaxed">{scene.description}</p>

                    {scene.finalPrompt ? (
                      <div className="space-y-4 animate-fadeIn">
                        <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-2xl relative group">
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-[0.2em]">Prompt Video (Tiếng Anh)</span>
                            <button 
                              onClick={() => copyToClipboard(scene.finalPrompt!.prompt, `en-${scene.id}`)}
                              className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                            >
                              {copied === `en-${scene.id}` ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-emerald-600/60" />}
                            </button>
                          </div>
                          <p className="text-xs text-emerald-900 font-mono font-bold leading-relaxed">{scene.finalPrompt.prompt}</p>
                        </div>
                        <div className="bg-white border border-white/10 p-6 rounded-2xl relative group shadow-sm">
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-[9px] font-black text-white/40 uppercase tracking-[0.2em]">Bản dịch Tiếng Việt</span>
                            <button 
                              onClick={() => copyToClipboard(scene.finalPrompt!.translation, `vi-${scene.id}`)}
                              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                            >
                              {copied === `vi-${scene.id}` ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-white/20" />}
                            </button>
                          </div>
                          <p className="text-xs text-white/60 leading-relaxed">{scene.finalPrompt.translation}</p>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleGeneratePrompt(scene.id)}
                        disabled={scene.loading}
                        className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl flex items-center justify-center gap-3 transition-all group"
                      >
                        {scene.loading ? (
                          <div className="flex flex-col items-center gap-2">
                            <Loader2 className="w-5 h-5 animate-spin text-luxury-gold" />
                            <span className="text-[10px] font-black text-luxury-gold uppercase tracking-widest">{Math.round(scene.progress || 0)}%</span>
                          </div>
                        ) : (
                          <>
                            <Zap className="w-4 h-4 text-luxury-gold group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-black text-white/60 group-hover:text-luxury-gold uppercase tracking-widest">Tạo Prompt Phân Cảnh</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SeriesDirectorModule;
