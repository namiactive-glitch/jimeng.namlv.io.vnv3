import React, { useState, useEffect } from 'react';
import { 
  Brain, 
  Film, 
  Layers, 
  Rocket, 
  Loader2, 
  Plus, 
  Trash2, 
  Copy, 
  Check, 
  Download, 
  Zap,
  Minus,
  ZapIcon,
  Shirt,
  Edit3,
  Save
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  suggestIdeas, 
  generateScreenplay, 
  breakdownScenes, 
  generateFinalPrompt,
  translatePrompt
} from '../services/promptService';
import { loadState, saveState } from '../services/persistenceService';
import { 
  IdeaSuggestion, 
  Screenplay, 
  Character, 
  Scene 
} from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const GENRES = [
  { id: 'action-thriller', label: 'Hành động Kịch tính', icon: '🔥' },
  { id: 'sci-fi-action', label: 'Hành động Viễn tưởng', icon: '🚀' },
  { id: 'martial-arts', label: 'Võ thuật / Kiếm hiệp', icon: '⚔️' },
  { id: 'war-epic', label: 'Chiến tranh Sử thi', icon: '🎖️' }
];

const MAIN_CHARACTER_NAMES = ['Lê Tuấn', 'Đình Thược', 'Ngân Thơm', 'Hà Út', 'Tuyết Mai', 'Sato', 'Ngọc'];
const CHARACTER_COLORS = [
  'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 'bg-red-500', 'bg-orange-600', 'bg-amber-600', 'bg-yellow-600', 'bg-red-600'
];

