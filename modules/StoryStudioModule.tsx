import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, 
  Loader2, 
  ArrowLeft, 
  ArrowRight,
  Copy, 
  Check,
  RotateCcw,
  Plus,
  Cpu,
  Edit3,
  Save,
  Trash2,
  MapPin,
  Clock,
  User,
  Library,
  RefreshCw,
  Download
} from 'lucide-react';
import { suggestStoryIdea, developStoryScript, generateStoryPrompt, translatePrompt } from '../services/promptService';
import { Scene, Character, StoryTheme, StoryScript, CinematicPrompt } from '../types';
import { THEME_IDEAS } from '../constants';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { loadState, saveState } from '../services/persistenceService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const THEMES: { id: StoryTheme; label: string; color: string }[] = [
  { id: 'ceo-reveal', label: 'Chủ tịch giả nghèo', color: 'bg-blue-600' },
  { id: 'inspirational', label: 'Truyền cảm hứng', color: 'bg-purple-600' },
  { id: 'emotional-family', label: 'Tình cảm gia đình', color: 'bg-rose-600' },
  { id: 'comedy', label: 'Hài hước/Troll', color: 'bg-amber-600' },
  { id: 'culinary', label: 'Nấu ăn/ASMR', color: 'bg-emerald-600' },
  { id: 'horror', label: 'Kinh dị/Bí ẩn', color: 'bg-slate-800' },
  { id: 'historical', label: 'Xuyên không/Cổ trang', color: 'bg-orange-800' },
  { id: 'funny-couple', label: 'Hài hước Vợ Chồng', color: 'bg-pink-600' },
  { id: 'fried-chicken-shop', label: 'Chủ quán Gà Rán', color: 'bg-yellow-600' },
];

const MAIN_CHARACTER_NAMES = [
  'đình thược', 'ngân thơm', 'hà út', 'tuyết mai', 'sato', 'tuấn', 'thược', 'thơm', 'út', 'mai', 'lê tuấn', 'ngọc'
];

const CHARACTER_COLORS = [
  'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 'bg-red-500', 'bg-orange-600', 'bg-amber-600', 'bg-yellow-600', 'bg-red-600'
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
    
    const existing = characters.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (!existing) {
      const lowerName = name.toLowerCase();
      let gender: 'male' | 'female' = 'male';
      const femaleMarkers = ['thị', 'mai', 'lan', 'hồng', 'tuyết', 'ngọc', 'linh', 'trang', 'thảo', 'phương', 'hạnh', 'hiền', 'anh', 'nhi', 'vy', 'quỳnh', 'ngân', 'thom'];
      const maleMarkers = ['văn', 'tuấn', 'hùng', 'dũng', 'cường', 'minh', 'nam', 'sơn', 'hải', 'long', 'thành', 'trung', 'kiên', 'hoàng', 'huy', 'đức', 'việt', 'thược'];
      if (femaleMarkers.some(m => lowerName.includes(m)) && !maleMarkers.some(m => lowerName.includes(m))) gender = 'female';
      const isMain = MAIN_CHARACTER_NAMES.some(mainName => lowerName.includes(mainName.toLowerCase()));
      
      const color = CHARACTER_COLORS[characters.length % CHARACTER_COLORS.length];
      characters.push({ id, name, gender, isMain, useCameoOutfit: true, color });
    }
  }

  MAIN_CHARACTER_NAMES.forEach(mainName => {
    const lowerMainName = mainName.toLowerCase();
    if (lowerText.includes(lowerMainName)) {
      if (!characters.find(c => c.name.toLowerCase().includes(lowerMainName))) {
        const color = CHARACTER_COLORS[characters.length % CHARACTER_COLORS.length];
        characters.push({ 
          id: String(idCounter++), 
          name: mainName.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '), 
          gender: (lowerMainName.includes('thược') || lowerMainName.includes('tuấn') || lowerMainName.includes('sato')) ? 'male' : 'female', 
          isMain: true, 
          useCameoOutfit: true,
          color
        });
      }
    }
  });
  
  return characters;
};

