import { escapeHtml, parseEmbedLink } from "./parse";
import {
  DEFAULT_CAPTION,
  DEFAULT_FACEBOOK_HEIGHT,
  DEFAULT_FACEBOOK_WIDTH,
  DEFAULT_YOUTUBE_HEIGHT,
  DEFAULT_YOUTUBE_WIDTH,
  MAX_CAPTION_LENGTH,
  MAX_HEIGHT,
  MAX_WIDTH,
  MIN_HEIGHT,
  MIN_WIDTH,
  type EmbedOptions,
  type EmbedResult,
  type ParsedLink,
} from "./types";

function clampInteger(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

function resolveCaption(caption: string | undefined): string {
  const raw = typeof caption === "string" ? caption : DEFAULT_CAPTION;
  const capped = raw.slice(0, MAX_CAPTION_LENGTH);
  return capped.trim().length > 0 ? capped : DEFAULT_CAPTION;
}

function commonNotes(link: ParsedLink): string[] {
  return [
    "When this snippet is pasted into a site, the platform loads the embedded content from its own servers as a third-party request made by each visitor's browser. ToolHub itself does not fetch, test, or render anything.",
    "Width and height values are only suggestions; the host page's CSS controls the final responsive sizing.",
    `Short links (such as fb.watch, vm.tiktok.com, vt.tiktok.com, or facebook.com/share) are not resolved automatically; open them in a browser to copy the full ${link.platformLabel} post or video URL first.`,
  ];
}

function buildCode(link: ParsedLink, options: EmbedOptions | undefined): {
  code: string;
  notes: string[];
} {
  const privacyEnhanced = options?.youtubePrivacyEnhanced !== false;
  const escapedCaption = escapeHtml(resolveCaption(options?.caption));
  const canonical = escapeHtml(link.canonicalUrl);

  if (link.platform === "youtube") {
    const width = clampInteger(
      options?.width,
      DEFAULT_YOUTUBE_WIDTH,
      MIN_WIDTH,
      MAX_WIDTH,
    );
    const height = clampInteger(
      options?.height,
      DEFAULT_YOUTUBE_HEIGHT,
      MIN_HEIGHT,
      MAX_HEIGHT,
    );
    const embedHost = privacyEnhanced
      ? "https://www.youtube-nocookie.com"
      : "https://www.youtube.com";
    const code = `<iframe width="${width}" height="${height}" src="${embedHost}/embed/${link.id}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    return {
      code,
      notes: [
        privacyEnhanced
          ? "This iframe uses the privacy-enhanced youtube-nocookie.com domain to load the video from YouTube when the page is viewed."
          : "This iframe uses the standard youtube.com domain to load the video from YouTube when the page is viewed.",
        ...commonNotes(link),
      ],
    };
  }

  if (link.platform === "x") {
    const code = `<blockquote class="twitter-tweet"><a href="${canonical}">"${escapedCaption}"</a></blockquote>\n<script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>`;
    return {
      code,
      notes: [
        "X requires the platform.twitter.com widgets.js script included in the snippet to turn the blockquote into an embedded post.",
        ...commonNotes(link),
      ],
    };
  }

  if (link.platform === "instagram") {
    const code = `<blockquote class="instagram-media" data-instgrm-permalink="${canonical}" data-instgrm-version="14" style="max-width:540px;margin:0 auto;"><a href="${canonical}">${escapedCaption}</a></blockquote>\n<script async src="https://www.instagram.com/embed.js"></script>`;
    return {
      code,
      notes: [
        "Instagram requires the instagram.com embed.js script included in the snippet to turn the blockquote into an embedded post or reel.",
        ...commonNotes(link),
      ],
    };
  }

  if (link.platform === "facebook") {
    const width = clampInteger(
      options?.width,
      DEFAULT_FACEBOOK_WIDTH,
      MIN_WIDTH,
      MAX_WIDTH,
    );
    const height = clampInteger(
      options?.height,
      DEFAULT_FACEBOOK_HEIGHT,
      MIN_HEIGHT,
      MAX_HEIGHT,
    );
    const encodedHref = escapeHtml(encodeURIComponent(link.canonicalUrl));
    const code = `<iframe src="https://www.facebook.com/plugins/video.php?href=${encodedHref}&show_text=false&width=${width}" width="${width}" height="${height}" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe>`;
    return {
      code,
      notes: [
        "This iframe loads the video from facebook.com/plugins/video.php when the page is viewed; only Facebook video shapes (watch, videos, video.php, reel) are supported.",
        ...commonNotes(link),
      ],
    };
  }

  const code = `<blockquote class="tiktok-embed" cite="${canonical}" data-video-id="${link.id}" style="max-width:605px;min-width:325px;"><section><a target="_blank" title="${escapedCaption}" href="${canonical}">${escapedCaption}</a></section></blockquote>\n<script async src="https://www.tiktok.com/embed.js"></script>`;
  return {
    code,
    notes: [
      "TikTok requires the tiktok.com embed.js script included in the snippet to turn the blockquote into an embedded video.",
      ...commonNotes(link),
    ],
  };
}

export function buildEmbed(input: string, options?: EmbedOptions): EmbedResult {
  const parsed = parseEmbedLink(input);
  if (!parsed.ok) {
    return parsed;
  }

  const { code, notes } = buildCode(parsed.link, options);
  return {
    ok: true,
    ...parsed.link,
    code,
    notes,
  };
}