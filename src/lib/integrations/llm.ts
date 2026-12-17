import { getConnection } from "./credentials";

export interface StructuredAiResult<T> {
  data: T;
  provider: string;
  model: string;
  usedLiveAi: boolean;
}

async function resolveAiKeys(): Promise<{
  geminiKey: string | null;
  openaiKey: string | null;
}> {
  const geminiConn = await getConnection("gemini");
  const openaiConn = await getConnection("openai");
  const geminiKey = geminiConn?.credentials.apiKey || process.env.GEMINI_API_KEY || null;
  const openaiKey = openaiConn?.credentials.apiKey || process.env.OPENAI_API_KEY || null;
  return { geminiKey, openaiKey };
}

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return text.slice(start, end + 1);
  }
  return text.trim();
}

/**
 * Generates structured JSON via official Gemini API or OpenAI API.
 * Falls back cleanly to the caller-supplied grounded fallback builder when no API key is configured.
 */
export async function generateStructuredJson<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  fallback: () => T;
}): Promise<StructuredAiResult<T>> {
  const { geminiKey, openaiKey } = await resolveAiKeys();

  if (geminiKey) {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: params.systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: params.userPrompt }] }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(extractJsonBlock(rawText)) as T;
          return { data: parsed, provider: "google_gemini", model, usedLiveAi: true };
        }
      }
    } catch {
      // Fall through to secondary provider or deterministic fallback
    }
  }

  if (openaiKey) {
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawText = json.choices?.[0]?.message?.content;
        if (rawText) {
          const parsed = JSON.parse(extractJsonBlock(rawText)) as T;
          return { data: parsed, provider: "openai", model, usedLiveAi: true };
        }
      }
    } catch {
      // Fall through to local deterministic engine
    }
  }

  return {
    data: params.fallback(),
    provider: "local_grounded_engine",
    model: "deterministic-v1 (connect Gemini/OpenAI key for live LLM)",
    usedLiveAi: false,
  };
}

/**
 * Generates an image via official Gemini Imagen / OpenAI Images API when configured.
 * Returns null if no live image API key is set or if generation fails.
 */
export async function generateLiveAiImage(params: {
  prompt: string;
  aspectRatio: "1:1" | "4:5" | "9:16";
}): Promise<{ buffer: Buffer; mimeType: string; provider: string } | null> {
  const { geminiKey, openaiKey } = await resolveAiKeys();

  if (geminiKey) {
    const imageModel = process.env.GEMINI_IMAGE_MODEL || "imagen-3.0-generate-002";
    const imagenRatio = params.aspectRatio === "4:5" ? "3:4" : params.aspectRatio;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(imageModel)}:predict?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [{ prompt: params.prompt }],
            parameters: {
              sampleCount: 1,
              aspectRatio: imagenRatio,
            },
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
        };
        const pred = json.predictions?.[0];
        if (pred?.bytesBase64Encoded) {
          return {
            buffer: Buffer.from(pred.bytesBase64Encoded, "base64"),
            mimeType: pred.mimeType || "image/png",
            provider: `gemini_${imageModel}`,
          };
        }
      }
    } catch {
      // Fall through
    }
  }

  if (openaiKey) {
    const imageModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
    const size =
      params.aspectRatio === "1:1"
        ? "1024x1024"
        : params.aspectRatio === "9:16"
          ? "1024x1536"
          : "1024x1280";
    try {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: imageModel,
          prompt: params.prompt,
          size,
          n: 1,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{ b64_json?: string; url?: string }>;
        };
        const item = json.data?.[0];
        if (item?.b64_json) {
          return {
            buffer: Buffer.from(item.b64_json, "base64"),
            mimeType: "image/png",
            provider: `openai_${imageModel}`,
          };
        }
      }
    } catch {
      // Fall through
    }
  }

  return null;
}
