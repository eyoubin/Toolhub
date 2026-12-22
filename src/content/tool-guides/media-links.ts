import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "../guide-types";

export const mediaLinksGuides = {
  "social-link-inspector": {
    primaryIntent:
      "decode a pasted social post URL into its platform, resource kind, identifier, handle, canonical address, resolution flag, and warnings",
    introduction:
      "Paste a copied X/Twitter, YouTube, Instagram, Facebook, or TikTok post address and this inspector breaks the string into structured fields: platform label, resource kind, numeric or code identifier, handle when present, canonical URL, original input, resolved flag, and warnings. Parsing is on-device URL string analysis in the browser tab, capped at 2,048 characters; the link is never requested, redirected, or checked against the platform. Error states distinguish empty input, over-long strings, invalid syntax, unsupported hosts, and recognized hosts whose paths are not post URLs. Short links such as fb.watch, facebook.com/share, vm.tiktok.com, vt.tiktok.com, and tiktok.com/t/ stay marked unresolved instead of being expanded.",
    benefits: [
      {
        title: "String-only field extraction",
        body: "Every reported value comes from the pasted characters: platform, kind, ID, optional handle, canonical URL, original input, resolved flag, and warnings. No request is made to the post, its media, or any redirect.",
      },
      {
        title: "Canonical cleanup with named warnings",
        body: "The canonical URL drops non-identifying query parameters and any URL fragment, while warnings list each removed query key and note when a hash was stripped. Identifying parameters such as v are kept where needed.",
      },
      {
        title: "Explicit unresolved short-link state",
        body: "Facebook fb.watch and /share links plus TikTok vm., vt., and /t/ links return kind short-link with resolved false and a warning that they cannot be expanded offline.",
      },
      {
        title: "Distinct rejection categories",
        body: "Empty input, input over 2,048 characters, malformed or non-http URLs, unsupported hosts, and recognized hosts with non-post paths each return a specific error kind and message instead of a guessed result.",
      },
    ],
    steps: [
      {
        title: "Paste a copied address and inspect",
        body: "Paste the trimmed URL, with or without an http or https scheme, within the 2,048-character field. Scheme-less input such as x.com/jack/status/20 is inspected as https, while the original input is kept as pasted.",
      },
      {
        title: "Read platform, kind, ID, and handle",
        body: "Check the platform label, resource kind, numeric or code identifier, and optional handle. Common video, short, reel, watch, embed, and live shapes are mapped to a canonical resource.",
      },
      {
        title: "Compare canonical and original URLs",
        body: "The canonical URL normalizes host, path, and identifying query values, while the original URL preserves the trimmed pasted text so you can see exactly what changed.",
      },
      {
        title: "Check the resolved flag and warnings",
        body: "Confirm whether the link is a normal post or an unresolved short link, then read any warnings about removed query parameters, stripped fragments, or short-link behavior.",
      },
      {
        title: "Copy the cleaned address to another workspace",
        body: "Copy the canonical URL for a brief, the Watch-Later Link Vault, or the Social Embed Builder when the report matches the expected post or video.",
      },
    ],
    example: {
      input: "https://x.com/jack/status/20?s=20&t=abc#frag",
      output:
        "platform: \"x\" | platformLabel: \"X (Twitter)\" | kind: \"post\" | id: \"20\" | handle: \"jack\" | canonicalUrl: \"https://x.com/jack/status/20\" | originalUrl: \"https://x.com/jack/status/20?s=20&t=abc#frag\" | resolved: true | warnings: [\"Removed query parameters: s, t.\", \"Removed the URL hash from the canonical URL.\"]",
      explanation:
        "The inspector test for an X post with query and hash asserts those exact fields: the host and path canonicalize to x.com/jack/status/20, both query keys are reported as removed, the fragment warning appears, and resolved stays true without opening the link.",
    },
    useCases: [
      {
        title: "Tidying a link for a client brief",
        body: "Paste a social address received in chat and copy a canonical URL that drops share parameters before it goes into a document or deck.",
        audience: "account and content teams",
      },
      {
        title: "Screening a link before saving it",
        body: "Confirm platform, kind, identifier, and canonical form first, then move the cleaned address into the vault so later searches and exports agree.",
        audience: "researchers and editors",
      },
      {
        title: "Flagging short links for manual review",
        body: "Recognize fb.watch, /share, vm., vt., and /t/ links as unresolved instead of assuming where they redirect; open them separately when a destination is required.",
        audience: "support and moderation staff",
      },
    ],
    limitations: [
      "The inspector reads URL text only; it never fetches the post or media, follows redirects, checks whether the post exists, or expands short links.",
      "Recognition covers X/Twitter, YouTube, Instagram, Facebook, and TikTok post or video shapes; other hosts return unsupported-host, and recognized hosts with other paths return not-a-post-url.",
      "Input is capped at 2,048 characters, and non-http or https schemes and malformed URLs are rejected; scheme-less input is treated as https while originalUrl keeps the trimmed text.",
      "Non-identifying query parameters and URL fragments are removed from canonical output and listed in warnings, so review the canonical URL before reusing it; private, deleted, or region-restricted content cannot be verified here.",
      "Short links return ok true with kind short-link and resolved false, so their destination fields describe only the link text until you open them in a browser.",
    ],
    faqs: [
      {
        question: "Does inspecting a URL open it or confirm that the post is still live?",
        answer:
          "No. The inspector only parses the URL string in the browser tab, so it never requests the post, its media, or redirects. It cannot tell whether content was deleted, made private, or blocked in a region.",
      },
      {
        question: "What does the tool report for short links?",
        answer:
          "Facebook fb.watch and /share links and TikTok vm., vt., and /t/ links return kind short-link with resolved false plus a warning that short links cannot be expanded offline. The canonical and identifier fields describe only the pasted short address.",
      },
      {
        question: "Which query keys and fragments survive canonicalization?",
        answer:
          "Only query keys used to identify the resource, such as v on YouTube watch and Facebook video links, stay in the canonical URL. Other query parameters and any hash are removed and reported in warnings.",
      },
      {
        question: "What causes each error kind?",
        answer:
          "empty-input covers blank text, too-long covers strings above 2,048 characters, invalid-url covers malformed links and non-http schemes, unsupported-host lists the five supported platforms, and not-a-post-url means a recognized host path is not a supported post shape.",
      },
      {
        question: "Is the pasted address stored or sent to a server?",
        answer:
          "The address stays in page memory for the active tab and is not sent to ToolHub or a platform, written to browser storage, or logged. Reloading or closing the page discards the input and result.",
      },
    ],
  },
  "link-vault": {
    primaryIntent:
      "keep a browser-local watch-later shelf of links with titles, notes, tags, watched flags, filters, and JSON or CSV export",
    introduction:
      "Keep a personal watch-later shelf on-device in this browser profile: each saved link stores a normalized URL, detected platform, title, optional note, tags, watched flag, and timestamps. The vault persists in localStorage under the key toolhub.link-vault.v1, with no account, upload, or cross-device sync, so clearing site data or switching browsers removes the shelf. Entries are capped at 500, titles at 200 characters, notes at 1,000 characters, tags at 10 labels of 32 characters each, and URLs at 2,048 characters. Duplicate links are refused, search covers title, note, tags, and URL, and filters narrow by platform and watched status. Export writes JSON for re-import or CSV for spreadsheets; import accepts JSON only.",
    benefits: [
      {
        title: "Browser-local storage with a clear boundary",
        body: "Saved entries live only in this browser's localStorage under toolhub.link-vault.v1. The workspace states there is no account, sync, or server copy, and clearing site data removes the vault.",
      },
      {
        title: "Watched state and combined filters",
        body: "Toggle watched on an entry to set or clear its watched timestamp, then combine a case-insensitive search with platform and status filters to isolate the backlog that remains.",
      },
      {
        title: "Duplicate refusal and predictable field caps",
        body: "New links are normalized before comparison so an existing URL is refused as a duplicate; 500-item, 200-character title, 1,000-character note, 10-tag, and 2,048-character URL limits keep the shelf bounded.",
      },
      {
        title: "Re-importable JSON and spreadsheet CSV",
        body: "JSON export is pretty-printed version 1 data that can be imported again, while CSV export writes url, platform, title, note, tags, watched, createdAt, and watchedAt columns for reporting.",
      },
    ],
    steps: [
      {
        title: "Save a link with its title and metadata",
        body: "Enter an http or https URL up to 2,048 characters, add an optional title, note, and comma-separated tags, then save. A scheme-less address gets https added; an empty title falls back to hostname plus path.",
      },
      {
        title: "Keep notes and tags within the field limits",
        body: "Titles cap at 200 characters, notes at 1,000 characters, tags at 10 labels of 32 characters each, and URLs at 2,048 characters. Titles, notes, and tags are trimmed and normalized, and duplicate tags are dropped case-insensitively.",
      },
      {
        title: "Mark entries watched and filter the shelf",
        body: "Use the watched switch when an item is finished, then search title, note, tags, or URL and filter by platform or watched status. Results sort newest first, and filters can be reset.",
      },
      {
        title: "Import a JSON backup with dedupe counts",
        body: "Choose Import JSON to load a version 1 vault object with an items array or a bare array. Existing and within-file duplicate URLs are skipped, invalid entries are reported, and the workspace shows added and skipped counts with warnings.",
      },
      {
        title: "Export a backup or clear the vault deliberately",
        body: "Download JSON for a restorable copy or CSV for a spreadsheet. Clear all requires a second confirmation click, while individual entries can be deleted or their URL copied from each card.",
      },
    ],
    example: {
      input:
        "createItem({ url: \"youtube.com/watch?v=abc\", title: \"  My   video \", note: \"  watch later  \", tags: [\"News\", \"news\", \"later\"] }, \"2026-12-18T12:00:00.000Z\", \"id-1\")",
      output:
        "ok: true | item: { id: \"id-1\", url: \"https://youtube.com/watch?v=abc\", platform: \"youtube\", title: \"My video\", note: \"watch later\", tags: [\"News\", \"later\"], watched: false, createdAt: \"2026-12-18T12:00:00.000Z\", updatedAt: \"2026-12-18T12:00:00.000Z\", watchedAt: null }",
      explanation:
        "The deterministic createItem test asserts this exact item: the missing scheme becomes https, whitespace collapses in title and note, the case-insensitive tag duplicate leaves News with its first casing, watched defaults to false, and timestamps come from the supplied time. No page is fetched.",
    },
    useCases: [
      {
        title: "Reviewing a week of saved clips",
        body: "Collect links during the week, tag them by theme, and filter out watched items during a review so only unfinished links remain on screen.",
        audience: "knowledge workers and students",
      },
      {
        title: "Carrying a shelf to another browser with JSON",
        body: "Export the vault as JSON, move the file to a compatible browser profile, and import it to restore titles, notes, tags, and watched flags with duplicate links skipped.",
        audience: "people working across multiple machines",
      },
      {
        title: "Organizing campaign links by tag text and platform",
        body: "Tag social posts and campaign clips, then search the tag text and filter by platform or watched status before a meeting instead of scrolling through chat history.",
        audience: "agency and social media teams",
      },
    ],
    limitations: [
      "Storage is local to one browser profile: there is no account, sync, or server copy, and clearing site data, private browsing, or another device means the vault is not there. Unavailable or full storage is reported as a warning.",
      "Caps are 500 saved links, 200-character titles, 1,000-character notes, 10 tags of 32 characters each, and 2,048-character URLs; overlength titles, notes, and tags are trimmed while overlength URLs and saves past 500 are rejected.",
      "Import accepts JSON only, either a version 1 object with an items array or a bare array; CSV export cannot be re-imported, and skipped invalid entries or duplicate URLs are reported by count with warnings.",
      "Search is a plain case-insensitive substring match across title, note, joined tags, and URL; there is no separate tag filter and no fuzzy matching, and the vault never fetches a link to discover its title, metadata, or availability.",
      "Platform labels come from the URL hostname only, with unknown hosts marked Other; duplicate checks compare normalized URLs case-insensitively, so tracking differences that survive URL normalization can still be stored separately.",
    ],
    faqs: [
      {
        question: "Where exactly are saved links stored, and what removes them?",
        answer:
          "They are stored in this browser's localStorage under the key toolhub.link-vault.v1. Nothing is uploaded to ToolHub, there is no account or sync service, and clearing site data, deleting entries, or confirming Clear all removes them.",
      },
      {
        question: "Why was my link refused as a duplicate?",
        answer:
          "The URL is normalized and compared case-insensitively with every saved entry before saving, so the same address is refused with the message This link is already saved. JSON import applies the same normalized URL check against existing items and earlier rows in the file.",
      },
      {
        question: "What are the field limits and are extra characters rejected?",
        answer:
          "The vault allows 500 saved links, 200-character titles, 1,000-character notes, 10 tags of 32 characters each, and 2,048-character URLs. Titles, notes, and tags are trimmed to their caps, while longer URLs and the 501st save are rejected with an error.",
      },
      {
        question: "Can the CSV export be imported back into the vault?",
        answer:
          "No. Import accepts JSON only, either a version 1 vault object with an items array or a bare JSON array of links. CSV columns url, platform, title, note, tags, watched, createdAt, and watchedAt are intended for spreadsheets; use Export JSON for a backup that round-trips.",
      },
      {
        question: "How do search, platform filters, and watched status work?",
        answer:
          "Search matches title, note, tags, and URL as a case-insensitive substring. Platform filters cover X, YouTube, Instagram, Facebook, TikTok, and Other; status filters show all, unwatched, or watched entries, and results are sorted newest first by creation time.",
      },
    ],
  },
  "social-link-extractor": {
    primaryIntent:
      "scan pasted text or inert HTML for supported social links or all links, deduplicate canonical rows, and export CSV or JSON",
    introduction:
      "Paste plain text, a saved article body, or raw HTML and this extractor prepares a deduplicated link table. For HTML, DOMParser reads anchor href values and visible text from an inert document that is never rendered, executed, or fetched; relative, hash, mailto:, tel:, javascript:, and data: anchors are skipped. Supported social links are classified and canonicalized, and an optional all-links switch also keeps ordinary web URLs. Rows merge by canonical URL with occurrence counts in first-seen order. Input is capped at 2 MB and output at 1,000 unique links, with notices for empty, oversized, no-link, and truncated results. Copy all URLs or JSON, or download CSV and JSON, on-device.",
    benefits: [
      {
        title: "One intake for prose and inert HTML",
        body: "Paste text or raw HTML and the workspace scans visible text, absolute anchor hrefs, and pasted URLs. Markup stays detached from the live document, so nothing inside it runs or loads.",
      },
      {
        title: "Canonical deduplication with occurrence counts",
        body: "Rows are keyed by canonical URL, so X/Twitter host variants and tracking-parameter variants collapse into one row with occurrences incremented, while the first trimmed original URL is kept.",
      },
      {
        title: "Social-only or include-all output",
        body: "By default only supported social links are shown while other URLs are counted and ignored; the include-all switch adds ordinary rows labeled Other link with kind link.",
      },
      {
        title: "Copyable and downloadable result sets",
        body: "Copy all canonical URLs one per line, copy pretty JSON, or download social-links.csv and social-links.json. CSV columns are platform, platform_label, kind, id, handle, canonical_url, original_url, resolved, and occurrences.",
      },
    ],
    steps: [
      {
        title: "Paste text, HTML, or open a local file",
        body: "Type or paste input up to 2 MB, or open a .txt, .html, or .htm file that is read locally in the browser. HTML is detected and parsed with DOMParser only for anchor hrefs and visible text.",
      },
      {
        title: "Choose social-only or include all links",
        body: "Leave Include all links off to keep supported social platforms only, or switch it on to add ordinary web URLs found in the same input. Changing the switch re-runs extraction on the current input.",
      },
      {
        title: "Review counts, warnings, and link rows",
        body: "Check unique links, occurrences, supported count, other count, and any truncation warning. The table shows platform, canonical URL, original URL when different, ID or handle, occurrences, and resolved or short-link status.",
      },
      {
        title: "Copy or export the deduplicated rows",
        body: "Use Copy all URLs for a newline list, Copy JSON for structured data, or Download CSV and Download JSON for files. Empty, oversized, and no-link inputs show explicit states instead of an empty table.",
      },
    ],
    example: {
      input:
        "https://x.com/jack/status/20 https://twitter.com/jack/status/20 https://mobile.twitter.com/jack/status/20?lang=en",
      output:
        "state: \"success\" | links: 1 | supportedCount: 1 | platform: \"x\" | canonicalUrl: \"https://x.com/jack/status/20\" | originalUrl: \"https://x.com/jack/status/20\" | handle: \"jack\" | id: \"20\" | occurrences: 3",
      explanation:
        "The deduplication test asserts one row from three X/Twitter variants, canonical URL x.com/jack/status/20, handle jack, ID 20, three occurrences, and supportedCount 1. No destination is fetched and nothing is expanded.",
    },
    useCases: [
      {
        title: "Pulling links from a newsletter draft",
        body: "Paste the draft text and receive a clean table of platform links to review before the issue is scheduled or handed to a design tool.",
        audience: "newsletter writers and editors",
      },
      {
        title: "Auditing outgoing links in saved HTML",
        body: "Paste saved page markup and compare extracted social and ordinary addresses against an approved list while the markup remains inert.",
        audience: "web publishers and QA staff",
      },
      {
        title: "Building a CSV source list for research",
        body: "Extract links from copied paragraphs, download CSV, and sort rows in a spreadsheet to track where each claim or clip came from.",
        audience: "researchers and analysts",
      },
    ],
    limitations: [
      "Input is capped at 2 MB measured as UTF-8 bytes and results stop at 1,000 unique links; overlength input returns too-large and truncation adds a warning showing the first N of total links.",
      "HTML is parsed with DOMParser only to read absolute http, https, or www anchor hrefs and visible text; markup is never rendered or executed, relative and hash anchors and mailto, tel, javascript, and data links are skipped, no base URL resolution is performed, and links created by client-side scripts are never seen.",
      "No destination is fetched or previewed, so rows contain only the address and recognized platform, kind, identifier, handle, resolved flag, and occurrence count; titles, favicons, media, and existence checks are out of scope.",
      "Short links such as fb.watch, facebook.com/share, vm.tiktok.com, vt.tiktok.com, and tiktok.com/t/ are kept with resolved false and never expanded; duplicates merge by canonical URL, and ordinary links keep query strings so tracking variants may remain separate.",
      "Supported classification covers X/Twitter, YouTube, Instagram, Facebook, and TikTok host shapes only; unsupported links appear only when include-all is on and are labeled Other link.",
    ],
    faqs: [
      {
        question: "Can scripts inside pasted HTML run during extraction?",
        answer:
          "No. DOMParser builds an inert document that is never attached to the live page, so script elements, event handlers, and remote resources in the pasted markup do not run or load. No destination URL is requested either.",
      },
      {
        question: "How does deduplication merge links and count occurrences?",
        answer:
          "Each candidate is trimmed of trailing punctuation, classified, and grouped by canonical URL. Supported social variants such as x.com, twitter.com, and mobile.twitter.com collapse to one row with occurrences incremented and the first original URL kept; ordinary links keep query strings, so only matching normalized URLs merge.",
      },
      {
        question: "What are the 2 MB and 1,000-link limits?",
        answer:
          "Input over 2,097,152 UTF-8 bytes returns too-large before scanning, and successful results keep the first 1,000 filtered unique links with totalFound, shown, truncated, and a warning showing the first N of total links.",
      },
      {
        question: "Does the extractor fetch titles, preview images, or expand short links?",
        answer:
          "No. It makes no network requests, so each row contains only what the pasted text or markup reveals. Short links remain resolved false and are never expanded, and titles, favicons, previews, or availability checks would require contacting destinations and are out of scope.",
      },
      {
        question: "What changes when Include all links is on?",
        answer:
          "With the switch off, only supported social links are returned and other URLs are counted in otherCount; if only other links exist, the no-links message reports how many were ignored. With it on, ordinary URLs appear as platform other, label Other link, kind link, with canonical URL built from origin, path, and query.",
      },
    ],
  },
  "embed-code-builder": {
    primaryIntent:
      "assemble paste-ready official embed markup as plain text for supported social post or video URLs without loading the platform",
    introduction:
      "Paste an absolute post or video URL from YouTube, X/Twitter, Instagram, Facebook, or TikTok and the builder returns a copy-ready official embed snippet as plain text: a YouTube iframe using youtube-nocookie.com by default, an X blockquote with widgets.js, an Instagram blockquote with embed.js, a Facebook video iframe using the video plugin, or a TikTok blockquote with embed.js. The URL is parsed on-device and capped at 2,048 characters; width clamps to 200-1200 and height to 100-800, with defaults of 560x315 for YouTube and 500x280 for Facebook. Captions default to View post, stop at 200 characters, and are HTML-escaped. Facebook support is video-only, short links return an unresolved error, and notes explain that ToolHub never fetches or renders the embed; the platform loads it only after the snippet is pasted into a site.",
    benefits: [
      {
        title: "Five platform snippet formats",
        body: "The builder emits a YouTube iframe, X blockquote plus widgets.js, Instagram blockquote plus embed.js, Facebook video iframe plugin URL, or TikTok blockquote plus embed.js from the identifier found in the pasted URL.",
      },
      {
        title: "Privacy-enhanced YouTube default",
        body: "YouTube snippets use youtube-nocookie.com by default; switching the option off emits the standard www.youtube.com embed path while keeping the iframe format.",
      },
      {
        title: "Bounded size and escaped caption controls",
        body: "Width is clamped to 200-1200 and height to 100-800, with 560x315 YouTube and 500x280 Facebook defaults; captions default to View post, cap at 200 characters, and are HTML-escaped before insertion.",
      },
      {
        title: "Text-only output with explicit platform-loading notes",
        body: "Generated markup is shown as text and can be copied or downloaded as .html, never injected into the workspace. Notes state that pasted snippets load frames, scripts, and media from the platform and that ToolHub does not fetch, test, or render them.",
      },
    ],
    steps: [
      {
        title: "Paste an absolute post or video URL",
        body: "Enter a full http or https URL up to 2,048 characters; scheme-less strings fail as invalid-url. Facebook links must be video shapes, and short links such as fb.watch, facebook.com/share, vm., vt., and /t/ return an unresolved short-link error.",
      },
      {
        title: "Set caption, width, and YouTube domain",
        body: "Choose whether YouTube uses youtube-nocookie.com, enter a width from 200 to 1200, and edit the caption within 200 characters. The caption defaults to View post and is HTML-escaped in every blockquote snippet.",
      },
      {
        title: "Generate and inspect the plain-text snippet",
        body: "Submit the URL to see platform, kind, canonical URL, and the assembled snippet. YouTube uses an iframe, X and Instagram use blockquotes, Facebook uses a video plugin iframe, and TikTok uses a blockquote with its script tag.",
      },
      {
        title: "Read the notes before pasting elsewhere",
        body: "Review the platform-specific notes for script requirements, third-party loading, and responsive sizing, and check the reminder that short links must be resolved manually in a browser before building an embed.",
      },
      {
        title: "Copy or download the snippet for the host page",
        body: "Use Copy HTML or Download .html to move the snippet into a CMS, template, or static page. Do not expect a preview inside ToolHub, because nothing is rendered or requested until that external page loads.",
      },
    ],
    example: {
      input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
      output:
        "<iframe width=\"560\" height=\"315\" src=\"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ\" title=\"YouTube video player\" frameborder=\"0\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\" allowfullscreen></iframe>",
      explanation:
        "The default YouTube test asserts this exact snippet, plus platform youtube, kind video, id dQw4w9WgXcQ, handle null, and canonicalUrl https://www.youtube.com/watch?v=dQw4w9WgXcQ. The t query is dropped from the canonical URL and no request is made until another page uses the markup.",
    },
    useCases: [
      {
        title: "Embedding a product demo in documentation",
        body: "Paste the video link, copy the generated iframe markup, and add it to a docs page where only that single video needs to appear.",
        audience: "technical writers and developer advocates",
      },
      {
        title: "Preparing a CMS embed field without live preview",
        body: "Generate the blockquote and script lines as text, then store them in a CMS embed field without previewing third-party content inside the drafting workspace.",
        audience: "website editors and content managers",
      },
      {
        title: "Drafting markup locally before a site deploy",
        body: "Assemble the official snippet in the browser and hand it to a colleague who will paste it into a site, since the builder itself never contacts the platform.",
        audience: "agency and ops teams",
      },
    ],
    limitations: [
      "Snippets are plain text only: the builder never loads, previews, tests, or executes an embed. Once pasted into another site, that page requests frames, scripts, and media from the platform, not ToolHub.",
      "Supported inputs are absolute http or https URLs up to 2,048 characters for YouTube, X/Twitter, Instagram, Facebook video shapes, and TikTok video links; scheme-less URLs are invalid and unsupported hosts are rejected.",
      "Facebook support is video-only: watch, videos, page videos, video.php, and reel shapes are accepted, while posts, groups, and other Facebook paths return not-a-post-url; short links such as fb.watch, facebook.com/share, vm.tiktok.com, vt.tiktok.com, and tiktok.com/t/ return unresolved-short-link and must be opened in a browser first.",
      "YouTube and Facebook iframe sizing clamps width to 200-1200 and height to 100-800, defaulting to 560x315 for YouTube and 500x280 for Facebook; width and height are suggestions that the host page's CSS can override, and captions are capped at 200 characters and HTML-escaped.",
      "Platform embed markup and script URLs can change, and no media is downloaded, proxied, or copied by ToolHub; review generated snippets against current platform documentation and visitor privacy settings before publishing.",
    ],
    faqs: [
      {
        question: "Does the builder load or preview an embed while generating it?",
        answer:
          "No. The snippet is assembled as text and displayed in a preformatted block, never inserted as an iframe or script into ToolHub. No platform request occurs until you paste the snippet into a separate page and a visitor loads that page.",
      },
      {
        question: "What does the YouTube privacy-enhanced option change?",
        answer:
          "With the option on, which is the default, the iframe source uses https://www.youtube-nocookie.com/embed/<id>. Turning it off switches the source host to https://www.youtube.com/embed/<id>; playback still comes from YouTube when the iframe loads on a site, so review YouTube's current privacy notes.",
      },
      {
        question: "Which platforms need a companion script tag?",
        answer:
          "X blockquotes include platform.twitter.com/widgets.js with charset utf-8, Instagram blockquotes include www.instagram.com/embed.js, and TikTok blockquotes include www.tiktok.com/embed.js. YouTube uses a plain iframe and Facebook uses a plugins/video.php iframe, neither of which adds a companion script tag.",
      },
      {
        question: "Why does my Facebook link or short link fail with an error?",
        answer:
          "Facebook embeds are limited to video shapes such as watch, videos, video.php, and reel, so page posts and groups return not-a-post-url. Short links including fb.watch, facebook.com/share, vm.tiktok.com, vt.tiktok.com, and tiktok.com/t/ return unresolved-short-link because the builder never follows redirects; open them in a browser and paste the full URL.",
      },
      {
        question: "How are caption, width, and height handled?",
        answer:
          "Caption defaults to View post, is capped at 200 characters, and is HTML-escaped in the snippet. Width clamps to 200-1200 with defaults of 560 for YouTube and 500 for Facebook, and height clamps to 100-800 with defaults of 315 and 280; host CSS can still override the final display size.",
      },
    ],
  },
} as const satisfies Partial<Record<ToolSlug, ToolGuide>>;