const StoryStudioModule: React.FC = () => {
  console.log('StoryStudioModule rendered');
  const [step, setStep] = useState(() => loadState('story_step', 1));
  const [loading, setLoading] = useState(false);
  const [globalProgress, setGlobalProgress] = useState(0);
  const [selectedTheme, setSelectedTheme] = useState<StoryTheme>(() => loadState('story_selectedTheme', 'ceo-reveal' as const));
  const [storyIdea, setStoryIdea] = useState(() => loadState('story_storyIdea', ''));
  const [noDialogue, setNoDialogue] = useState(() => loadState('story_noDialogue', false));
  const [numEpisodes, setNumEpisodes] = useState(() => loadState('story_numEpisodes', 1));
  const [durationPerEpisode, setDurationPerEpisode] = useState(() => loadState('story_durationPerEpisode', 12));
  const [script, setScript] = useState<StoryScript | null>(() => loadState('story_script', null));
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncComplete, setSyncComplete] = useState<string | null>(null);
  const locationRef = React.useRef<HTMLTextAreaElement>(null);
  const timeRef = React.useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (locationRef.current) {
      locationRef.current.style.height = 'auto';
      locationRef.current.style.height = locationRef.current.scrollHeight + 'px';
    }
    if (timeRef.current) {
      timeRef.current.style.height = 'auto';
      timeRef.current.style.height = timeRef.current.scrollHeight + 'px';
    }
  }, [script?.globalLocation, script?.globalTime, step]);

  useEffect(() => {
    saveState('story_selectedTheme', selectedTheme);
  }, [selectedTheme]);

  useEffect(() => {
    saveState('story_storyIdea', storyIdea);
  }, [storyIdea]);

  useEffect(() => {
    saveState('story_noDialogue', noDialogue);
  }, [noDialogue]);

  useEffect(() => {
    saveState('story_numEpisodes', numEpisodes);
  }, [numEpisodes]);

  useEffect(() => {
    saveState('story_durationPerEpisode', durationPerEpisode);
  }, [durationPerEpisode]);

  useEffect(() => {
    saveState('story_script', script);
  }, [script]);

  const simulateProgress = (callback: (p: number) => void) => {
    let p = 0;
    const interval = setInterval(() => {
      p += Math.random() * 15;
      if (p >= 95) {
        clearInterval(interval);
        callback(95);
      } else {
        callback(p);
      }
    }, 200);
    return interval;
  };

  const handleSuggestIdea = async () => {
    setLoading(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    try {
      const idea = await suggestStoryIdea(selectedTheme);
      setStoryIdea(idea);
      setGlobalProgress(100);
    } catch (error) {
      console.error(error);
    } finally {
      clearInterval(interval);
      setTimeout(() => {
        setLoading(false);
        setGlobalProgress(0);
      }, 500);
    }
  };

  const handleDevelopScript = async () => {
    if (!storyIdea) return;
    setLoading(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    try {
      const res = await developStoryScript(selectedTheme, storyIdea, numEpisodes, durationPerEpisode, noDialogue);
      
      const episodesWithChars = res.episodes.map(ep => ({
        ...ep,
        scenes: ep.scenes.map((s, idx) => ({
          ...s,
          id: `story-scene-${Date.now()}-${ep.id}-${idx}`,
          characters: detectCharacters(s.description),
          loading: false,
          progress: 0
        }))
      }));

      setScript({ ...res, episodes: episodesWithChars });
      setGlobalProgress(100);
      setStep(2);
    } catch (error) {
      console.error(error);
    } finally {
      clearInterval(interval);
      setTimeout(() => {
        setLoading(false);
        setGlobalProgress(0);
      }, 500);
    }
  };

  const handleGeneratePrompt = async (episodeId: number, sceneId: string) => {
    if (!script) return;
    const episode = script.episodes.find(e => e.id === episodeId);
    if (!episode) return;
    const scene = episode.scenes.find(s => s.id === sceneId);
    if (!scene) return;

    const updateScene = (updates: Partial<Scene>) => {
      setScript(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          episodes: prev.episodes.map(e => e.id === episodeId ? {
            ...e,
            scenes: e.scenes.map(s => s.id === sceneId ? { ...s, ...updates } : s)
          } : e)
        };
      });
    };

    updateScene({ loading: true, progress: 0 });

    try {
      const sceneIndex = episode.scenes.findIndex(s => s.id === sceneId);
      const isLastScene = episodeId === script.episodes.length && sceneIndex === episode.scenes.length - 1;
      
      let previousSceneDesc = undefined;
      let previousTechnicalPrompt = undefined;
      
      if (sceneIndex > 0) {
        const prevScene = episode.scenes[sceneIndex - 1];
        previousSceneDesc = prevScene.description;
        previousTechnicalPrompt = prevScene.finalPrompt?.prompt;
      }

      const context = `${script.title}\n${script.summary}\n\nTẬP ${episodeId}: ${episode.title}\n${episode.summary}`;

      const progressInterval = setInterval(() => {
        setScript(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            episodes: prev.episodes.map(e => e.id === episodeId ? {
              ...e,
              scenes: e.scenes.map(s => s.id === sceneId ? { ...s, progress: Math.min(95, (s.progress || 0) + 5) } : s)
            } : e)
          };
        });
      }, 200);

      const res = await generateStoryPrompt(
        scene.description,
        context,
        scene.characters || [],
        selectedTheme,
        previousSceneDesc,
        previousTechnicalPrompt,
        isLastScene,
        script.globalLocation,
        script.globalTime,
        script.noDialogue || noDialogue
      );

      clearInterval(progressInterval);
      updateScene({ finalPrompt: res, loading: false, progress: 100 });
    } catch (error) {
      console.error(error);
      updateScene({ loading: false });
    }
  };

  const handleBack = () => {
    setScript(null);
    setStoryIdea('');
    setNoDialogue(false);
    setStep(1);
    // Clear persistence explicitly if needed, but the useEffects will save the null/empty values
  };

  const handleGenerateAll = async (force: boolean = false) => {
    if (!script) return;
    setLoading(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    try {
      for (const episode of script.episodes) {
        for (const scene of episode.scenes) {
          if (!force && scene.finalPrompt) continue;
          await handleGeneratePrompt(episode.id, scene.id);
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
      setGlobalProgress(100);
    } finally {
      clearInterval(interval);
      setTimeout(() => {
        setLoading(false);
        setGlobalProgress(0);
      }, 500);
    }
  };

  const handleDownloadAllPrompts = () => {
    if (!script) return;
    
    let content = `KỊCH BẢN: ${script.title}\n`;
    content += `TÓM TẮT: ${script.summary}\n`;
    content += `==========================================\n\n`;

    script.episodes.forEach(episode => {
      content += `TẬP ${episode.id}: ${episode.title}\n`;
      content += `TÓM TẮT TẬP: ${episode.summary}\n`;
      content += `------------------------------------------\n\n`;

      episode.scenes.forEach((scene, idx) => {
        content += `CẢNH ${idx + 1}:\n`;
        content += `Mô tả: ${scene.description}\n\n`;
        
        if (scene.finalPrompt) {
          content += `PROMPT TIẾNG ANH (TECHNICAL):\n${scene.finalPrompt.prompt}\n\n`;
          content += `DỊCH NGHĨA:\n${scene.finalPrompt.translation}\n\n`;
          content += `PROMPT TIẾNG TRUNG:\n${scene.finalPrompt.chinesePrompt}\n\n`;
        } else {
          content += `(Chưa tạo Prompt cho cảnh này)\n\n`;
        }
        content += `------------------------------------------\n`;
      });
      content += `\n`;
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${script.title.replace(/\s+/g, '_')}_Prompts.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 10000);
  };

  const toggleCharacterCameo = (episodeId: number, sceneId: string, charId: string) => {
    setScript(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        episodes: prev.episodes.map(e => e.id === episodeId ? {
          ...e,
          scenes: e.scenes.map(s => s.id === sceneId ? {
            ...s,
            characters: s.characters?.map(c => c.id === charId ? { ...c, useCameoOutfit: !c.useCameoOutfit } : c)
          } : s)
        } : e)
      };
    });
  };

  const updateSceneDescription = (episodeId: number, sceneId: string, newDesc: string) => {
    setScript(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        episodes: prev.episodes.map(e => e.id === episodeId ? {
          ...e,
          scenes: e.scenes.map(s => s.id === sceneId ? { ...s, description: newDesc } : s)
        } : e)
      };
    });
  };

  const handleSyncPrompt = async (episodeId: number, sceneId: string, vietnamesePrompt: string) => {
    setSyncingId(sceneId);
    try {
      const synced = await translatePrompt(vietnamesePrompt);
      
      // Check if this is the first scene of the first episode
      const isFirstScene = script?.episodes[0]?.id === episodeId && script?.episodes[0]?.scenes[0]?.id === sceneId;
      
      if (isFirstScene && script) {
        // Extract metadata from the first prompt
        const locationMatch = vietnamesePrompt.match(/Vị trí:\s*([^.]+)/i);
        const timeMatch = vietnamesePrompt.match(/Thời gian:\s*([^.]+)/i);
        const styleMatch = vietnamesePrompt.match(/Phong cách:\s*([^.]+)/i);
        const costumeMatch = vietnamesePrompt.match(/Trang phục\s*:\s*([^.]+)/i);

        const location = locationMatch ? locationMatch[1].trim() : null;
        const time = timeMatch ? timeMatch[1].trim() : null;
        const style = styleMatch ? styleMatch[1].trim() : null;
        const costume = costumeMatch ? costumeMatch[1].trim() : null;

        // Extract English metadata from the synced result of the first prompt
        const enLocationMatch = synced.prompt.match(/Location:\s*([^.]+)/i);
        const enTimeMatch = synced.prompt.match(/Time:\s*([^.]+)/i);
        const enStyleMatch = synced.prompt.match(/Style:\s*([^.]+)/i);
        const enCostumeMatch = synced.prompt.match(/Costume:\s*([^.]+)/i);

        const enLocation = enLocationMatch ? enLocationMatch[1].trim() : null;
        const enTime = enTimeMatch ? enTimeMatch[1].trim() : null;
        const enStyle = enStyleMatch ? enStyleMatch[1].trim() : null;
        const enCostume = enCostumeMatch ? enCostumeMatch[1].trim() : null;

        setScript(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            episodes: prev.episodes.map(ep => ({
              ...ep,
              scenes: ep.scenes.map(s => {
                if (!s.finalPrompt) return s;
                
                // If it's the current scene, use the full synced result
                if (s.id === sceneId) return { ...s, finalPrompt: synced };

                // For other scenes, sync the metadata in translation
                let newTranslation = s.finalPrompt.translation;
                if (location) newTranslation = newTranslation.replace(/Vị trí:\s*([^.]+)/i, `Vị trí: ${location}`);
                if (time) newTranslation = newTranslation.replace(/Thời gian:\s*([^.]+)/i, `Thời gian: ${time}`);
                if (style) newTranslation = newTranslation.replace(/Phong cách:\s*([^.]+)/i, `Phong cách: ${style}`);
                if (costume) newTranslation = newTranslation.replace(/Trang phục\s*:\s*([^.]+)/i, `Trang phục : ${costume}`);

                // Also sync the English prompt
                let newEnglish = s.finalPrompt.prompt;
                if (enLocation) newEnglish = newEnglish.replace(/Location:\s*([^.]+)/i, `Location: ${enLocation}`);
                if (enTime) newEnglish = newEnglish.replace(/Time:\s*([^.]+)/i, `Time: ${enTime}`);
                if (enStyle) newEnglish = newEnglish.replace(/Style:\s*([^.]+)/i, `Style: ${enStyle}`);
                if (enCostume) newEnglish = newEnglish.replace(/Costume:\s*([^.]+)/i, `Costume: ${enCostume}`);
                
                return {
                  ...s,
                  finalPrompt: {
                    ...s.finalPrompt,
                    translation: newTranslation,
                    prompt: newEnglish
                  }
                };
              })
            }))
          };
        });

        // Trigger sync for all other scenes to update English/Chinese prompts
        // To avoid overwhelming the API, we might want to only do this for the ones that changed.
        // But for now, let's just update the VI text as requested.
      } else {
        setScript(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            episodes: prev.episodes.map(e => e.id === episodeId ? {
              ...e,
              scenes: e.scenes.map(s => s.id === sceneId ? {
                ...s,
                finalPrompt: synced
              } : s)
            } : e)
          };
        });
      }
      
      setSyncComplete(sceneId);
      setTimeout(() => setSyncComplete(null), 3000);
    } catch (error) {
      console.error(error);
    } finally {
      setSyncingId(null);
    }
  };

  const addSceneBetween = (episodeId: number, index: number) => {
    setScript(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        episodes: prev.episodes.map(e => {
          if (e.id !== episodeId) return e;
          const newScenes = [...e.scenes];
          const newScene: Scene = {
            id: `story-scene-${Date.now()}-added-${index}`,
            description: 'Mô tả cảnh mới tại đây...',
            characters: [],
            loading: false,
            progress: 0
          };
          newScenes.splice(index + 1, 0, newScene);
          return { ...e, scenes: newScenes };
        })
      };
    });
  };

  const deleteScene = (episodeId: number, sceneId: string) => {
    setScript(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        episodes: prev.episodes.map(e => {
          if (e.id !== episodeId) return e;
          return {
            ...e,
            scenes: e.scenes.filter(s => s.id !== sceneId)
          };
        })
      };
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Global Progress Bar */}
      <AnimatePresence>
        {loading && globalProgress > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-0 left-0 right-0 z-[100] bg-white/80 backdrop-blur-md border-b border-orange-100 p-4 shadow-sm"
          >
            <div className="max-w-6xl mx-auto flex items-center gap-6">
              <div className="flex items-center gap-3 shrink-0">
                <Loader2 className="w-5 h-5 animate-spin text-orange-600" />
                <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Đang xử lý AI...</span>
              </div>
              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <motion.div 
                  className="h-full bg-orange-600"
                  initial={{ width: 0 }}
                  animate={{ width: `${globalProgress}%` }}
                />
              </div>
              <span className="text-[10px] font-black text-orange-600 w-10 text-right">{Math.round(globalProgress)}%</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-4xl mx-auto space-y-8 animate-fadeIn"
          >
            {/* Theme Selection */}
            <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-blue-50 rounded-xl">
                  <Library className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Chọn chủ đề phim</h2>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Lựa chọn phong cách kể chuyện</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => {
                      setSelectedTheme(theme.id);
                      setStoryIdea('');
                    }}
                    className={cn(
                      "relative p-3 rounded-2xl border-2 transition-all text-left overflow-hidden group h-full flex flex-col justify-between",
                      selectedTheme === theme.id 
                        ? cn("border-blue-600 ring-4 ring-blue-50 bg-white shadow-md") 
                        : "border-slate-100 bg-slate-50 hover:border-slate-200 hover:bg-white"
                    )}
                  >
                    <div className={cn(
                      "w-8 h-1 rounded-full mb-3",
                      theme.color
                    )} />
                    <span className={cn(
                      "text-xs font-bold block leading-tight mb-1",
                      selectedTheme === theme.id ? "text-blue-600" : "text-slate-600"
                    )}>
                      {theme.label}
                    </span>
                    {selectedTheme === theme.id && (
                      <div className="absolute top-2 right-2">
                        <div className="bg-blue-600 rounded-full p-0.5">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* Idea Suggestions */}
            <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm animate-slideUp">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-50 rounded-xl">
                    <Zap className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Gợi ý ý tưởng</h2>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">20 mẫu kịch bản có sẵn</p>
                  </div>
                </div>
                <button
                  onClick={handleSuggestIdea}
                  disabled={loading}
                  className="text-[10px] font-black text-blue-600 hover:text-blue-700 flex items-center gap-2 bg-blue-50 px-4 py-2 rounded-full transition-all uppercase tracking-widest"
                >
                  <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                  Gợi ý AI ngẫu nhiên
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[320px] overflow-y-auto pr-2 custom-scrollbar">
                {THEME_IDEAS[selectedTheme].map((idea, idx) => (
                  <button
                    key={idx}
                    onClick={() => setStoryIdea(idea)}
                    className={cn(
                      "p-3 rounded-xl border text-left text-xs transition-all flex gap-3 items-start group",
                      storyIdea === idea
                        ? "border-amber-500 bg-amber-50 text-amber-900 font-bold shadow-sm"
                        : "border-slate-100 bg-white text-slate-600 hover:border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <span className={cn(
                      "shrink-0 w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black font-mono",
                      storyIdea === idea ? "bg-amber-200 text-amber-700" : "bg-slate-100 text-slate-400 group-hover:bg-slate-200"
                    )}>
                      {(idx + 1).toString().padStart(2, '0')}
                    </span>
                    <span className="leading-relaxed">{idea}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Custom Idea Input */}
            <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-emerald-50 rounded-xl">
                  <Edit3 className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Nhập ý tưởng của bạn</h2>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Tùy chỉnh nội dung kịch bản</p>
                </div>
              </div>
              <div className="relative">
                <textarea
                  value={storyIdea}
                  onChange={(e) => setStoryIdea(e.target.value)}
                  placeholder="Mô tả ý tưởng kịch bản của bạn tại đây... (Ví dụ: Một người cha nghèo âm thầm tiết kiệm tiền mua đôi giày mới cho con gái đi học)"
                  className="w-full h-32 p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:ring-4 focus:ring-blue-50 ring-inset outline-none transition-all text-sm text-slate-700 font-medium resize-none"
                />
                {storyIdea && (
                  <button 
                    onClick={() => setStoryIdea('')}
                    className="absolute top-4 right-4 p-2 bg-white text-slate-400 hover:text-red-500 rounded-xl shadow-sm border border-slate-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </section>

            {/* No Dialogue Option */}
            {selectedTheme === 'funny-couple' && (
              <section className="animate-slideUp">
                <div 
                  onClick={() => setNoDialogue(!noDialogue)}
                  className={cn(
                    "p-5 rounded-3xl border-2 cursor-pointer transition-all flex items-center justify-between shadow-sm",
                    noDialogue 
                      ? "border-pink-500 bg-pink-50 ring-4 ring-pink-50" 
                      : "border-slate-100 bg-white hover:border-slate-200"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "p-3 rounded-2xl",
                      noDialogue ? "bg-pink-100 text-pink-600" : "bg-slate-100 text-slate-400"
                    )}>
                      <User className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className={cn(
                        "font-bold text-base",
                        noDialogue ? "text-pink-900" : "text-slate-800"
                      )}>Kịch bản không lời thoại</h3>
                      <p className="text-xs text-slate-500">Sử dụng ngôn ngữ hình thể, hành động và biểu cảm chi tiết (Dành cho Hài Vợ Chồng)</p>
                    </div>
                  </div>
                  <div className={cn(
                    "w-14 h-7 rounded-full relative transition-all",
                    noDialogue ? "bg-pink-500" : "bg-slate-200"
                  )}>
                    <div className={cn(
                      "absolute top-1 w-5 h-5 bg-white rounded-full shadow-md transition-all",
                      noDialogue ? "left-8" : "left-1"
                    )} />
                  </div>
                </div>
              </section>
            )}

            {/* Configuration */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-purple-50 rounded-xl">
                    <Library className="w-5 h-5 text-purple-600" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Số tập phim</h2>
                </div>
                <div className="flex items-center gap-3">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      onClick={() => setNumEpisodes(n)}
                      className={cn(
                        "flex-1 h-12 rounded-xl border-2 font-bold transition-all text-sm",
                        numEpisodes === n 
                          ? "border-purple-600 bg-purple-50 text-purple-600 shadow-sm" 
                          : "border-slate-50 bg-slate-50 text-slate-400 hover:border-slate-200 hover:bg-white"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-rose-50 rounded-xl">
                    <Clock className="w-5 h-5 text-rose-600" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Số giây/Tập</h2>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setDurationPerEpisode(prev => Math.max(12, prev - 12))}
                    className="w-12 h-12 rounded-xl border-2 border-slate-100 bg-slate-50 text-slate-600 font-bold hover:border-rose-200 hover:bg-rose-50 transition-all flex items-center justify-center"
                  >
                    -
                  </button>
                  <div className="flex-1 h-12 rounded-xl border-2 border-rose-600 bg-rose-50 text-rose-600 font-bold flex items-center justify-center text-sm">
                    {durationPerEpisode} giây
                  </div>
                  <button
                    onClick={() => setDurationPerEpisode(prev => prev + 12)}
                    className="w-12 h-12 rounded-xl border-2 border-slate-100 bg-slate-50 text-slate-600 font-bold hover:border-rose-200 hover:bg-rose-50 transition-all flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
              </div>
            </section>

            {/* Action Button */}
            <div className="pt-4">
              <button
                onClick={handleDevelopScript}
                disabled={loading || !storyIdea}
                className={cn(
                  "w-full py-6 rounded-[2rem] font-black text-lg flex items-center justify-center gap-4 transition-all shadow-2xl",
                  loading || !storyIdea
                    ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                    : "bg-blue-600 text-white hover:bg-blue-700 hover:scale-[1.01] active:scale-[0.99] shadow-blue-200"
                )}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Đang phát triển kịch bản... {Math.round(globalProgress)}%</span>
                  </>
                ) : (
                  <>
                    <Cpu className="w-6 h-6" />
                    <span className="uppercase tracking-widest">Bắt đầu phát triển kịch bản</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}

        {step === 2 && script && (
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
                  <div className="p-4 bg-orange-500/10 rounded-2xl border border-orange-500/20">
                    <Cpu className="w-6 h-6 text-orange-600" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-serif text-slate-900 font-bold tracking-tight">{script.title}</h2>
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.3em]">
                      {THEMES.find(t => t.id === selectedTheme)?.label} • {script.episodes.length} Tập
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={handleBack} className="p-3 hover:bg-slate-100 rounded-2xl transition-colors border border-slate-200">
                    <ArrowLeft className="w-5 h-5 text-orange-600" />
                  </button>
                  <button 
                    onClick={handleDownloadAllPrompts} 
                    className="btn-secondary px-6 bg-emerald-600 hover:bg-emerald-500 text-white border-none flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    TẢI XUỐNG TẤT CẢ
                  </button>
                  <button onClick={() => handleGenerateAll(false)} disabled={loading} className="btn-secondary px-6 bg-orange-600 hover:bg-orange-500 text-white border-none">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                    TẠO TẤT CẢ PROMPT
                  </button>
                </div>
              </div>

              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 mb-10">
                <p className="text-sm text-slate-600 leading-relaxed font-medium italic">"{script.summary}"</p>
              </div>

              {/* Global Settings Section */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 p-6 bg-orange-50/30 rounded-3xl border border-orange-100">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest flex items-center gap-2">
                    <MapPin className="w-3 h-3" /> Bối cảnh (Location)
                  </label>
                  <textarea 
                    ref={locationRef}
                    value={script.globalLocation || ''}
                    onChange={(e) => setScript(prev => prev ? { ...prev, globalLocation: e.target.value } : prev)}
                    className="w-full bg-white border border-orange-100 rounded-xl px-4 py-2 text-xs font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all min-h-[40px] resize-none overflow-hidden"
                    placeholder="Ví dụ: Luxury Office, Modern Living Room..."
                    rows={1}
                    onInput={(e) => {
                      const target = e.target as HTMLTextAreaElement;
                      target.style.height = 'auto';
                      target.style.height = target.scrollHeight + 'px';
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest flex items-center gap-2">
                    <Clock className="w-3 h-3" /> Thời gian (Time)
                  </label>
                  <textarea 
                    ref={timeRef}
                    value={script.globalTime || ''}
                    onChange={(e) => setScript(prev => prev ? { ...prev, globalTime: e.target.value } : prev)}
                    className="w-full bg-white border border-orange-100 rounded-xl px-4 py-2 text-xs font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all min-h-[40px] resize-none overflow-hidden"
                    placeholder="Ví dụ: Morning, Golden Hour, Night..."
                    rows={1}
                    onInput={(e) => {
                      const target = e.target as HTMLTextAreaElement;
                      target.style.height = 'auto';
                      target.style.height = target.scrollHeight + 'px';
                    }}
                  />
                </div>
                <div className="md:col-span-2 flex flex-col md:flex-row justify-between items-center gap-4 mt-2">
                  <p className="text-[9px] text-slate-400 italic font-medium">
                    * Các thông tin trên sẽ được tự động đồng bộ vào tất cả các prompt được tạo ra sau khi chỉnh sửa.
                  </p>
                  <button 
                    onClick={() => handleGenerateAll(true)}
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-3 bg-orange-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-500 transition-all shadow-lg shadow-orange-600/20 shrink-0"
                  >
                    {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    Cập nhật & Tạo lại tất cả Prompt
                  </button>
                </div>
              </div>

              <div className="space-y-16">
                {script.episodes.map((episode) => (
                  <div key={episode.id} className="space-y-8">
                    <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                      <span className="text-orange-600 font-serif text-xl font-bold">Tập {episode.id}:</span>
                      <h3 className="text-xl text-slate-900 font-bold">{episode.title}</h3>
                    </div>
                    
                    <div className="grid gap-8">
                      {episode.scenes.map((scene, idx) => (
                        <React.Fragment key={scene.id}>
                          <div className="bg-white border border-slate-200 rounded-3xl p-8 hover:border-orange-400/40 transition-all group/scene relative shadow-sm">
                            <div className="flex justify-between items-start mb-6">
                              <div className="flex items-center gap-3">
                                <span className="w-8 h-8 bg-orange-600 text-white rounded-full flex items-center justify-center text-[10px] font-black">
                                  {idx + 1}
                                </span>
                                <h4 className="text-lg font-serif font-bold text-slate-900">Cảnh {idx + 1}</h4>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="flex gap-2">
                                  {scene.characters?.map(char => (
                                    <button
                                      key={char.id}
                                      onClick={() => toggleCharacterCameo(episode.id, scene.id, char.id)}
                                      className={cn(
                                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all border",
                                        char.useCameoOutfit 
                                          ? "bg-orange-600 text-white border-orange-600" 
                                          : "bg-slate-50 text-slate-400 border-slate-200"
                                      )}
                                    >
                                      {char.name} {char.useCameoOutfit ? '• CAMEO' : ''}
                                    </button>
                                  ))}
                                </div>
                                <button 
                                  onClick={() => deleteScene(episode.id, scene.id)}
                                  className="p-2 hover:bg-red-50 rounded-lg transition-colors group/del"
                                >
                                  <Trash2 className="w-4 h-4 text-slate-300 group-hover/del:text-red-500" />
                                </button>
                              </div>
                            </div>

                            <div className="mb-8 relative">
                              {editingSceneId === scene.id ? (
                                <div className="space-y-2">
                                  <textarea 
                                    value={scene.description}
                                    onChange={(e) => updateSceneDescription(episode.id, scene.id, e.target.value)}
                                    className="input-field min-h-[100px] text-sm"
                                    autoFocus
                                  />
                                  <button 
                                    onClick={() => setEditingSceneId(null)}
                                    className="flex items-center gap-2 text-[10px] font-black text-emerald-600 uppercase tracking-widest"
                                  >
                                    <Save className="w-3 h-3" /> Lưu thay đổi
                                  </button>
                                </div>
                              ) : (
                                <div className="group/edit relative">
                                  <p className="text-sm text-slate-600 leading-relaxed pr-8">{scene.description}</p>
                                  <button 
                                    onClick={() => setEditingSceneId(scene.id)}
                                    className="absolute top-0 right-0 p-2 opacity-0 group-hover/edit:opacity-100 transition-opacity hover:bg-slate-100 rounded-lg"
                                  >
                                    <Edit3 className="w-4 h-4 text-orange-600" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {scene.finalPrompt ? (
                              <div className="space-y-6 animate-fadeIn">
                                {/* Bản dịch Tiếng Việt (First) */}
                                <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm relative">
                                  <div className="flex justify-between items-center mb-4">
                                    <div className="flex items-center gap-3">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Bản dịch Tiếng Việt</span>
                                      {syncingId === scene.id && <Loader2 className="w-3 h-3 animate-spin text-orange-600" />}
                                      {syncComplete === scene.id && <span className="text-[8px] font-bold text-emerald-600 uppercase tracking-widest">Đồng bộ xong</span>}
                                    </div>
                                    <div className="flex gap-2">
                                      <button 
                                        onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-vi` ? null : `${scene.id}-vi`)}
                                        className="p-2 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
                                      >
                                        {editingPromptId === `${scene.id}-vi` ? <Save className="w-4 h-4 text-emerald-600" /> : <Edit3 className="w-4 h-4 text-slate-300" />}
                                      </button>
                                      <button 
                                        onClick={() => copyToClipboard(scene.finalPrompt!.translation, `vi-${scene.id}`)}
                                        className="p-2 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
                                      >
                                        {copied === `vi-${scene.id}` ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-4 h-4 text-slate-300" />}
                                      </button>
                                    </div>
                                  </div>
                                  {editingPromptId === `${scene.id}-vi` ? (
                                    <textarea 
                                      value={scene.finalPrompt.translation}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setScript(prev => {
                                          if (!prev) return prev;
                                          return {
                                            ...prev,
                                            episodes: prev.episodes.map(e => e.id === episode.id ? {
                                              ...e,
                                              scenes: e.scenes.map(s => s.id === scene.id && s.finalPrompt ? {
                                                ...s,
                                                finalPrompt: { ...s.finalPrompt, translation: val }
                                              } : s)
                                            } : e)
                                          };
                                        });
                                      }}
                                      onBlur={() => {
                                        handleSyncPrompt(episode.id, scene.id, scene.finalPrompt!.translation);
                                        setEditingPromptId(null);
                                      }}
                                      className="w-full bg-transparent border-none text-xs text-slate-600 focus:ring-0 p-0 min-h-[60px]"
                                      autoFocus
                                    />
                                  ) : (
                                    <p className="text-xs text-slate-600 leading-relaxed">{scene.finalPrompt.translation}</p>
                                  )}
                                </div>

                                {/* Prompt Video AI (Tiếng Anh) (Second) */}
                                <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-2xl relative">
                                  <div className="flex justify-between items-center mb-4">
                                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-[0.2em]">Prompt Video AI (Tiếng Anh)</span>
                                    <div className="flex gap-2">
                                      <button 
                                        onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-en` ? null : `${scene.id}-en`)}
                                        className="p-2 hover:bg-white/50 rounded-lg transition-colors border border-transparent hover:border-emerald-200"
                                      >
                                        {editingPromptId === `${scene.id}-en` ? <Save className="w-4 h-4 text-emerald-600" /> : <Edit3 className="w-4 h-4 text-emerald-600/60" />}
                                      </button>
                                      <button 
                                        onClick={() => copyToClipboard(scene.finalPrompt!.prompt, `en-${scene.id}`)}
                                        className="p-2 hover:bg-white/50 rounded-lg transition-colors border border-transparent hover:border-emerald-200"
                                      >
                                        {copied === `en-${scene.id}` ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-4 h-4 text-emerald-600/60" />}
                                      </button>
                                    </div>
                                  </div>
                                  {editingPromptId === `${scene.id}-en` ? (
                                    <textarea 
                                      value={scene.finalPrompt.prompt}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setScript(prev => {
                                          if (!prev) return prev;
                                          return {
                                            ...prev,
                                            episodes: prev.episodes.map(e => e.id === episode.id ? {
                                              ...e,
                                              scenes: e.scenes.map(s => s.id === scene.id && s.finalPrompt ? {
                                                ...s,
                                                finalPrompt: { ...s.finalPrompt, prompt: val }
                                              } : s)
                                            } : e)
                                          };
                                        });
                                      }}
                                      onBlur={() => setEditingPromptId(null)}
                                      className="w-full bg-transparent border-none text-xs text-emerald-900 font-mono font-bold focus:ring-0 p-0 min-h-[80px]"
                                      autoFocus
                                    />
                                  ) : (
                                    <p className="text-xs text-emerald-900 font-mono font-bold leading-relaxed">{scene.finalPrompt.prompt}</p>
                                  )}
                                </div>

                                {/* Prompt Video AI (Tiếng Trung) (Third) */}
                                <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-2xl relative">
                                  <div className="flex justify-between items-center mb-4">
                                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-[0.2em]">Prompt Video AI (Tiếng Trung)</span>
                                    <div className="flex gap-2">
                                      <button 
                                        onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-zh` ? null : `${scene.id}-zh`)}
                                        className="p-2 hover:bg-white/50 rounded-lg transition-colors border border-transparent hover:border-emerald-200"
                                      >
                                        {editingPromptId === `${scene.id}-zh` ? <Save className="w-4 h-4 text-emerald-600" /> : <Edit3 className="w-4 h-4 text-emerald-600/60" />}
                                      </button>
                                      <button 
                                        onClick={() => copyToClipboard(scene.finalPrompt!.chinesePrompt, `zh-${scene.id}`)}
                                        className="p-2 hover:bg-white/50 rounded-lg transition-colors border border-transparent hover:border-emerald-200"
                                      >
                                        {copied === `zh-${scene.id}` ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-4 h-4 text-emerald-600/60" />}
                                      </button>
                                    </div>
                                  </div>
                                  {editingPromptId === `${scene.id}-zh` ? (
                                    <textarea 
                                      value={scene.finalPrompt.chinesePrompt}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setScript(prev => {
                                          if (!prev) return prev;
                                          return {
                                            ...prev,
                                            episodes: prev.episodes.map(e => e.id === episode.id ? {
                                              ...e,
                                              scenes: e.scenes.map(s => s.id === scene.id && s.finalPrompt ? {
                                                ...s,
                                                finalPrompt: { ...s.finalPrompt, chinesePrompt: val }
                                              } : s)
                                            } : e)
                                          };
                                        });
                                      }}
                                      onBlur={() => setEditingPromptId(null)}
                                      className="w-full bg-transparent border-none text-xs text-emerald-900 font-mono font-bold focus:ring-0 p-0 min-h-[80px]"
                                      autoFocus
                                    />
                                  ) : (
                                    <p className="text-xs text-emerald-900 font-mono font-bold leading-relaxed">{scene.finalPrompt.chinesePrompt}</p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <button
                                  onClick={() => handleGeneratePrompt(episode.id, scene.id)}
                                  disabled={scene.loading}
                                  className="w-full py-4 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-2xl flex items-center justify-center gap-3 transition-all group"
                                >
                                  {scene.loading ? (
                                    <div className="flex flex-col items-center gap-2">
                                      <Loader2 className="w-5 h-5 animate-spin text-cyan-600" />
                                      <span className="text-[10px] font-black text-cyan-600 uppercase tracking-widest">{Math.round(scene.progress || 0)}%</span>
                                    </div>
                                  ) : (
                                    <>
                                      <Zap className="w-4 h-4 text-cyan-600 group-hover:scale-110 transition-transform" />
                                      <span className="text-xs font-black text-cyan-700 group-hover:text-cyan-800 uppercase tracking-widest">Tạo Prompt Cảnh Quay</span>
                                    </>
                                  )}
                                </button>

                                <button 
                                  onClick={() => addSceneBetween(episode.id, idx)}
                                  className="w-full py-4 border-2 border-dashed border-slate-100 rounded-2xl flex items-center justify-center gap-2 text-slate-300 hover:border-orange-200 hover:text-orange-400 transition-all bg-slate-50 group"
                                >
                                  <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                  <span className="text-[9px] font-black uppercase tracking-widest">Thêm cảnh quay mới</span>
                                </button>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex justify-center -my-4 relative z-10">
                            <button
                              onClick={() => addSceneBetween(episode.id, idx)}
                              className="w-8 h-8 bg-white border border-slate-200 rounded-full flex items-center justify-center hover:border-orange-500 hover:scale-110 transition-all group shadow-md"
                              title="Thêm cảnh mới vào đây"
                            >
                              <Plus className="w-4 h-4 text-slate-300 group-hover:text-orange-600" />
                            </button>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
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

export default StoryStudioModule;
