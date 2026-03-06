import { GoogleGenAI, Type, Modality } from "@google/genai";

// Helper to get a fresh AI instance with the latest API key
function getAI() {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
}

export interface Comment {
  id: string;
  user: string;
  text: string;
  timestamp: string;
  isVerified?: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  timestamp: string;
  category: string;
  isBreaking?: boolean;
  likes?: number;
  comments?: Comment[];
}

// Simple in-memory cache
const cache: { [key: string]: { data: any; timestamp: number } } = {};
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

function getCachedData(key: string) {
  const cached = cache[key];
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  return null;
}

function setCachedData(key: string, data: any) {
  cache[key] = { data, timestamp: Date.now() };
}

export async function fetchBreakingNews(query: string = "أحدث الأخبار العاجلة في العالم"): Promise<NewsItem[]> {
  const cacheKey = `news_${query}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Switched to flash for better rate limits
      contents: `ابحث عن أحدث وأهم الأخبار العاجلة والحقيقية المتعلقة بـ: ${query}. 
      يجب أن تكون الأخبار من مصادر موثوقة وحديثة جداً (اليوم). 
      قم بتوفير قائمة من 8 أخبار متنوعة. 
      يجب أن تكون الاستجابة بصيغة JSON فقط.`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              source: { type: Type.STRING },
              url: { type: Type.STRING },
              timestamp: { type: Type.STRING },
              category: { type: Type.STRING },
              isBreaking: { type: Type.BOOLEAN }
            },
            required: ["title", "summary", "source", "url", "timestamp", "category"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    const data = JSON.parse(text) as NewsItem[];
    setCachedData(cacheKey, data);
    return data;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      console.error("Gemini API Quota Exceeded. Using cached data if available.");
      return cache[cacheKey]?.data || [];
    }
    console.error("Error fetching news:", error);
    return [];
  }
}

export async function fetchWeather(lat: number, lon: number) {
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
    const data = await response.json();
    return data.current_weather;
  } catch (error) {
    console.error("Error fetching weather:", error);
    return null;
  }
}

export async function getSmartSummary(content: string): Promise<string> {
  const cacheKey = `summary_${content.slice(0, 50)}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Switched to flash
      contents: `لخص الخبر التالي بأسلوب احترافي ومختصر جداً في 3 نقاط أساسية: ${content}`,
    });
    const text = response.text || "تعذر الحصول على ملخص.";
    setCachedData(cacheKey, text);
    return text;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      return cache[cacheKey]?.data || "تم تجاوز حد الاستخدام. حاول لاحقاً.";
    }
    console.error("Error summarizing:", error);
    return "خطأ في التلخيص.";
  }
}

export async function generateNewsImage(title: string): Promise<string | null> {
  try {
    // Check if key is selected for Veo/Nano Banana Pro
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      const hasKey = await (window as any).aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await (window as any).aistudio.openSelectKey();
        // After opening, we proceed. The platform will inject the key.
      }
    }

    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [
          {
            text: `صورة واقعية واحترافية تعبر عن الخبر التالي بأسلوب سينمائي: ${title}`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "1K"
        }
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error: any) {
    const errorMessage = error.message || "";
    const isPermissionError = errorMessage.includes('403') || 
                             errorMessage.includes('PERMISSION_DENIED') || 
                             errorMessage.includes('Requested entity was not found');

    if (isPermissionError) {
      console.error("Permission Denied for Image Generation. Please ensure you have a paid API key selected.");
      // Reset key selection if permission denied or not found
      if (typeof window !== 'undefined' && (window as any).aistudio) {
        await (window as any).aistudio.openSelectKey();
      }
    }
    console.error("Error generating image:", error);
    return null;
  }
}

