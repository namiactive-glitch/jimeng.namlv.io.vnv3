import React, { useState } from 'react';
import { Copy, Check, Edit3, Save } from 'lucide-react';
import { CinematicPrompt } from '../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PromptEditorProps {
  prompt: CinematicPrompt;
  onUpdate: (updated: CinematicPrompt) => void;
  sceneId: string;
}

const PromptEditor: React.FC<PromptEditorProps> = ({ prompt, onUpdate, sceneId }) => {
  const [editingField, setEditingField] = useState<'prompt' | 'translation' | 'chinesePrompt' | null>(null);
  const [copiedField, setCopiedField] = useState<'prompt' | 'translation' | 'chinesePrompt' | null>(null);

  const handleCopy = (text: string, field: 'prompt' | 'translation' | 'chinesePrompt') => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleFieldUpdate = (field: keyof CinematicPrompt, value: string) => {
    onUpdate({ ...prompt, [field]: value });
  };

  const renderField = (label: string, field: 'prompt' | 'translation' | 'chinesePrompt', value: string, isTechnical: boolean = false) => {
    const isEditing = editingField === field;
    const isCopied = copiedField === field;

    return (
      <div className={cn(
        "space-y-3 p-5 rounded-2xl border transition-all shadow-sm",
        isTechnical ? "bg-emerald-50 border-emerald-100" : "bg-white border-slate-100"
      )}>
        <div className="flex justify-between items-center">
          <span className={cn(
            "text-[10px] font-black uppercase tracking-widest",
            isTechnical ? "text-emerald-600" : "text-slate-400"
          )}>{label}</span>
          <div className="flex gap-2">
            <button 
              onClick={() => setEditingField(isEditing ? null : field)}
              className="p-2 hover:bg-white/50 rounded-lg transition-colors"
            >
              {isEditing ? <Save className="w-3.5 h-3.5 text-emerald-600" /> : <Edit3 className="w-3.5 h-3.5 text-slate-300" />}
            </button>
            <button 
              onClick={() => handleCopy(value, field)}
              className="p-2 hover:bg-white/50 rounded-lg transition-colors"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-300" />}
            </button>
          </div>
        </div>
        
        {isEditing ? (
          <textarea 
            value={value}
            onChange={(e) => handleFieldUpdate(field, e.target.value)}
            className={cn(
              "w-full p-4 bg-white/80 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 outline-none min-h-[100px] leading-relaxed",
              isTechnical && "font-mono font-bold text-emerald-700"
            )}
          />
        ) : (
          <div className={cn(
            "text-xs leading-relaxed whitespace-pre-wrap",
            isTechnical ? "font-mono font-bold text-emerald-700" : "text-slate-700"
          )}>
            {value}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {renderField("Bản dịch Tiếng Việt", "translation", prompt.translation)}
      {renderField("Prompt Tiếng Anh (Technical)", "prompt", prompt.prompt, true)}
      {renderField("Prompt Tiếng Trung", "chinesePrompt", prompt.chinesePrompt, true)}
    </div>
  );
};

export default PromptEditor;
