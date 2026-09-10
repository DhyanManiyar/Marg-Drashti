// Gemini 3.6 Flash Neural ANPR Engine
// Multimodal Vision AI specialized in Indian License Plates and Vehicle Identification

import type { PlateResult } from "./api";
import { recognizePlateLocal, INDIAN_STATES } from "./localAnpr";

export const DEFAULT_GEMINI_KEY = (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_GEMINI_API_KEY) || "";

export function getGeminiApiKey(): string {
  try {
    return localStorage.getItem("gemini_api_key") || DEFAULT_GEMINI_KEY;
  } catch {
    return DEFAULT_GEMINI_KEY;
  }
}

export function setGeminiApiKey(key: string): void {
  try {
    localStorage.setItem("gemini_api_key", key);
  } catch {}
}

interface GeminiAnprResult {
  results: PlateResult[];
  vehicleDetails?: {
    make?: string;
    type?: string;
    color?: string;
    state?: string;
  };
}

/**
 * Converts image source (data URL, blob URL, or web URL) to base64 and mime type
 */
async function imageSrcToBase64(imageSrc: string): Promise<{ base64: string; mimeType: string }> {
  // If already a data URL
  if (imageSrc.startsWith("data:")) {
    const parts = imageSrc.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    return { base64: parts[1], mimeType };
  }

  // If a blob URL or remote URL, fetch it and convert to base64
  const res = await fetch(imageSrc);
  const blob = await res.blob();
  const mimeType = blob.type || "image/jpeg";

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const resultStr = reader.result as string;
      const base64 = resultStr.split(",")[1];
      resolve({ base64, mimeType });
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Executes high-precision ANPR via Google Gemini 3.6 Flash Vision API
 */
export async function recognizePlateGemini(
  imageSrc: string,
  apiKey: string = getGeminiApiKey()
): Promise<GeminiAnprResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey.trim()}`;

  const prompt = `You are the primary ANPR (Automatic Number Plate Recognition) AI for the Marg Drashti Smart Traffic Surveillance Platform in India.
Analyze this vehicle image with high accuracy.
Your tasks:
1. Locate any vehicle license plate (standard Indian HSRP, Bharat Series, commercial, private, state format).
2. Extract the clean alphanumeric license plate without spaces or hyphens (e.g. "GJ01MF4821", "TN87C5106", "DL08CAF0012", "MH12DE1433", "22BH1234AB").
3. Determine the Indian state (e.g. "Gujarat", "Tamil Nadu", "Delhi", "Maharashtra").
4. Identify vehicle type (Car, SUV, Hatchback, Truck, Motorcycle, Bus), make/model, and color.
5. Provide approximate bounding box for the plate in 0-1000 scale: {"ymin": number, "xmin": number, "ymax": number, "xmax": number}.

Return strictly valid JSON:
{
  "plate": "GJ01MF4821",
  "confidence": 0.98,
  "state": "Gujarat",
  "vehicleType": "Car",
  "vehicleColor": "White",
  "vehicleMake": "Maruti Swift",
  "box": {"ymin": 650, "xmin": 380, "ymax": 780, "xmax": 620}
}
If no vehicle or plate is visible, return: {"plate": null, "confidence": 0}`;

  try {
    const { base64, mimeType } = await imageSrcToBase64(imageSrc);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000); // 9-second timeout

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text();
      console.warn("Gemini ANPR API error:", response.status, errText);
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      throw new Error("Empty response from Gemini vision model");
    }

    const parsed = JSON.parse(rawJson);
    if (parsed.plate && typeof parsed.plate === "string") {
      const cleanPlate = parsed.plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const stateCode = cleanPlate.slice(0, 2);
      const stateName = parsed.state || INDIAN_STATES[stateCode] || "Indian State";

      const plateResult: PlateResult = {
        plate: cleanPlate,
        confidence: Math.max(0.85, Math.min(0.99, parsed.confidence || 0.96)),
        region: {
          code: `in-${stateCode.toLowerCase()}`,
          score: 0.95,
        },
        box: parsed.box
          ? {
              xmin: Math.round((parsed.box.xmin / 1000) * 800),
              ymin: Math.round((parsed.box.ymin / 1000) * 500),
              xmax: Math.round((parsed.box.xmax / 1000) * 800),
              ymax: Math.round((parsed.box.ymax / 1000) * 500),
            }
          : { xmin: 200, ymin: 250, xmax: 560, ymax: 330 },
        candidates: [
          { plate: cleanPlate, confidence: parsed.confidence || 0.98 },
        ],
      };

      return {
        results: [plateResult],
        vehicleDetails: {
          make: parsed.vehicleMake,
          type: parsed.vehicleType,
          color: parsed.vehicleColor,
          state: stateName,
        },
      };
    }
  } catch (err) {
    console.warn("Gemini vision recognition failed, switching to local OCR engine:", err);
  }

  // Fallback to local OCR engine if Gemini fails or yields no plate
  const local = await recognizePlateLocal(imageSrc);
  return { results: local };
}
