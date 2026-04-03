
import { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from "@google/genai";

const STORAGE_KEY = 'koc_studio_api_keys_v2';

interface ApiKeyInfo {
  key: string;
  exhaustedUntil: number | null; // Timestamp
}

export const getStoredKeys = (): ApiKeyInfo[] => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];
  try {
    const keys: ApiKeyInfo[] = JSON.parse(saved);
    // Reset exhausted status if it's a new day
    const now = Date.now();
    let changed = false;
    const updatedKeys = keys.map(k => {
      if (k.exhaustedUntil && k.exhaustedUntil < now) {
        changed = true;
        return { ...k, exhaustedUntil: null };
      }
      return k;
    });
    if (changed) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedKeys));
    }
    return updatedKeys;
  } catch (e) {
    // Fallback for old format
    const oldKeys = saved.split('\n').map(k => k.trim()).filter(k => k.length > 0);
    return oldKeys.map(key => ({ key, exhaustedUntil: null }));
  }
};

export const saveStoredKeys = (keys: string[] | ApiKeyInfo[]) => {
  if (Array.isArray(keys) && typeof keys[0] === 'string') {
    const newKeys = (keys as string[]).map(key => ({ key, exhaustedUntil: null }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newKeys));
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }
};

export const markKeyExhausted = (key: string, isQuotaError: boolean = false) => {
  const keys = getStoredKeys();
  const now = new Date();
  
  let exhaustedUntil: number;
  if (isQuotaError) {
    // Set exhausted until end of today (midnight)
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    exhaustedUntil = tomorrow.getTime();
  } else {
    // For rate limits (429), just wait 1 minute
    exhaustedUntil = now.getTime() + (60 * 1000);
  }
  
  const updatedKeys = keys.map(k => {
    if (k.key === key) {
      return { ...k, exhaustedUntil };
    }
    return k;
  });
  saveStoredKeys(updatedKeys);
};

export const resetExhaustedKeys = () => {
  const keys = getStoredKeys();
  const updatedKeys = keys.map(k => ({ ...k, exhaustedUntil: null }));
  saveStoredKeys(updatedKeys);
};

export const getSelectedModel = (): string => {
  return localStorage.getItem('koc_studio_model') || 'gemini-3-flash-preview';
};

export const setSelectedModel = (model: string) => {
  localStorage.setItem('koc_studio_model', model);
};

export const getAiClient = (): { client: GoogleGenAI, key: string } => {
  const keys = getStoredKeys();
  const availableKey = keys.find(k => !k.exhaustedUntil);
  
  if (!availableKey) {
    if (keys.length > 0) {
      throw new Error('Tất cả API Key hiện tại đều đã hết lượt truy cập trong ngày hôm nay. Vui lòng thêm Key mới hoặc quay lại vào ngày mai.');
    }
    throw new Error('Không tìm thấy API Key. Vui lòng đăng nhập và nhập API Key.');
  }

  return { 
    client: new GoogleGenAI({ apiKey: availableKey.key }), 
    key: availableKey.key 
  };
};

// Helper function to call AI with automatic key rotation on 429 error
export async function callAi(params: GenerateContentParameters): Promise<GenerateContentResponse> {
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    const { client, key } = getAiClient();
    try {
      const response = await client.models.generateContent(params);
      return response;
    } catch (error: any) {
      const errorMessage = error?.message || "";
      // Check for 429 (Too Many Requests) or Quota Exceeded
      if (errorMessage.includes("429") || errorMessage.toLowerCase().includes("quota")) {
        const isQuota = errorMessage.toLowerCase().includes("quota");
        console.warn(`API Key exhausted (${isQuota ? 'Quota' : 'Rate Limit'}): ${key.substring(0, 8)}... Marking as exhausted and rotating.`);
        markKeyExhausted(key, isQuota);
        attempts++;
        continue;
      }
      throw error;
    }
  }
  throw new Error("Tất cả API Key đã hết lượt truy cập. Vui lòng thêm Key mới.");
}