const CinematicPromptModule: React.FC = () => {
  // State
  const [step, setStep] = useState(1);
  const [genre, setGenre] = useState('action-thriller');
  const [idea, setIdea] = useState('');
  const [numEpisodes, setNumEpisodes] = useState(1);
  const [durationPerEpisode, setDurationPerEpisode] = useState(10);
  const [loading, setLoading] = useState(false);
  const [isBreakingDown, setIsBreakingDown] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [globalProgress, setGlobalProgress] = useState(0);
  const [suggestions, setSuggestions] = useState<IdeaSuggestion[]>([]);
  const [screenplay, setScreenplay] = useState<Screenplay | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncComplete, setSyncComplete] = useState<string | null>(null);

  // Persistence
  useEffect(() => {
    const saved = loadState<any>('cinematic-module', null);
    if (saved) {
      setIdea(saved.idea || '');
      setGenre(saved.genre || 'action-thriller');
      setNumEpisodes(saved.numEpisodes || 1);
      setDurationPerEpisode(saved.durationPerEpisode || 10);
      setScreenplay(saved.screenplay || null);
      setActiveEpisodeId(saved.activeEpisodeId || null);
    }
  }, []);

  useEffect(() => {
    saveState('cinematic-module', {
      idea,
      genre,
      numEpisodes,
      durationPerEpisode,
      screenplay,
      activeEpisodeId
    });
  }, [idea, genre, numEpisodes, durationPerEpisode, screenplay, activeEpisodeId]);

  // Progress Helper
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

  // Handlers
  const handleSuggestIdeas = async () => {
    setLoading(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    try {
      const res = await suggestIdeas();
      setSuggestions(res);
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

  const handleGenerateScreenplay = async () => {
    if (!idea) return;
    setLoading(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    try {
      const res = await generateScreenplay(idea, numEpisodes, durationPerEpisode);
      setScreenplay({
        ...res,
        intensityLevel: 'action-drama' // Default
      });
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

  const handleBreakdown = async (episodeId: number) => {
    if (!screenplay) return;
    const ep = screenplay.episodes.find(e => e.id === episodeId);
    if (!ep) return;
    
    // Get context from previous episode
    const prevEp = screenplay.episodes.find(e => e.id === episodeId - 1);
    const previousContext = prevEp ? prevEp.summary : "Đây là tập đầu tiên.";

    setLoading(true);
    setIsBreakingDown(true);
    setGlobalProgress(0);
    const interval = simulateProgress(setGlobalProgress);
    setActiveEpisodeId(episodeId);
    try {
      const numScenes = Math.ceil((ep.duration * 60) / 12);
      const scenes = await breakdownScenes(ep.summary, numScenes, previousContext, screenplay.intensityLevel);
      
      // Automatically detect characters for each scene
      const scenesWithCharacters = scenes.map(s => ({
        ...s,
        characters: detectCharacters(s.description)
      }));
      
      const updatedEpisodes = screenplay.episodes.map(e => 
        e.id === episodeId ? { ...e, scenes: scenesWithCharacters } : e
      );
      setScreenplay({ ...screenplay, episodes: updatedEpisodes });
      setGlobalProgress(100);
    } catch (error) {
      console.error(error);
    } finally {
      clearInterval(interval);
      setTimeout(() => {
        setLoading(false);
        setIsBreakingDown(false);
        setGlobalProgress(0);
      }, 500);
    }
  };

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

  const handleSyncPrompt = async (episodeId: number, sceneId: string, vietnamesePrompt: string) => {
    setSyncingId(sceneId);
    try {
      const synced = await translatePrompt(vietnamesePrompt);
      setScreenplay(prev => {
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
      setSyncComplete(sceneId);
      setTimeout(() => setSyncComplete(null), 3000);
    } catch (error) {
      console.error(error);
    } finally {
      setSyncingId(null);
    }
  };

  const handleGeneratePrompt = async (episodeId: number, sceneId: string) => {
    if (!screenplay) return;
    
    // Update loading state for specific scene using functional update to avoid stale state
    setScreenplay(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        episodes: prev.episodes.map(ep => {
          if (ep.id === episodeId) {
            return {
              ...ep,
              scenes: ep.scenes.map(s => s.id === sceneId ? { ...s, loading: true, progress: 0 } : s)
            };
          }
          return ep;
        })
      };
    });

    try {
      // We need to get the latest episode and scene data from the current screenplay state
      // but since we are in an async function, we should be careful about stale closures.
      // However, for the generation itself, we can use the values from the time of call
      // or fetch them from the current state if needed.
      const ep = screenplay.episodes.find(e => e.id === episodeId);
      const scene = ep?.scenes.find(s => s.id === sceneId);
      if (!ep || !scene) return;

      // Simulate progress
      const progressInterval = setInterval(() => {
        setScreenplay(prev => {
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

      const res = await generateFinalPrompt(scene.description, ep.summary, scene.characters || [], screenplay.intensityLevel);
      clearInterval(progressInterval);

      setScreenplay(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          episodes: prev.episodes.map(e => e.id === episodeId ? {
            ...e,
            scenes: e.scenes.map(s => s.id === sceneId ? { ...s, finalPrompt: res, loading: false, progress: 100 } : s)
          } : e)
        };
      });
    } catch (error) {
      console.error(error);
      // Reset loading on error
      setScreenplay(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          episodes: prev.episodes.map(e => e.id === episodeId ? {
            ...e,
            scenes: e.scenes.map(s => s.id === sceneId ? { ...s, loading: false } : s)
          } : e)
        };
      });
    }
  };

  const handleExportAll = async () => {
    if (!screenplay || activeEpisodeId === null) return;
    
    // Get the latest episode data to ensure we have the correct scenes
    const ep = screenplay.episodes.find(e => e.id === activeEpisodeId);
    if (!ep) return;

    setLoading(true);
    setIsExporting(true);
    try {
      // Process scenes one by one
      for (const scene of ep.scenes) {
        // Skip if already has a prompt or is already loading
        // We check the latest state if possible, but here we use the snapshot from when handleExportAll was called
        if (scene.finalPrompt || scene.loading) continue;
        
        await handleGeneratePrompt(activeEpisodeId, scene.id);
        // Small delay between generations to avoid overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    } finally {
      setLoading(false);
      setIsExporting(false);
    }
  };

  const handleDownloadAll = () => {
    if (!screenplay || activeEpisodeId === null) return;
    const episode = screenplay.episodes.find(e => e.id === activeEpisodeId);
    if (!episode) return;

    let content = `PHIM HÀNH ĐỘNG - TẬP ${episode.id}: ${episode.title}\n`;
    content += `================================================\n\n`;

    episode.scenes.forEach((scene, idx) => {
      content += `CẢNH ${idx + 1}\n`;
      content += `Mô tả: ${scene.description}\n`;
      if (scene.finalPrompt) {
        content += `Prompt (EN): ${scene.finalPrompt.prompt}\n`;
        content += `Dịch (VI): ${scene.finalPrompt.translation}\n`;
        content += `Prompt (ZH): ${scene.finalPrompt.chinesePrompt}\n`;
      } else {
        content += `(Chưa tạo prompt)\n`;
      }
      content += `------------------------------------------------\n\n`;
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Prompt_Tap_${episode.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const updateOverallPlot = (value: string) => {
    if (!screenplay) return;
    setScreenplay({ ...screenplay, overallPlot: value });
  };

  const updateEpisode = (id: number, field: string, value: any) => {
    if (!screenplay) return;
    const updatedEpisodes = screenplay.episodes.map(ep => 
      ep.id === id ? { ...ep, [field]: value } : ep
    );
    setScreenplay({ ...screenplay, episodes: updatedEpisodes });
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 10000);
  };

  const reset = () => {
    setStep(1);
    setIdea('');
    setSuggestions([]);
    setScreenplay(null);
    setActiveEpisodeId(null);
  };

  const handleAddScene = (index?: number) => {
    if (!screenplay || activeEpisodeId === null) return;
    const newScene = {
      id: "scene-" + Date.now(),
      description: "",
      characters: [],
      loading: false,
      progress: 0
    };

    const updatedEpisodes = screenplay.episodes.map(ep => {
      if (ep.id === activeEpisodeId) {
        const newScenes = [...ep.scenes];
        if (typeof index === 'number') {
          newScenes.splice(index + 1, 0, newScene);
        } else {
          newScenes.push(newScene);
        }
        return { ...ep, scenes: newScenes };
      }
      return ep;
    });
    setScreenplay({ ...screenplay, episodes: updatedEpisodes });
  };

  const toggleCharacterGender = (episodeId: number, sceneId: string, charId: string) => {
    if (!screenplay) return;
    const updatedEpisodes = screenplay.episodes.map(ep => {
      if (ep.id === episodeId) {
        return {
          ...ep,
          scenes: ep.scenes.map(s => {
            if (s.id === sceneId) {
              return {
                ...s,
                characters: s.characters?.map(c => 
                  c.id === charId ? { ...c, gender: c.gender === 'male' ? 'female' : 'male' } : c
                )
              };
            }
            return s;
          })
        };
      }
      return ep;
    });
    setScreenplay({ ...screenplay, episodes: updatedEpisodes });
  };

  const toggleCharacterCameoOutfit = (episodeId: number, sceneId: string, charId: string) => {
    if (!screenplay) return;
    const updatedEpisodes = screenplay.episodes.map(ep => {
      if (ep.id === episodeId) {
        return {
          ...ep,
          scenes: ep.scenes.map(s => {
            if (s.id === sceneId) {
              return {
                ...s,
                characters: s.characters?.map(c => 
                  c.id === charId ? { ...c, useCameoOutfit: !c.useCameoOutfit } : c
                )
              };
            }
            return s;
          })
        };
      }
      return ep;
    });
    setScreenplay({ ...screenplay, episodes: updatedEpisodes });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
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

      {/* SECTION 1: IDEA INPUT */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="luxury-card"
      >
        <div className="flex items-center gap-4 mb-10">
          <div className="p-4 bg-orange-500/10 rounded-2xl border border-orange-500/20">
            <Brain className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h2 className="text-2xl font-serif text-slate-900 font-bold tracking-tight">Ý TƯỞNG KỊCH BẢN</h2>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <label className="luxury-label">Ý tưởng kịch bản</label>
            <textarea 
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Ví dụ: Một sát thủ gác kiếm bị truy đuổi..."
              rows={4}
              className="input-field resize-none mb-8"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div>
                <label className="luxury-label">Số tập phim</label>
                <div className="flex items-center bg-white border border-slate-200 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-orange-400/40 focus-within:border-orange-400 transition-all h-[52px] px-4">
                  <input 
                    type="number"
                    value={numEpisodes || ''}
                    onChange={(e) => setNumEpisodes(parseInt(e.target.value) || 0)}
                    className="flex-1 bg-transparent border-none text-left focus:ring-0 p-0 text-slate-900 font-bold text-sm"
                  />
                  <div className="flex items-center gap-1 ml-2">
                    <button onClick={() => setNumEpisodes(Math.max(1, numEpisodes - 1))} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-orange-600 transition-all"><Minus className="w-3 h-3" /></button>
                    <button onClick={() => setNumEpisodes(numEpisodes + 1)} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-orange-600 transition-all"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>
              </div>
              <div>
                <label className="luxury-label">Phút mỗi tập</label>
                <div className="flex items-center bg-white border border-slate-200 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-orange-400/40 focus-within:border-orange-400 transition-all h-[52px] px-4">
                  <input 
                    type="number"
                    value={durationPerEpisode || ''}
                    onChange={(e) => setDurationPerEpisode(parseInt(e.target.value) || 0)}
                    className="flex-1 bg-transparent border-none text-left focus:ring-0 p-0 text-slate-900 font-bold text-sm"
                  />
                  <div className="flex items-center gap-1 ml-2">
                    <button onClick={() => setDurationPerEpisode(Math.max(1, durationPerEpisode - 1))} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-orange-600 transition-all"><Minus className="w-3 h-3" /></button>
                    <button onClick={() => setDurationPerEpisode(durationPerEpisode + 1)} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-orange-600 transition-all"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <button onClick={handleSuggestIdeas} disabled={loading} className="btn-secondary flex-1">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Brain className="w-5 h-5" />}
                GỢI Ý Ý TƯỞNG
              </button>
              <button onClick={handleGenerateScreenplay} disabled={loading || !idea} className="btn-primary flex-1">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                TẠO KỊCH BẢN
              </button>
            </div>
          </div>

          {suggestions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-8 border-t border-slate-100">
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setIdea(s.description)}
                  className="text-left p-4 bg-slate-50 border border-slate-200 rounded-2xl hover:border-orange-400 hover:bg-orange-50 transition-all group"
                >
                  <h4 className="font-serif text-sm text-slate-900 mb-1 group-hover:text-orange-600 transition-colors">{s.title}</h4>
                  <p className="text-slate-500 text-[10px] leading-relaxed line-clamp-2">{s.description}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* SECTION 2: SCREENPLAY & EPISODES */}
      <AnimatePresence>
        {screenplay && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="luxury-card"
          >
            <div className="flex items-center gap-4 mb-10">
              <div className="p-4 bg-orange-500/10 rounded-2xl border border-orange-500/20">
                <Film className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <h2 className="text-2xl font-serif text-slate-900 font-bold tracking-tight">Kịch bản chi tiết</h2>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em]">Cấu trúc các tập phim</p>
              </div>
            </div>

            <div className="space-y-8">
              <div>
                <label className="luxury-label">Cốt truyện tổng thể</label>
                <textarea 
                  value={screenplay.overallPlot}
                  onChange={(e) => updateOverallPlot(e.target.value)}
                  rows={3}
                  className="input-field resize-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4">
                {screenplay.episodes.map((ep) => (
                  <div key={ep.id} className={cn(
                    "p-6 rounded-3xl border transition-all",
                    activeEpisodeId === ep.id ? "bg-orange-50 border-orange-200" : "bg-slate-50 border-slate-200"
                  )}>
                    <div className="flex flex-col md:flex-row gap-6">
                      <div className="flex-1 space-y-4">
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 bg-orange-600 text-white text-[10px] font-black rounded-full uppercase tracking-widest">Tập {ep.id}</span>
                          <input 
                            value={ep.title}
                            onChange={(e) => updateEpisode(ep.id, 'title', e.target.value)}
                            className="bg-transparent border-none text-lg font-serif font-bold text-slate-900 focus:ring-0 p-0 w-full"
                          />
                        </div>
                        <textarea 
                          value={ep.summary}
                          onChange={(e) => updateEpisode(ep.id, 'summary', e.target.value)}
                          rows={2}
                          className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 p-0 w-full resize-none font-medium leading-relaxed"
                        />
                      </div>
                      <div className="md:w-48 flex flex-col justify-center">
                        <button 
                          onClick={() => handleBreakdown(ep.id)}
                          disabled={loading}
                          className="btn-primary w-full py-3 text-[10px]"
                        >
                          {isBreakingDown && activeEpisodeId === ep.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                          CHIA CẢNH
                        </button>
                      </div>
                    </div>

                    {/* SECTION 3: SCENE BREAKDOWN (NESTED) */}
                    {activeEpisodeId === ep.id && ep.scenes.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mt-8 pt-8 border-t border-orange-200 space-y-8"
                      >
                        <div className="flex justify-between items-center">
                          <h3 className="text-sm font-black text-orange-600 uppercase tracking-widest">Phân cảnh chi tiết tập {ep.id}</h3>
                          <div className="flex gap-2">
                            <button onClick={handleExportAll} disabled={loading} className="btn-secondary py-2 px-4 text-[9px]">
                              {isExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                              TẠO PROMPT TẤT CẢ
                            </button>
                            <button onClick={handleDownloadAll} className="btn-primary py-2 px-4 text-[9px] bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20">
                              <Download className="w-3 h-3" />
                              TẢI XUỐNG TẤT CẢ
                            </button>
                          </div>
                        </div>

                        <div className="space-y-6">
                          {ep.scenes.map((scene, idx) => (
                            <div key={scene.id} className="bg-white border border-orange-100 rounded-2xl p-6 space-y-6">
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-4">
                                  <span className="w-10 h-10 bg-orange-600 text-white rounded-full flex items-center justify-center text-xs font-black shadow-[0_0_15px_rgba(212,175,55,0.4)]">
                                    {idx + 1}
                                  </span>
                                  <h3 className="text-lg font-serif font-bold text-white tracking-tight">Cảnh quay chi tiết</h3>
                                </div>
                                <div className="flex items-center gap-6">
                                  <div className="flex flex-wrap gap-3 items-center">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Nhân vật:</span>
                                    {scene.characters && scene.characters.length > 0 ? (
                                      scene.characters.map(char => (
                                        <div 
                                          key={char.id} 
                                          className={cn(
                                            "flex items-center gap-3 px-4 py-2 rounded-2xl border transition-all relative overflow-hidden",
                                            char.useCameoOutfit 
                                              ? "bg-orange-50 border-orange-200" 
                                              : "bg-slate-50 border-slate-200 opacity-80"
                                          )}
                                        >
                                          {char.isMain && (
                                            <div className="absolute top-0 right-0 px-2 py-0.5 bg-orange-600 text-[6px] font-black text-white rounded-bl-lg uppercase tracking-widest">
                                              Main
                                            </div>
                                          )}
                                          <div className={cn("w-2 h-2 rounded-full shrink-0", char.color)} />
                                          <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-slate-900 whitespace-nowrap">{char.name}</span>
                                            <span className="text-[7px] font-black text-orange-600 uppercase tracking-widest">
                                              {char.isMain ? 'Nhân vật chính' : 'Nhân vật phụ'}
                                            </span>
                                          </div>
                                          <div className="w-px h-4 bg-slate-200 mx-1 shrink-0" />
                                          <div className="flex items-center gap-2">
                                            <button 
                                              onClick={() => toggleCharacterGender(ep.id, scene.id, char.id)}
                                              className={cn(
                                                "px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all border",
                                                char.gender === 'male' 
                                                  ? "bg-blue-50 text-blue-600 border-blue-200" 
                                                  : "bg-rose-50 text-rose-600 border-rose-200"
                                              )}
                                            >
                                              {char.gender === 'male' ? 'NAM' : 'NỮ'}
                                            </button>
                                            <button 
                                              onClick={() => toggleCharacterCameoOutfit(ep.id, scene.id, char.id)}
                                              className={cn(
                                                "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all border",
                                                char.useCameoOutfit 
                                                  ? "bg-orange-600 text-white border-orange-600 shadow-[0_0_10px_rgba(249,115,22,0.4)]" 
                                                  : "bg-slate-100 text-slate-600 border-slate-200"
                                              )}
                                            >
                                              {char.useCameoOutfit ? (
                                                <>
                                                  <ZapIcon className="w-2.5 h-2.5 fill-current" />
                                                  CAMEO
                                                </>
                                              ) : (
                                                <>
                                                  <Shirt className="w-2.5 h-2.5" />
                                                  Khóa Trang Phục
                                                </>
                                              )}
                                            </button>
                                          </div>
                                        </div>
                                      ))
                                    ) : (
                                      <button 
                                        onClick={() => {
                                          const detected = detectCharacters(scene.description);
                                          if (detected.length > 0) {
                                            const updatedEpisodes = screenplay.episodes.map(e_ => 
                                              e_.id === ep.id ? {
                                                ...e_,
                                                scenes: e_.scenes.map(s => s.id === scene.id ? { ...s, characters: detected } : s)
                                              } : e_
                                            );
                                            setScreenplay({ ...screenplay, episodes: updatedEpisodes });
                                          }
                                        }}
                                        className="text-[9px] font-black text-orange-600 uppercase tracking-widest hover:underline"
                                      >
                                        Quét nhân vật
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex gap-2">
                                    <button className="p-3 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-900 transition-all border border-transparent hover:border-slate-200">
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button 
                                      onClick={() => {
                                        if (!screenplay || activeEpisodeId === null) return;
                                        const updatedEpisodes = screenplay.episodes.map(e_ => 
                                          e_.id === ep.id ? {
                                            ...e_,
                                            scenes: e_.scenes.filter(s => s.id !== scene.id)
                                          } : e_
                                        );
                                        setScreenplay({ ...screenplay, episodes: updatedEpisodes });
                                      }}
                                      className="p-3 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-rose-600 transition-all border border-transparent hover:border-slate-200"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                <div className="space-y-6">
                                  <label className="luxury-label">Mô tả hành động & bối cảnh</label>
                                  <textarea 
                                    value={scene.description}
                                    onChange={(e) => {
                                      const newDesc = e.target.value;
                                      const updatedEpisodes = screenplay.episodes.map(e_ => 
                                        e_.id === ep.id ? {
                                          ...e_,
                                          scenes: e_.scenes.map(s => {
                                            if (s.id === scene.id) {
                                              const detected = detectCharacters(newDesc, s.characters);
                                              return { ...s, description: newDesc, characters: detected };
                                            }
                                            return s;
                                          })
                                        } : e_
                                      );
                                      setScreenplay({ ...screenplay, episodes: updatedEpisodes });
                                    }}
                                    className="input-field h-[200px] resize-none font-light leading-relaxed"
                                  />
                                  <button 
                                    onClick={() => handleGeneratePrompt(ep.id, scene.id)}
                                    disabled={scene.loading}
                                    className="w-full py-5 text-sm bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-600/20 text-white font-black uppercase tracking-[0.3em] rounded-2xl transition-all flex items-center justify-center gap-3 shadow-lg shadow-cyan-500/20"
                                  >
                                    {scene.loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Rocket className="w-5 h-5" />}
                                    TẠO PROMPT
                                  </button>

                                  <button 
                                    onClick={() => handleAddScene(idx)}
                                    className="w-full py-4 mt-4 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center gap-2 text-slate-400 hover:border-orange-400 hover:text-orange-600 transition-all bg-slate-50 group"
                                  >
                                    <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                    <span className="text-[9px] font-black uppercase tracking-widest">Thêm cảnh quay mới</span>
                                  </button>
                                </div>

                                <div className="space-y-6">
                                  <div className="flex justify-between items-center">
                                    <label className="luxury-label">Kết quả Prompt (AI Video)</label>
                                    {scene.finalPrompt && (
                                      <button 
                                        onClick={() => copyToClipboard(scene.finalPrompt!.chinesePrompt, scene.id)}
                                        className="flex items-center gap-2 text-[10px] font-bold text-orange-600 uppercase tracking-widest hover:text-orange-500 transition-colors"
                                      >
                                        {copied === scene.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        {copied === scene.id ? 'ĐÃ COPY' : 'COPY PROMPT'}
                                      </button>
                                    )}
                                  </div>
                                  
                                  <div className="space-y-6">
                                    {!scene.finalPrompt && !scene.loading && (
                                      <div className="bg-slate-50 border border-slate-200 rounded-3xl p-12 flex flex-col items-center justify-center text-slate-300 min-h-[200px]">
                                        <Rocket className="w-12 h-12 mb-4 opacity-30" />
                                        <span className="text-[10px] font-black uppercase tracking-[0.3em]">Chưa có prompt</span>
                                      </div>
                                    )}
                                    {scene.loading && (
                                      <div className="bg-slate-50 border border-slate-200 rounded-3xl p-12 flex flex-col items-center justify-center min-h-[300px] relative overflow-hidden">
                                        <div className="relative z-20 flex flex-col items-center w-full max-w-md">
                                          <div className="relative mb-8">
                                            <Loader2 className="w-16 h-16 animate-spin text-orange-600 opacity-20" />
                                            <div className="absolute inset-0 flex items-center justify-center">
                                              <span className="text-sm font-black text-orange-600">
                                                {Math.round(scene.progress || 0)}%
                                              </span>
                                            </div>
                                          </div>
                                          
                                          <h3 className="text-xs font-black text-orange-600 uppercase tracking-[0.4em] mb-6 text-center leading-loose">
                                            HỆ THỐNG ĐANG VIẾT CÂU LỆNH<br/>
                                            <span className="text-[10px] text-slate-500">VUI LÒNG ĐỢI TRONG GIÂY LÁT...</span>
                                          </h3>

                                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden border border-slate-300">
                                            <motion.div 
                                              className="h-full bg-gradient-to-r from-orange-400 via-orange-600 to-orange-400"
                                              initial={{ width: 0 }}
                                              animate={{ width: `${scene.progress || 0}%` }}
                                              transition={{ duration: 0.3 }}
                                            />
                                          </div>
                                          
                                          <div className="mt-4 flex justify-between w-full text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                            <span>KHỞI TẠO CẤU TRÚC</span>
                                            <span>HOÀN THÀNH</span>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                    {scene.finalPrompt && (
                                      <div className="grid grid-cols-1 gap-4">
                                        {/* Bản dịch Tiếng Việt (First) */}
                                        <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm hover:border-orange-200 transition-colors">
                                          <div className="flex justify-between items-center mb-4">
                                            <div className="flex items-center gap-3">
                                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Bản dịch Tiếng Việt</span>
                                              {syncingId === scene.id && <Loader2 className="w-3 h-3 animate-spin text-orange-600" />}
                                              {syncComplete === scene.id && <span className="text-[8px] font-bold text-emerald-600 uppercase tracking-widest">Đồng bộ xong</span>}
                                            </div>
                                            <div className="flex gap-2">
                                              <button 
                                                onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-vi` ? null : `${scene.id}-vi`)}
                                                className="p-2 hover:bg-slate-50 rounded-lg transition-colors"
                                              >
                                                {editingPromptId === `${scene.id}-vi` ? <Save className="w-3.5 h-3.5 text-emerald-600" /> : <Edit3 className="w-3.5 h-3.5 text-slate-300" />}
                                              </button>
                                              <button 
                                                onClick={() => copyToClipboard(scene.finalPrompt!.translation, scene.id + '-vi')}
                                                className="p-2 hover:bg-slate-50 rounded-lg transition-colors"
                                              >
                                                {copied === scene.id + '-vi' ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-3.5 h-3.5 text-slate-300" />}
                                              </button>
                                            </div>
                                          </div>
                                          {editingPromptId === `${scene.id}-vi` ? (
                                            <textarea 
                                              value={scene.finalPrompt.translation}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                setScreenplay(prev => {
                                                  if (!prev) return prev;
                                                  return {
                                                    ...prev,
                                                    episodes: prev.episodes.map(e => e.id === ep.id ? {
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
                                                handleSyncPrompt(ep.id, scene.id, scene.finalPrompt!.translation);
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
                                        <div className="bg-emerald-50/50 border border-emerald-100 p-6 rounded-3xl hover:border-emerald-300 transition-colors">
                                          <div className="flex justify-between items-center mb-4">
                                            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest block">PROMPT (TIẾNG ANH)</span>
                                            <div className="flex gap-2">
                                              <button 
                                                onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-en` ? null : `${scene.id}-en`)}
                                                className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                                              >
                                                {editingPromptId === `${scene.id}-en` ? <Save className="w-3.5 h-3.5 text-emerald-600" /> : <Edit3 className="w-3.5 h-3.5 text-emerald-600/60" />}
                                              </button>
                                              <button 
                                                onClick={() => copyToClipboard(scene.finalPrompt!.prompt, scene.id)}
                                                className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                                              >
                                                {copied === scene.id ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-3.5 h-3.5 text-emerald-600/60" />}
                                              </button>
                                            </div>
                                          </div>
                                          {editingPromptId === `${scene.id}-en` ? (
                                            <textarea 
                                              value={scene.finalPrompt.prompt}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                setScreenplay(prev => {
                                                  if (!prev) return prev;
                                                  return {
                                                    ...prev,
                                                    episodes: prev.episodes.map(e => e.id === ep.id ? {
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
                                              className="w-full bg-transparent border-none text-xs font-mono font-bold text-emerald-700 focus:ring-0 p-0 min-h-[80px]"
                                              autoFocus
                                            />
                                          ) : (
                                            <p className="text-xs font-mono font-bold text-emerald-700 leading-relaxed">{scene.finalPrompt.prompt}</p>
                                          )}
                                        </div>

                                        {/* Prompt Video AI (Tiếng Trung) (Third) */}
                                        <div className="bg-emerald-50/50 border border-emerald-100 p-6 rounded-3xl hover:border-emerald-300 transition-colors">
                                          <div className="flex justify-between items-center mb-4">
                                            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest block">PROMPT (TIẾNG TRUNG)</span>
                                            <div className="flex gap-2">
                                              <button 
                                                onClick={() => setEditingPromptId(editingPromptId === `${scene.id}-zh` ? null : `${scene.id}-zh`)}
                                                className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                                              >
                                                {editingPromptId === `${scene.id}-zh` ? <Save className="w-3.5 h-3.5 text-emerald-600" /> : <Edit3 className="w-3.5 h-3.5 text-emerald-600/60" />}
                                              </button>
                                              <button 
                                                onClick={() => copyToClipboard(scene.finalPrompt!.chinesePrompt, scene.id + '-zh')}
                                                className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                                              >
                                                {copied === scene.id + '-zh' ? <span className="text-[10px] font-bold text-emerald-600">Đã sao chép</span> : <Copy className="w-3.5 h-3.5 text-emerald-600/60" />}
                                              </button>
                                            </div>
                                          </div>
                                          {editingPromptId === `${scene.id}-zh` ? (
                                            <textarea 
                                              value={scene.finalPrompt.chinesePrompt}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                setScreenplay(prev => {
                                                  if (!prev) return prev;
                                                  return {
                                                    ...prev,
                                                    episodes: prev.episodes.map(e => e.id === ep.id ? {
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
                                              className="w-full bg-transparent border-none text-xs font-mono font-bold text-emerald-700 focus:ring-0 p-0 min-h-[80px]"
                                              autoFocus
                                            />
                                          ) : (
                                            <p className="text-xs font-mono font-bold text-emerald-700 leading-relaxed">{scene.finalPrompt.chinesePrompt}</p>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                            <button 
                            onClick={() => handleAddScene()}
                            className="w-full border-2 border-dashed border-slate-200 rounded-[2.5rem] p-12 flex flex-col items-center justify-center text-slate-400 hover:border-orange-400 hover:text-orange-600 transition-all bg-slate-50"
                          >
                            <Plus className="w-10 h-10 mb-4" />
                            <span className="text-[10px] font-black uppercase tracking-[0.4em]">Thêm cảnh quay mới</span>
                          </button>
                        </div>
                      </motion.div>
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

export default CinematicPromptModule;
