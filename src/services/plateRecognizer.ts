// PlateRecognizer.com API — https://platerecognizer.com/
// Free tier: 2500 recognitions/month. Get key at app.platerecognizer.com

export interface PlateResult {
  plate: string;
  confidence: number;
  region: { code: string; score: number } | null;
  box: { xmin: number; ymin: number; xmax: number; ymax: number };
  candidates: { plate: string; confidence: number }[];
}

export interface RecognitionResponse {
  results: PlateResult[];
  timestamp: string;
  filename: string;
  camera_id: string | null;
  processing_time: number;
}

export type RecognitionSource =
  | { type: "file"; file: File }
  | { type: "url"; url: string };

export async function recognizePlate(
  source: RecognitionSource,
  apiKey: string
): Promise<RecognitionResponse> {
  const formData = new FormData();

  if (source.type === "file") {
    formData.append("upload", source.file);
  } else {
    formData.append("upload_url", source.url);
  }

  // Hint to focus on Indian plates — improves accuracy
  formData.append("regions", "in");
  formData.append("config", JSON.stringify({ mode: "fast" }));

  const res = await fetch("https://api.platerecognizer.com/v1/plate-reader/", {
    method: "POST",
    headers: { Authorization: `Token ${apiKey}` },
    body: formData,
  });

  if (res.status === 401) {
    throw new Error("Invalid API key. Get a free key at app.platerecognizer.com");
  }
  if (res.status === 429) {
    throw new Error("API rate limit reached. Free tier: 2500 recognitions/month.");
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`PlateRecognizer error ${res.status}: ${body}`);
  }

  return res.json();
}

// Demo-mode simulation when no API key is provided
const DEMO_PLATES = [
  "GJ01MF4821", "DL8CAF0012", "GJ02CD7743", "TN10AZ5521",
  "GJ01AB3441", "MH14XX9901", "GJ27EF5512",
];

export function simulateRecognition(filename: string): RecognitionResponse {
  const plate = DEMO_PLATES[Math.floor(Math.random() * DEMO_PLATES.length)];
  const confidence = 0.88 + Math.random() * 0.1;
  return {
    results: [
      {
        plate,
        confidence,
        region: { code: "in-gj", score: 0.82 },
        box: { xmin: 120, ymin: 200, xmax: 340, ymax: 260 },
        candidates: [
          { plate, confidence },
          { plate: plate.slice(0, -1) + "X", confidence: confidence - 0.12 },
        ],
      },
    ],
    timestamp: new Date().toISOString(),
    filename,
    camera_id: null,
    processing_time: 142 + Math.floor(Math.random() * 200),
  };
}