export async function checkNewsForAlerts(keyword: string): Promise<NewsItem[]> {
  const cacheKey = `alert_${keyword}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `ابحث عن أحدث الأخبار العاجلة جداً المتعلقة بـ: ${keyword}. 
      يجب أن تكون الأخبار حديثة جداً (خلال الساعات القليلة الماضية). 
      قم بتوفير قائمة من 3 أخبار فقط. 
      يجب أن تكون الاستجابة بصيغة JSON فقط.`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              source: { type: Type.STRING },
              url: { type: Type.STRING },
              timestamp: { type: Type.STRING },
              category: { type: Type.STRING },
              isBreaking: { type: Type.BOOLEAN }
            },
            required: ["title", "summary", "source", "url", "timestamp", "category"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    const data = JSON.parse(text) as NewsItem[];
    setCachedData(cacheKey, data);
    return data;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      return cache[cacheKey]?.data || [];
    }
    console.error("Error checking alerts:", error);
    return [];
  }
}

export async function refineSearchQuery(query: string): Promise<string> {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: `حول استعلام البحث التالي إلى استعلام بحث احترافي وشامل باللغة العربية والإنجليزية للحصول على أفضل نتائج إخبارية: ${query}. 
      أريد الاستعلام النهائي فقط بدون أي شرح.`,
    });
    return response.text || query;
  } catch (error) {
    console.error("Error refining query:", error);
    return query;
  }
}

export async function factCheckNews(title: string, summary: string): Promise<{ status: 'verified' | 'unverified' | 'fake', explanation: string }> {
  const cacheKey = `factcheck_${title.slice(0, 50)}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Switched to flash
      contents: `قم بالتحقق من صحة الخبر التالي باستخدام البحث:
      العنوان: ${title}
      الملخص: ${summary}
      
      أجب بصيغة JSON فقط تحتوي على:
      1. status: (verified أو unverified أو fake)
      2. explanation: شرح مختصر جداً للنتيجة باللغة العربية.`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: { type: Type.STRING, enum: ['verified', 'unverified', 'fake'] },
            explanation: { type: Type.STRING }
          },
          required: ["status", "explanation"]
        }
      }
    });

    const text = response.text;
    if (!text) return { status: 'unverified', explanation: 'تعذر التحقق حالياً.' };
    const data = JSON.parse(text);
    setCachedData(cacheKey, data);
    return data;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      return cache[cacheKey]?.data || { status: 'unverified', explanation: 'تم تجاوز حد الاستخدام. حاول لاحقاً.' };
    }
    console.error("Error fact checking:", error);
    return { status: 'unverified', explanation: 'خطأ في عملية التحقق.' };
  }
}

export async function getDailyDigest(): Promise<string> {
  const cacheKey = 'daily_digest';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Switched to flash
      contents: `قم بعمل موجز إخباري عالمي سريع لأهم 5 أحداث جارية اليوم. 
      اجعل الأسلوب مشوقاً ومختصراً جداً. 
      استخدم البحث للتأكد من حداثة المعلومات.`,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });
    const text = response.text || "لا يوجد موجز متاح حالياً.";
    setCachedData(cacheKey, text);
    return text;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      return cache[cacheKey]?.data || "تم تجاوز حد الاستخدام. حاول لاحقاً.";
    }
    console.error("Error getting digest:", error);
    return "خطأ في جلب الموجز.";
  }
}

export interface DeepAnalysis {
  context: string;
  credibility: string;
  futureOutlook: string;
}

export async function analyzeNewsDeeply(title: string, summary: string): Promise<DeepAnalysis | null> {
  const cacheKey = `analysis_${title.slice(0, 50)}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    // Check if key is selected for Pro models
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      const hasKey = await (window as any).aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await (window as any).aistudio.openSelectKey();
      }
    }

    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Switched to flash
      contents: `قم بإجراء تحليل عميق وذكي للخبر التالي:
      العنوان: ${title}
      الملخص: ${summary}
      
      أريد التحليل بصيغة JSON تحتوي على:
      1. context: سياق تاريخي أو خلفية عن الموضوع (باللغة العربية).
      2. credibility: تحليل لمصداقية الخبر والمصادر (باللغة العربية).
      3. futureOutlook: توقعات مستقبلية أو ما يجب مراقبته لاحقاً (باللغة العربية).
      
      استخدم البحث للحصول على أدق المعلومات.`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            context: { type: Type.STRING },
            credibility: { type: Type.STRING },
            futureOutlook: { type: Type.STRING }
          },
          required: ["context", "credibility", "futureOutlook"]
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    const data = JSON.parse(text) as DeepAnalysis;
    setCachedData(cacheKey, data);
    return data;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      return cache[cacheKey]?.data || null;
    }
    const errorMessage = error.message || "";
    if (errorMessage.includes('403') || errorMessage.includes('PERMISSION_DENIED')) {
      if (typeof window !== 'undefined' && (window as any).aistudio) {
        await (window as any).aistudio.openSelectKey();
      }
    }
    console.error("Error in deep analysis:", error);
    return null;
  }
}

export async function generateSpeech(text: string): Promise<string | null> {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `اقرأ الخبر التالي بوضوح وهدوء: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error("Error generating speech:", error);
    return null;
  }
}
