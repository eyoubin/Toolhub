import {
  countOf,
  countText,
  isWithinTolerance,
  type ConstraintType,
} from "../engine/count";
import {
  GOODWORDS_LANGUAGE_CODES,
  goodwordsLanguageName,
} from "../engine/languages";
import { TEXT_FORMAT_IDS, textFormatById } from "../engine/formats";

/**
 * GoodWords generation via Google Gemini. Requires GEMINI_API_KEY (or
 * GOOGLE_API_KEY). The server verifies the length constraint after every
 * generation and retries with corrective feedback (up to 3 attempts) —
 * this is what makes the "exact count" promise actually hold.
 */

const MAX_ATTEMPTS = 3;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** gemini-flash-latest aliases rotate; the lite tier has the most headroom
 *  and was the only tier available to new keys. Override when needed. */
const MODEL = process.env.GOODWORDS_MODEL ?? "gemini-flash-lite-latest";

const SYSTEM_INSTRUCTION =
  "You are GoodWords, a multilingual positive text studio. " +
  "You always write warm, uplifting, constructive, family-friendly content — " +
  "never negative, violent, adult or unsafe. " +
  "Follow length constraints EXACTLY. " +
  "Output ONLY the final text: no titles, no quotes around it, no markdown, no explanations.";

function structureInstruction(
  type: ConstraintType,
  target: number,
  formatId: string,
): string {
  const format = textFormatById(formatId);
  const formatLine = format ? `Write ${format.instruction}.` : "";
  switch (type) {
    case "chars":
      return `${formatLine} The total length must be EXACTLY ${target} characters including spaces.`;
    case "words":
      return `${formatLine} The text must contain EXACTLY ${target} words.`;
    case "sentences":
      return `${formatLine} The text must contain EXACTLY ${target} complete sentences (12–20 words each).`;
    case "lines":
      return `${formatLine} The text must contain EXACTLY ${target} lines separated by single newlines, each line 8–15 words.`;
  }
}

function buildPrompt(params: {
  language: string;
  type: ConstraintType;
  target: number;
  topic: string;
  formatId: string;
  variationOf?: string;
}): string {
  const languageLine = `Write in ${goodwordsLanguageName(params.language)} (${params.language}) with natural, native phrasing.`;
  const topicLine = params.topic.trim()
    ? ` Topic or core subject: ${params.topic.trim()}.`
    : " Choose any wholesome, universally pleasant subject.";

  if (params.variationOf) {
    return (
      `${languageLine} Write a FRESH VARIATION of the previous text — new wording, ` +
      `new imagery and a new structure, same positive tone, same format. ` +
      `Do not reuse phrases from it. ${structureInstruction(params.type, params.target, params.formatId)}` +
      `${topicLine} Previous text:\n"""${params.variationOf}"""`
    );
  }
  return `${languageLine} ${structureInstruction(params.type, params.target, params.formatId)}${topicLine}`;
}

/** Transient provider errors (high-demand 503, rate limits) are retried. */
async function callGemini(
  prompt: string,
  apiKey: string,
): Promise<string> {
  let lastError: Error = new Error("generation failed");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.9, maxOutputTokens: 2048 },
          }),
          signal: AbortSignal.timeout(30_000),
        },
      );
      if (res.status === 429 || res.status === 503 || res.status >= 500) {
        lastError = new Error(
          `Gemini returned ${res.status} (model busy — try again shortly)`,
        );
        await delay(1500 * Math.pow(2.5, attempt));
        continue;
      }
      if (!res.ok) {
        const detail = await res.text();
        throw new Error(
          `Gemini returned ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
        );
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("") ?? "";
      if (!text.trim()) throw new Error("Gemini returned an empty response");
      return text.trim();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (/timeout|network|fetch failed/i.test(lastError.message)) {
        await delay(1500 * Math.pow(2.5, attempt));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

export async function goodwordsGenerateHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          "GoodWords needs an LLM key. Set GEMINI_API_KEY (or GOOGLE_API_KEY) in the server environment, then restart.",
        setup: true,
      },
      { status: 501 },
    );
  }

  let body: {
    language?: string;
    type?: string;
    target?: number;
    topic?: string;
    format?: string;
    variationOf?: string;
  } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language = body?.language ?? "en";
  if (!GOODWORDS_LANGUAGE_CODES.has(language)) {
    return Response.json({ error: `Unknown language: ${language}` }, { status: 400 });
  }
  const type = (body?.type ?? "words") as ConstraintType;
  if (!["chars", "words", "sentences", "lines"].includes(type)) {
    return Response.json({ error: `Unknown constraint type: ${type}` }, { status: 400 });
  }
  const target = Number(body?.target);
  if (!Number.isFinite(target) || target < 1 || target > 100_000) {
    return Response.json({ error: "target must be between 1 and 100,000" }, { status: 400 });
  }
  const format = body?.format ?? "paragraph";
  if (!TEXT_FORMAT_IDS.has(format)) {
    return Response.json({ error: `Unknown format: ${format}` }, { status: 400 });
  }
  const topic = typeof body?.topic === "string" ? body.topic.slice(0, 500) : "";
  const variationOf =
    typeof body?.variationOf === "string" && body.variationOf.trim()
      ? body.variationOf.trim().slice(0, 1200)
      : undefined;

  const started = performance.now();
  let lastText = "";
  let lastCounts = countText("");
  let attempts = 0;
  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      attempts = attempt;
      const prompt = buildPrompt({
        language,
        type,
        target,
        topic,
        formatId: format,
        variationOf,
      });
      const finalPrompt =
        attempt > 1
          ? `${prompt} Your previous attempt had ${countOf(lastCounts, type)} ${type} — the requirement is EXACTLY ${target}. Output the corrected text only.`
          : prompt;
      lastText = await callGemini(finalPrompt, apiKey);
      lastCounts = countText(lastText);
      if (isWithinTolerance(countOf(lastCounts, type), target, type)) {
        break;
      }
    }
    return Response.json({
      text: lastText,
      counts: lastCounts,
      compliant: isWithinTolerance(countOf(lastCounts, type), target, type),
      attempts,
      model: MODEL,
      ms: Math.round(performance.now() - started),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
