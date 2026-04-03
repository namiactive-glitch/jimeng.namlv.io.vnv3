import React, { useState } from 'react';
import { 
  ShoppingBag, 
  Settings, 
  Sparkles, 
  Zap, 
  ArrowLeft, 
  ChevronRight, 
  RefreshCw,
  Check,
  Download,
  Film,
  Package,
  Target,
  FileText,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Type, ThinkingLevel } from "@google/genai";
import { getAiClient, callAi, getSelectedModel } from '../services/keyService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import PromptEditor from '../components/PromptEditor';
import { CinematicPrompt } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SALES_STYLES = [
  { id: 'review', label: 'Đánh giá sản phẩm', description: 'Phân tích chi tiết ưu nhược điểm, trải nghiệm thực tế' },
  { id: 'unboxing', label: 'Mở hộp (Unboxing)', description: 'Cảm giác hồi hộp khi bóc tem, khám phá phụ kiện' },
  { id: 'storytelling', label: 'Kể chuyện (Storytelling)', description: 'Lồng ghép sản phẩm vào một câu chuyện cảm động hoặc hài hước' },
  { id: 'comparison', label: 'So sánh (Comparison)', description: 'Làm nổi bật sự khác biệt vượt trội so với đối thủ' },
  { id: 'problem_solution', label: 'Vấn đề & Giải pháp', description: 'Nêu bật nỗi đau của khách hàng và cách sản phẩm giải quyết' },
  { id: 'cinematic_commercial', label: 'Quảng cáo điện ảnh', description: 'Hình ảnh nghệ thuật, ánh sáng lung linh, đẳng cấp' },
  { id: 'lifestyle', label: 'Phong cách sống', description: 'Sản phẩm trong bối cảnh sử dụng hàng ngày tự nhiên' },
  { id: 'asmr', label: 'ASMR Sales', description: 'Tập trung vào âm thanh và chi tiết cận cảnh kích thích giác quan' }
];

