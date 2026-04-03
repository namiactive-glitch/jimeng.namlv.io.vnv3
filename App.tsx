
import React, { useState, useEffect } from 'react';
import { Cpu, Settings, X, Save, AlertCircle } from 'lucide-react';
import CinematicPromptModule from './modules/CinematicPromptModule';
import StoryStudioModule from './modules/StoryStudioModule';
import SeriesDirectorModule from './modules/SeriesDirectorModule';
import FashionAiModule from './modules/FashionAiModule';
import VideoAnalysisModule from './modules/VideoAnalysisModule';
import SalesAiModule from './modules/SalesAiModule';
import ErrorBoundary from './components/ErrorBoundary';
import { Zap, Library, Shirt, Video, ShoppingBag } from 'lucide-react';
import { loadState, saveState } from './services/persistenceService';
import { getStoredKeys, saveStoredKeys, resetExhaustedKeys, getSelectedModel, setSelectedModel } from './services/keyService';
import { motion, AnimatePresence } from 'framer-motion';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'single' | 'series' | 'story' | 'fashion' | 'video-copy' | 'sales'>(() => {
    const saved = loadState<'single' | 'series' | 'story' | 'fashion' | 'video-copy' | 'sales'>('activeTab', 'single');
    console.log('activeTab initial:', saved);
    return saved;
  });

  useEffect(() => {
    console.log('activeTab changed:', activeTab);
    saveState('activeTab', activeTab);
  }, [activeTab]);
  const [showApiModal, setShowApiModal] = useState(false);
  const [tempKeys, setTempKeys] = useState('');
  const [selectedModel, setLocalSelectedModel] = useState(getSelectedModel());

  useEffect(() => {
    saveState('activeTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    const keys = getStoredKeys();
    if (keys.length === 0) {
      setShowApiModal(true);
    }
  }, []);

  const openApiModal = () => {
    const keys = getStoredKeys();
    setTempKeys(keys.map(k => k.key).join('\n'));
    setShowApiModal(true);
  };

  const handleSaveKeys = () => {
    const keysArray = tempKeys.split('\n').map(k => k.trim()).filter(k => k.length > 0);
    saveStoredKeys(keysArray);
    setSelectedModel(selectedModel);
    setShowApiModal(false);
  };

  const handleResetKeys = () => {
    resetExhaustedKeys();
    const keys = getStoredKeys();
    setTempKeys(keys.map(k => k.key).join('\n'));
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 font-sans selection:bg-orange-500 selection:text-white flex flex-col lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-72 lg:min-h-screen bg-white border-b lg:border-b-0 lg:border-r border-slate-200 z-50 flex flex-col lg:sticky lg:top-0 shadow-sm">
          <div className="p-6 flex flex-col h-full">
            {/* Logo Area - Simplified */}
            <div className="flex items-center gap-3 mb-10">
              <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(249,115,22,0.3)] shrink-0">
                <Cpu className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-slate-900 font-serif text-xl font-bold tracking-tight">
                  NAM <span className="text-orange-600 italic">AI</span>
                </span>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex flex-col gap-3 flex-1">
              <button 
                onClick={openApiModal}
                className="w-full px-6 py-4 rounded-2xl text-[10px] font-black text-orange-600 uppercase tracking-widest bg-orange-50 border border-orange-100 hover:bg-orange-600 hover:text-white transition-all flex items-center gap-3 mb-2"
              >
                <Settings className="w-4 h-4" />
                Quản lý API Key
              </button>

              <button 
                onClick={() => setActiveTab('single')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'single' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <Zap className="w-4 h-4" />
                Phim Hành Động
              </button>
              <button 
                onClick={() => setActiveTab('story')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'story' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <Library className="w-4 h-4" />
                Đa chủ đề
              </button>
              <button 
                onClick={() => setActiveTab('series')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'series' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <Video className="w-4 h-4" />
                Phim Bộ
              </button>
              <button 
                onClick={() => setActiveTab('fashion')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'fashion' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <Shirt className="w-4 h-4" />
                AI Thời Trang
              </button>
              <button 
                onClick={() => setActiveTab('video-copy')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'video-copy' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <Video className="w-4 h-4" />
                Sao Chép Video
              </button>
              <button 
                onClick={() => setActiveTab('sales')}
                className={`w-full px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${activeTab === 'sales' ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100'}`}
              >
                <ShoppingBag className="w-4 h-4" />
                AI Bán Hàng
              </button>
            </nav>

            {/* Bottom Sidebar Actions */}
            <div className="mt-auto pt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Model AI Hiện Tại</label>
                <select 
                  value={selectedModel}
                  onChange={(e) => {
                    const m = e.target.value;
                    setLocalSelectedModel(m);
                    setSelectedModel(m);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[10px] font-bold text-slate-600 focus:border-orange-500/50 outline-none cursor-pointer"
                >
                  <option value="gemini-3-flash-preview">Gemini 3 Flash</option>
                  <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro</option>
                  <option value="gemini-3.1-flash-lite-preview">Gemini 3.1 Flash Lite</option>
                </select>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="text-[8px] font-medium text-slate-400 uppercase tracking-widest leading-relaxed">
                  © 2026 NAM AI<br />
                  Phiên bản Cao cấp
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 relative min-h-screen pb-10">
          {/* Subtle background glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-[500px] bg-orange-500/5 blur-[120px] -z-10 pointer-events-none" />
          
          <div className="p-4 lg:p-8">
            {activeTab === 'single' && <CinematicPromptModule />}
            {activeTab === 'story' && <StoryStudioModule />}
            {activeTab === 'series' && <SeriesDirectorModule />}
            {activeTab === 'fashion' && <FashionAiModule />}
            {activeTab === 'video-copy' && <VideoAnalysisModule />}
            {activeTab === 'sales' && <SalesAiModule />}
          </div>
        </main>

        {/* API Management Modal */}
        <AnimatePresence>
          {showApiModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowApiModal(false)}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="w-full max-w-lg bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl z-10"
              >
                <div className="p-8">
                  <div className="flex justify-between items-center mb-8">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-orange-600 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(249,115,22,0.3)]">
                        <Settings className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h2 className="text-xl font-serif font-bold text-slate-900 tracking-tight">Quản lý API Key</h2>
                        <p className="text-[10px] font-black text-orange-600 uppercase tracking-[0.2em]">Tối ưu hóa hiệu suất AI</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setShowApiModal(false)}
                      className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-all"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-6">
                    <div className="p-4 bg-orange-50 border border-orange-100 rounded-2xl flex items-start gap-4">
                      <AlertCircle className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                      <div className="text-[11px] text-slate-600 leading-relaxed">
                        Cấu hình <span className="text-orange-600 font-bold italic">API Key</span> và <span className="text-orange-600 font-bold italic">Model AI</span> để tối ưu hóa hiệu suất. Hệ thống sẽ tự động chuyển sang Key dự phòng nếu Key hiện tại hết lượt.
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest ml-1">Chọn Model AI</label>
                      <select 
                        value={selectedModel}
                        onChange={(e) => setLocalSelectedModel(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-900 focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="gemini-3-flash-preview">Gemini 3 Flash (Nhanh & Tiết kiệm)</option>
                        <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Thông minh & Chuyên sâu)</option>
                        <option value="gemini-3.1-flash-lite-preview">Gemini 3.1 Flash Lite (Siêu nhanh)</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center ml-1">
                        <label className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Danh sách API Key</label>
                        <button 
                          onClick={handleResetKeys}
                          className="text-[10px] font-bold text-slate-400 hover:text-orange-600 transition-all uppercase tracking-widest"
                        >
                          Khôi phục tất cả Key
                        </button>
                      </div>
                      <textarea 
                        value={tempKeys}
                        onChange={(e) => setTempKeys(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-5 text-xs text-slate-900 font-mono min-h-[200px] focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all outline-none leading-relaxed"
                        placeholder="Dán các API Key của bạn vào đây, mỗi dòng một Key..."
                      />
                    </div>

                    <button 
                      onClick={handleSaveKeys}
                      className="w-full py-4 bg-orange-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-orange-500 transition-all shadow-[0_10px_20px_rgba(249,115,22,0.2)]"
                    >
                      <Save className="w-4 h-4" />
                      Lưu cấu hình API
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </ErrorBoundary>
  );
};

export default App;
