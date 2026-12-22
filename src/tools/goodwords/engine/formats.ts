export interface TextFormat {
  id: string;
  label: string;
  desc: string;
  /** Prompt fragment used server-side. */
  instruction: string;
}

export const TEXT_FORMATS: readonly TextFormat[] = [
  {
    id: "paragraph",
    label: "Paragraph",
    desc: "Well-structured, flowing prose on…",
    instruction: "one flowing, well-structured paragraph of prose",
  },
  {
    id: "description",
    label: "Description",
    desc: "Vivid, uplifting product, service, or event…",
    instruction: "vivid, uplifting descriptive text that paints a clear picture",
  },
  {
    id: "message",
    label: "Message / Greeting",
    desc: "Warm, encouraging personal or…",
    instruction:
      "a warm, personal message or greeting addressed directly to the reader",
  },
  {
    id: "article",
    label: "Article / Blog Section",
    desc: "Informative, optimistic educational content.",
    instruction: "an informative, optimistic article or blog section",
  },
  {
    id: "social",
    label: "Social Media Post",
    desc: "Engaging, upbeat copy tailored for LinkedIn, …",
    instruction: "an engaging, upbeat social media post",
  },
  {
    id: "story",
    label: "Story Snippet",
    desc: "Inspiring mini-narrative or creative story…",
    instruction: "an inspiring mini-narrative or creative story snippet",
  },
  {
    id: "affirmation",
    label: "Motivational Affirmation",
    desc: "Positive quotes and empowering…",
    instruction:
      "motivational affirmations — each sentence or line a standalone empowering statement",
  },
];

export const TEXT_FORMAT_IDS = new Set(TEXT_FORMATS.map((f) => f.id));

export const textFormatById = (id: string): TextFormat | undefined =>
  TEXT_FORMATS.find((f) => f.id === id);

/** Topic idea chips shown under the topic field. */
export const TOPIC_IDEAS: readonly string[] = [
  "Morning gratitude & focus",
  "Teamwork & milestone celebration",
  "Sustainable future & innovation",
  "Kindness in daily actions",
  "Self-care and inner peace",
  "Learning something new",
];