const SalesAiModule: React.FC = () => {
  const [step, setStep] = useState(1);
  const [productInfo, setProductInfo] = useState({
    name: '',
    features: '',
    style: 'problem_solution'
  });
  const [duration, setDuration] = useState(60);
  const [generatedPrompts, setGeneratedPrompts] = useState<CinematicPrompt[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleGenerate = async (retryCount = 0) => {
    if (!productInfo.name || !productInfo.features) {
      setError("Vui lòng nhập tên sản phẩm và các tính năng nổi bật.");
      return;
    }

    setLoading(true);
    setError(null);

    const selectedStyle = SALES_STYLES.find(s => s.id === productInfo.style);
    const numScenes = Math.max(3, Math.floor(duration / 12));

    const systemPrompt = `
      BẠN LÀ CHUYÊN GIA MARKETING VÀ ĐẠO DIỄN QUẢNG CÁO ĐẲNG CẤP THẾ GIỚI.
      NHIỆM VỤ: Tạo ra ${numScenes} phân cảnh chi tiết cho video quảng cáo sản phẩm "${productInfo.name}".
      
      THÔNG TIN SẢN PHẨM:
      - Tên: ${productInfo.name}
      - Tính năng nổi bật: ${productInfo.features}
      - Phong cách video: ${selectedStyle?.label}
      
      YÊU CẦU NGHIÊM NGẶT:
      1. Mỗi phân cảnh dài đúng 12 giây.
      2. Tập trung vào việc làm nổi bật giá trị sản phẩm thông qua hình ảnh điện ảnh.
      3. Cấu trúc mỗi prompt phải bao gồm: Location, Time, Style, Costume, Action (0-3s, 3-6s, 6-9s, 9-12s).
      4. TÊN NHÂN VẬT: Luôn sử dụng tên "NGỌC" cho nhân vật chính. TUYỆT ĐỐI KHÔNG sử dụng đại từ "cô ấy" (she/her) trong cả Tiếng Anh và Tiếng Việt.
      5. TRANG PHỤC: Luôn sử dụng "Trang phục : Giữ nguyên trang phục cameo" trong bản dịch Tiếng Việt.
      6. CHI TIẾT HÀNH ĐỘNG: Mô tả cực kỳ chi tiết các cử chỉ nhỏ (micro-movements), biểu cảm gương mặt (ánh mắt, nụ cười), cách bàn tay chạm vào sản phẩm, và các phản ứng vật lý sinh động. Hành động phải mượt mà, chuyên nghiệp và có tính thẩm mỹ cao. Cảnh quay của nhân vật cần mô tả chi tiết hơn nữa về biểu cảm và tương tác vật lý với môi trường.
      7. Giữ nguyên tên sản phẩm và các thuật ngữ chuyên môn trong bản dịch.
      8. Không có lời thoại, chỉ có hành động và biểu cảm.
      9. TUYỆT ĐỐI KHÔNG sử dụng cụm từ "black pants and white sneakers" trong bất kỳ prompt nào.
      
      VÍ DỤ VỀ BỐI CẢNH VÀ THỜI GIAN (NẾU PHÙ HỢP):
      - Thay vì "Bên trong một quán gà rán ZAZA hiện đại, trang trí tông màu cam rực rỡ với ánh đèn neon", hãy dùng: "Bên trong quán gà rán ZAZA hiện tại, tone màu cam."
      - Thay vì "Buổi trưa nắng gắt chiếu qua cửa kính của quán", hãy dùng: "Buổi Trưa"
      
      DỊCH THUẬT TIẾNG VIỆT (translation): Phải tuân thủ cấu trúc:
      "Vị trí: [Location]. Thời gian: [Time]. Phong cách: [Style]. Trang phục : Giữ nguyên trang phục cameo. [Mô tả hành động chi tiết]"

      Trả về định dạng JSON mảng 'data' chứa 'prompt' (Tiếng Anh), 'translation' (Tiếng Việt), 'chinesePrompt' (Tiếng Trung).
    `;

    try {
      const response = await callAi({
        model: getSelectedModel(),
        contents: [{ parts: [{ text: `Hãy tạo kịch bản quảng cáo điện ảnh chi tiết cho sản phẩm "${productInfo.name}". Tập trung vào các hành động đặc tả của nhân vật NGỌC khi tương tác với sản phẩm, thể hiện sự sang trọng và tính năng vượt trội của sản phẩm thông qua các cử chỉ và biểu cảm tinh tế.` }] }],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              data: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    chinesePrompt: { type: Type.STRING }
                  },
                  required: ["prompt", "translation", "chinesePrompt"]
                }
              }
            },
            required: ["data"]
          }
        }
      });

      const result = JSON.parse(response.text || '{"data":[]}');
      if (result.data && result.data.length > 0) {
        setGeneratedPrompts(result.data);
        setStep(2);
      } else {
        throw new Error("Không nhận được kịch bản từ AI.");
      }
    } catch (err) {
      console.error(err);
      if (retryCount < 2) {
        setTimeout(() => handleGenerate(retryCount + 1), 1000);
      } else {
        setError("Không thể kết nối với AI. Vui lòng kiểm tra API Key hoặc thử lại sau.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePrompt = (index: number, updated: CinematicPrompt) => {
    const newPrompts = [...generatedPrompts];
    newPrompts[index] = updated;

    // Auto-sync logic if editing the first scene
    if (index === 0) {
      const viText = updated.translation;
      // Regex to extract metadata from Vietnamese translation
      // Expected format: Vị trí: [Loc]. Thời gian: [Time]. Phong cách: [Style]. Trang phục : [Costume]. [Action]
      const metaRegex = /^Vị trí:\s*(.*?)\.\s*Thời gian:\s*(.*?)\.\s*Phong cách:\s*(.*?)\.\s*Trang phục\s*:\s*(.*?)\.\s*(.*)$/s;
      const match = viText.match(metaRegex);

      if (match) {
        const [, loc, time, style, costume, action] = match;
        
        // Sync to all other scenes
        for (let i = 1; i < newPrompts.length; i++) {
          const otherVi = newPrompts[i].translation;
          const otherMatch = otherVi.match(metaRegex);
          
          if (otherMatch) {
            const [, , , , , otherAction] = otherMatch;
            newPrompts[i] = {
              ...newPrompts[i],
              translation: `Vị trí: ${loc}. Thời gian: ${time}. Phong cách: ${style}. Trang phục : ${costume}. ${otherAction}`
            };
          } else {
            // Fallback if the structure is slightly different but we still want to prepend/replace metadata
            // This is less reliable but helps if AI deviates slightly
            newPrompts[i] = {
              ...newPrompts[i],
              translation: `Vị trí: ${loc}. Thời gian: ${time}. Phong cách: ${style}. Trang phục : ${costume}. ${otherVi.split('. ').slice(4).join('. ')}`
            };
          }
        }
        setSyncMessage("Đã đồng bộ xong");
        setTimeout(() => setSyncMessage(null), 3000);
      }
    }

    setGeneratedPrompts(newPrompts);
  };

  const handleDownloadAll = () => {
    if (generatedPrompts.length === 0) return;
    
    const content = generatedPrompts.map((p, i) => {
      return `--- PHÂN CẢNH ${i + 1} ---\n` +
             `PROMPT (TIẾNG ANH):\n${p.prompt}\n\n` +
             `DỊCH (TIẾNG VIỆT):\n${p.translation}\n\n` +
             `PROMPT (TIẾNG TRUNG):\n${p.chinesePrompt}\n\n` +
             `--------------------------\n\n`;
    }).join('\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-ai-prompts-${new Date().getTime()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setStep(1);
    setGeneratedPrompts([]);
    setError(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-orange-600 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(249,115,22,0.3)]">
              <ShoppingBag className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">AI BÁN HÀNG</h1>
              <p className="text-[10px] font-black text-orange-600 uppercase tracking-[0.2em]">Kịch bản Video Quảng cáo Đỉnh cao</p>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
          {[1, 2].map((s) => (
            <div 
              key={s}
              className={cn(
                "px-4 py-2 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                step === s ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-slate-400"
              )}
            >
              <span className="w-5 h-5 rounded-lg bg-white/20 flex items-center justify-center">{s}</span>
              {s === 1 ? 'Thông tin sản phẩm' : 'Kịch bản chi tiết'}
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div 
            key="step1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left: Product Info */}
            <div className="lg:col-span-7 space-y-6">
              <section className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center gap-3 mb-2">
                  <Package className="w-5 h-5 text-orange-600" />
                  <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Thông tin sản phẩm</h2>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tên sản phẩm</label>
                    <input 
                      type="text"
                      value={productInfo.name}
                      onChange={(e) => setProductInfo({...productInfo, name: e.target.value})}
                      placeholder="Ví dụ: iPhone 15 Pro Max"
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tính năng nổi bật</label>
                  <textarea 
                    value={productInfo.features}
                    onChange={(e) => setProductInfo({...productInfo, features: e.target.value})}
                    placeholder="Mô tả các điểm mạnh nhất của sản phẩm..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-medium min-h-[100px] focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all outline-none"
                  />
                </div>
              </section>
            </div>

            {/* Right: Style & Duration */}
            <div className="lg:col-span-5 space-y-6">
              <section className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center gap-3 mb-2">
                  <Target className="w-5 h-5 text-orange-600" />
                  <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Phong cách & Thời lượng</h2>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Chọn phong cách bán hàng</label>
                  <div className="grid grid-cols-1 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {SALES_STYLES.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setProductInfo({...productInfo, style: s.id})}
                        className={cn(
                          "p-4 text-left rounded-2xl border transition-all flex flex-col gap-1",
                          productInfo.style === s.id ? 'border-orange-500 bg-orange-50 shadow-sm' : 'border-slate-100 hover:border-slate-200 bg-slate-50/50'
                        )}
                      >
                        <span className={cn("text-xs font-black", productInfo.style === s.id ? 'text-orange-700' : 'text-slate-700')}>{s.label}</span>
                        <span className="text-[10px] text-slate-500 leading-relaxed">{s.description}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Thời lượng Video</label>
                    <span className="text-xl font-black text-orange-600">{duration}s</span>
                  </div>
                  <input 
                    type="range"
                    min="12"
                    max="120"
                    step="12"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-orange-600"
                  />
                  <div className="flex justify-between mt-2">
                    <span className="text-[8px] font-bold text-slate-400">12s</span>
                    <span className="text-[8px] font-bold text-slate-400">120s</span>
                  </div>
                </div>

                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-[10px] font-bold">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <button
                  onClick={() => handleGenerate()}
                  disabled={loading}
                  className={cn(
                    "w-full py-5 rounded-2xl font-black text-xs flex items-center justify-center gap-3 transition-all shadow-xl uppercase tracking-[0.2em]",
                    loading ? 'bg-slate-100 text-slate-300 cursor-not-allowed' : 'bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98]'
                  )}
                >
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5 text-yellow-400 fill-yellow-400" />}
                  {loading ? 'Đang phân tích...' : 'BẮT ĐẦU TẠO KỊCH BẢN'}
                </button>
              </section>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="bg-orange-600 p-3 rounded-2xl shadow-lg shadow-orange-600/20">
                    <Film className="text-white w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">Kịch bản chi tiết</h2>
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">
                      Sản phẩm: {productInfo.name} | Phong cách: {SALES_STYLES.find(s => s.id === productInfo.style)?.label}
                    </p>
                    {syncMessage && (
                      <motion.p 
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-1"
                      >
                        {syncMessage}
                      </motion.p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleDownloadAll}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl font-bold text-[10px] hover:bg-green-700 transition-all shadow-lg shadow-green-600/20 uppercase tracking-widest"
                  >
                    <Download className="w-4 h-4" />
                    Tải xuống
                  </button>
                  <button 
                    onClick={reset}
                    className="p-3 hover:bg-slate-100 rounded-2xl transition-colors border border-slate-200 text-slate-600"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="space-y-8">
                {generatedPrompts.map((item, index) => (
                  <article key={index} className="bg-slate-50/50 rounded-3xl border border-slate-200 overflow-hidden">
                    <div className="bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-slate-900 rounded-xl flex items-center justify-center text-white text-[10px] font-black shadow-lg shadow-slate-900/20">
                          {index + 1}
                        </div>
                        <span className="text-slate-800 text-[10px] font-black uppercase tracking-widest">Phân cảnh {index + 1} (12s)</span>
                      </div>
                    </div>
                    
                    <div className="p-6">
                      <PromptEditor 
                        prompt={item} 
                        onUpdate={(updated) => handleUpdatePrompt(index, updated)} 
                        sceneId={`sales-scene-${index}`}
                      />
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-12 flex justify-center">
                <button
                  onClick={reset}
                  className="px-12 py-5 rounded-2xl font-black text-xs flex items-center justify-center gap-3 transition-all border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-[0.98] uppercase tracking-widest"
                >
                  <ArrowLeft className="w-5 h-5" />
                  TẠO KỊCH BẢN MỚI
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SalesAiModule;
