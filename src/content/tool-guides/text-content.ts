import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "../guide-types";

export const textContentGuides = {
  "latin-cyrillic-converter": {
    primaryIntent:
      "move text between Latin and Cyrillic under a chosen national or scientific standard, then hunt down and repair lookalike-character contamination",
    introduction:
      "The Latin ↔ Cyrillic Toolkit converts text under 13 national and scientific transliteration standards, swaps visually identical lookalike letters, detects mixed-script words, normalizes contaminated text, and generates homoglyph stress-test material. Localizers, editors, and security researchers working with Russian, Ukrainian, Bulgarian, or Serbian text will use several of its five modes daily. All processing — including large files, which run in a Web Worker — happens in your browser; nothing is uploaded to ToolHub or any provider.",
    benefits: [
      {
        title: "Standards, not ad-hoc translit",
        body: "Pick from 13 standards spanning GOST 7.79-2000 System B, ISO 9, BGN/PCGN, Ukraine's 2010 national system, Bulgaria's streamlined 2009 law, and Gaj's Latin for Serbian, with direction swaps and case mirroring handled automatically.",
      },
      {
        title: "Homoglyph forensics",
        body: "Visual Twins mode replaces lookalike letters in place under a strict or extended scope, while Analyze & Detect flags mixed-script words such as a Cyrillic а hiding inside a Latin word.",
      },
      {
        title: "Repair and harden",
        body: "Normalize / Clean fixes contaminated text with auto, force-cyrillic, or force-latin strategies, and Robustness Test injects visual twins at a chosen ratio for OCR and spam-filter testing.",
      },
      {
        title: "Built for real workloads",
        body: "HTML markup survives conversion because only text nodes are touched, large inputs are processed in a Web Worker, files can be dropped in, and Ctrl+S swaps direction for quick round-trip checks.",
      },
    ],
    steps: [
      {
        title: "Choose a mode",
        body: "Use the mode bar to pick Full Transliteration, Visual Twins Only, Analyze & Detect, Normalize / Clean, or Robustness Test — the controls below adapt to the mode.",
      },
      {
        title: "Set direction and standard",
        body: "In conversion modes, press the direction button to switch Latin → Cyrillic or Cyrillic → Latin, then select one of the 13 standards grouped by language.",
      },
      {
        title: "Enter your text",
        body: "Paste text, drop a file, or type with the built-in virtual Cyrillic keyboard. For markup, enable HTML mode so tags and attributes stay untouched.",
      },
      {
        title: "Review the output",
        body: "Read the converted text with changed characters underlined where the mode supports it, and check the ambiguity badge that counts sequences a standard renders lossily.",
      },
      {
        title: "Round-trip if needed",
        body: "Press Ctrl+S to swap direction and panes, feeding the output back through the opposite conversion to verify how much survives.",
      },
      {
        title: "Save the transliterated text",
        body: "Take the result via the copy button or download it, with generation-mode output watermarked as synthetic test text for OCR and filter validation.",
      },
    ],
    example: {
      input: "Привет, мир",
      output: "Privet, mir",
      explanation:
        "Cyrillic → Latin conversion under GOST 7.79-2000 System B maps п→p, р→r, и→i, в→v, е→e, т→t, м→m letter by letter, and the engine mirrors the source's capitalization automatically.",
    },
    useCases: [
      {
        title: "Transliteration to spec",
        body: "Convert names, addresses, and documents to the exact standard a passport, academic publisher, or database requires instead of eyeballing ad-hoc romanization.",
        audience: "localization teams",
      },
      {
        title: "Spoof and phishing review",
        body: "Analyze a suspicious email or link for mixed-script homoglyphs, then normalize the recovered text into clean single-script characters.",
        audience: "security researchers",
      },
      {
        title: "Filter robustness testing",
        body: "Generate twin-injected variants of sample copy at a chosen ratio to exercise OCR pipelines and spam filters against lookalike abuse.",
        audience: "anti-spam engineers",
      },
    ],
    limitations: [
      "Standards cover Russian, Ukrainian, Bulgarian, and Serbian — other Cyrillic-script languages are not included.",
      "Several standards are lossy in one direction; GOST 7.79 System B, for example, collides ц→ts with the literal pair т+с on the way back.",
      "HTML mode caps input at roughly 3 MB and runs on the main thread, unlike the Web Worker path used for plain text.",
      "The Extended twin scope includes near-identical pairs whose rendering depends on the viewer's typeface, so swaps can look different across fonts.",
    ],
    faqs: [
      {
        question: "Which transliteration standards are covered?",
        answer:
          "Thirteen standards across Russian, Ukrainian, Bulgarian, and Serbian, including GOST 7.79-2000 System B, ISO 9, BGN/PCGN, the Ukrainian national 2010 system, Bulgaria's streamlined 2009 law, and Gaj's Latin with an ASCII variant for Serbian.",
      },
      {
        question: "What are visual twins and why do they matter?",
        answer:
          "Visual twins are Latin and Cyrillic letters that render identically, such as Latin e and Cyrillic е. Spoofed links and filtered spam often mix them, so Visual Twins mode swaps them in place while Analyze & Detect highlights mixed-script words.",
      },
      {
        question: "What is the difference between the Strict and Extended homoglyph scope?",
        answer:
          "Strict swaps only twins that are pixel-identical in standard upright fonts; Extended adds near-identical pairs whose appearance depends on the typeface. Choose Strict for security analysis where every replacement must be unarguable.",
      },
      {
        question: "Will conversion preserve my HTML markup?",
        answer:
          "Yes. In HTML mode the engine touches text nodes only and leaves tags and attributes untouched, up to roughly 3 MB of input, and analysis in that mode ignores markup entirely.",
      },
      {
        question: "Why does the tool report ambiguity counts?",
        answer:
          "Some standards are lossy on the way back: in GOST 7.79 System B, ц maps to ts, which collides with the literal letter pair т+с. The badge counts every sequence where more than one Cyrillic source could have produced the Latin output shown.",
      },
    ],
  },

  "spintax-studio": {
    primaryIntent:
      "prove a spintax template is valid, know its exact variant capacity, and reproduce a fixed batch of unique versions on demand",
    introduction:
      "Spintax Studio validates nested spintax templates, counts the exact number of unique combinations they contain, and generates reproducible batches of unique versions from a numeric seed. Cold-email and campaign operators use it to confirm a template can actually deliver the variant volume they promise without generating duplicates. Parsing, counting, and generation all run in your browser, campaign macros and square-bracket tokens are protected from spinning, and neither templates nor outputs are retained.",
    benefits: [
      {
        title: "Validation with locations",
        body: "Malformed spintax is reported with the exact position and message, so unmatched braces get fixed in seconds rather than being discovered after a campaign ships.",
      },
      {
        title: "Exact capacity math",
        body: "The combination count multiplies every group including nested ones, telling you the true variant ceiling before you promise volume to a client.",
      },
      {
        title: "Reproducible batches",
        body: "A numeric seed makes the same template regenerate the same versions in the same order, which keeps batches reviewable and archivable.",
      },
      {
        title: "Token-safe by design",
        body: "Braces without a pipe, such as {a,12} merge fields, and square-bracket tokens like [username] are never spun, so campaign macros inside templates survive intact.",
      },
    ],
    steps: [
      {
        title: "Paste your template",
        body: "Enter spintax such as {Hello|Hi} [username] into the source box, or press Sample to load a demonstration template with nested groups.",
      },
      {
        title: "Fix any reported errors",
        body: "If validation fails, the error list shows the position and message for each problem, such as unbalanced braces, so you can correct the template in place.",
      },
      {
        title: "Choose the version count",
        body: "Enter how many unique versions you want, up to 5,000. If the template has fewer combinations than requested, generation clamps and tells you.",
      },
      {
        title: "Note the seed",
        body: "Copy or save the seed value before generating — the same seed with the same template always reproduces the identical batch later.",
      },
      {
        title: "Generate and review",
        body: "Press Generate unique versions and check the summary line for the exact combination count, how many versions were produced, and any clamping notice.",
      },
      {
        title: "Copy or export",
        body: "Copy each version individually, copy the whole batch, or download a TXT file where versions are separated by ===== lines.",
      },
    ],
    example: {
      input: "{Hi|Hello} [username], your report is ready.",
      output:
        "Exact combinations: 2. With any fixed seed, the batch contains both unique versions — for example \"Hi [username], your report is ready.\" and \"Hello [username], your report is ready.\"",
      explanation:
        "The single group {Hi|Hello} contributes 2 options, the [username] token is never spun, and 2 options in one group multiply out to exactly 2 combinations.",
    },
    useCases: [
      {
        title: "Pre-flight campaign checks",
        body: "Validate nested templates and confirm the combination count covers the planned send volume before scheduling.",
        audience: "cold-outreach operators",
      },
      {
        title: "Reproducible QA",
        body: "Regenerate an identical version set from a saved seed so a reviewer signs off on exactly what will be sent.",
        audience: "content QA teams",
      },
      {
        title: "Macro-safe templating",
        body: "Spin copy that contains merge fields like [username] or {first_name} without corrupting a single token.",
        audience: "email template builders",
      },
    ],
    limitations: [
      "The tool recombines the alternatives you wrote — it does not generate synonyms or rewrite copy for you.",
      "Generation is capped at 5,000 versions per run and always clamps to the template's real combination count.",
      "Validation covers spintax syntax and structure, not grammar or readability of the resulting variants.",
      "A single template with effectively unlimited combinations still cannot exceed what its groups mathematically produce.",
    ],
    faqs: [
      {
        question: "How are combination counts computed for nested spintax?",
        answer:
          "The parser multiplies the option counts of every group, including groups nested inside other groups, so {a|b{c|d}} yields exactly four combinations. The figure is a mathematical product of your template, not an estimate.",
      },
      {
        question: "Why did I get fewer versions than I requested?",
        answer:
          "Generation clamps to the number of distinct combinations the template actually contains. If you ask for 500 versions of a template with 120 combinations, you receive 120 unique versions plus a warning that says so.",
      },
      {
        question: "Will my email macros like {first_name} be preserved?",
        answer:
          "Yes. Braces without a pipe, such as {a,12} or campaign merge fields, are treated as literal tokens and never spun, and square-bracket tokens like [username] are likewise left untouched.",
      },
      {
        question: "What does the seed control?",
        answer:
          "The seed drives a deterministic generator: the same template with the same seed always produces the same versions in the same order, which makes batches reproducible for review, A/B archiving, or debugging.",
      },
      {
        question: "How many versions can I generate in one run?",
        answer:
          "Up to 5,000 per run, additionally capped at the template's real combination count so every version is unique. The TXT export separates versions with ===== lines for import into sending tools.",
      },
    ],
  },

  "text-diff": {
    primaryIntent:
      "pinpoint exactly what changed between two versions of a text at line, word, or character resolution",
    introduction:
      "Text Diff Checker compares two texts and marks every addition, removal, and unchanged region — side by side at line level, or inline at word and character level. Proofreaders checking an edit, QA comparing two spin versions, and translators verifying that a translated creative kept the same structure all rely on it. The comparison engine runs entirely in your browser, so both texts stay on your machine and nothing is retained.",
    benefits: [
      {
        title: "Three resolutions",
        body: "Line mode yields a review-style side-by-side table, while word and character modes render inline highlights that pinpoint a single-letter edit inside an unchanged sentence.",
      },
      {
        title: "Meaningful controls",
        body: "Ignore case and collapse whitespace when formatting differences should not count, so re-indented text or re-spaced copy compares cleanly.",
      },
      {
        title: "Instant orientation",
        body: "Live counters for additions, removals, and unchanged units sit beside a Swap button that reverses which text is the baseline without retyping.",
      },
      {
        title: "Stays on your machine",
        body: "Diffing happens in the browser with no upload and no retention, which matters when the material is unreleased copy or a confidential draft.",
      },
    ],
    steps: [
      {
        title: "Paste both versions",
        body: "Put the original text in the left pane and the changed text in the right pane. The diff recalculates as you type.",
      },
      {
        title: "Pick the granularity",
        body: "Select Lines for the side-by-side table, or Words or Characters for the inline view with highlighted insertions and strikethrough deletions.",
      },
      {
        title: "Adjust the comparison switches",
        body: "Toggle 'Ignore case' and 'Ignore whitespace' when capitalization or spacing changes should not register as differences.",
      },
      {
        title: "Read the counters",
        body: "The header shows live counts of added, removed, and unchanged units so you can size up the edit before reading the detail.",
      },
      {
        title: "Swap the baseline",
        body: "Press Swap to exchange the two panes when you want to read the change in the opposite direction.",
      },
    ],
    example: {
      input: "Left: \"Hello world\\nSecond line\"  ·  Right: \"Hello there\\nSecond line\"",
      output:
        "Side-by-side rows: one removed row (\"Hello world\"), one added row (\"Hello there\"), one unchanged row (\"Second line\"). Counters: 1 addition, 1 removal, 1 unchanged.",
      explanation:
        "The LCS engine matches the identical second line and treats the edited first line as a deletion paired with an insertion, which is why a single edited line counts as one removal plus one addition.",
    },
    useCases: [
      {
        title: "Proofreading passes",
        body: "Character granularity exposes a single changed letter or doubled word that a line-level read would hide.",
        audience: "editors and proofreaders",
      },
      {
        title: "Spin-version QA",
        body: "Confirm that generated spintax versions differ exactly where variation was intended and stay identical everywhere else.",
        audience: "campaign QA teams",
      },
      {
        title: "Translation structure checks",
        body: "Compare a translated creative against its source layout with whitespace differences ignored, so reflow alone does not register as edits.",
        audience: "localization reviewers",
      },
    ],
    limitations: [
      "Each side is capped at 6,000 comparison units — lines, words, or characters depending on the mode — with a clear error beyond that.",
      "There is no file upload or export; paste text and read or screenshot the highlighted result.",
      "In words mode, any whitespace run is treated as equivalent to any other, so spacing-only reformatting is invisible by design.",
      "A modified line always counts as one removal plus one addition — there is no separate 'changed' category.",
    ],
    faqs: [
      {
        question: "When should I switch granularity from lines to words or characters?",
        answer:
          "Lines mode gives a code-review-style side-by-side table best for structural edits, while words and characters render an inline paragraph with highlighted insertions and struck-through deletions. Drop to characters to localize a single typo inside an otherwise identical sentence.",
      },
      {
        question: "A line changed — why does it count as one addition plus one removal?",
        answer:
          "The LCS engine treats a modified line as a deletion paired with an insertion, so the counters report 1 added and 1 removed rather than inventing a 'changed' category. The side-by-side table shows the pair on adjacent rows.",
      },
      {
        question: "What does the ignore-whitespace switch actually change?",
        answer:
          "It collapses whitespace runs to single spaces and trims the ends, so indentation or spacing edits stop registering as differences. In words mode, any whitespace run matches any other run, which suits comparing reformatted text.",
      },
      {
        question: "How large can the two texts be?",
        answer:
          "Each side is limited to 6,000 comparison units — lines in lines mode, or words and characters in the finer modes. Exceeding the cap produces an explicit error message instead of a hanging browser tab.",
      },
      {
        question: "Is the text I paste compared on a server?",
        answer:
          "No. Diffing runs entirely in your browser, nothing is uploaded to ToolHub or any provider, and neither the inputs nor the results are retained once you leave the page.",
      },
    ],
  },

  goodwords: {
    primaryIntent:
      "produce positive on-topic text in 28 languages that verifiably hits a requested character, word, sentence, or line count",
    introduction:
      "GoodWords generates positive, on-topic text in 28 languages with a verified character, word, sentence, or line count. Marketers producing multilingual microcopy and creators filling exact-length slots use the compliance badge to trust the length without recounting by hand. Generation is only available when the deployment has a supported Gemini API key configured — if it is missing, the tool reports a setup state rather than failing. Your language, format, count target, and topic travel through ToolHub's server to Google Gemini, and ToolHub keeps no copy.",
    benefits: [
      {
        title: "Counts you can trust",
        body: "Every draft is recounted server-side against your target with up to three verification attempts, and the badge states whether the result is a 100% Match, Close Match, or Off Target.",
      },
      {
        title: "28 languages",
        body: "Generate in the language your audience actually reads, with browser speech synthesis playback available for the matching locale when you want to hear it.",
      },
      {
        title: "Iterate deliberately",
        body: "The Variation button sends the previous text back as context, producing a fresh take on the same brief instead of restarting from nothing.",
      },
      {
        title: "Practical output handling",
        body: "Copy, listen, share through the native share sheet, download as TXT, and keep the last ten generations in local history for later reuse.",
      },
    ],
    steps: [
      {
        title: "Pick the language",
        body: "Select from 28 languages in the Target Language dropdown, each listed with its native name.",
      },
      {
        title: "Choose a content format",
        body: "Click one of the content format tiles — the selected tile is highlighted and its description explains what shape the output takes.",
      },
      {
        title: "Set the count constraint",
        body: "Choose characters, words, sentences, or lines, then move the slider or type an exact number in the numeric field. Each unit has its own sensible range.",
      },
      {
        title: "Enter your topic",
        body: "Type the subject the text should be about; only the language, format, count, and topic are sent for generation.",
      },
      {
        title: "Generate and verify",
        body: "Press Generate and read the compliance badge plus the metadata line showing the model, verification attempts, and elapsed time.",
      },
      {
        title: "Use the output",
        body: "Copy, listen, save to the local history, share, download as TXT, or press Variation to regenerate from the current text as context.",
      },
    ],
    useCases: [
      {
        title: "Exact-length microcopy",
        body: "Fill a character-limited slot with positive on-brand text and rely on the 100% Match badge instead of trimming by hand.",
        audience: "marketers",
      },
      {
        title: "Multilingual content fills",
        body: "Produce comparable-length copy across several of the 28 supported languages for parallel campaigns.",
        audience: "localization managers",
      },
      {
        title: "Warm variations at volume",
        body: "Generate a fresh variation of a previous text when the first draft is close but not quite right.",
        audience: "content creators",
      },
    ],
    limitations: [
      "Generation is available only when the deployment has a supported Gemini API key configured; without it the tool shows a setup state and is unavailable, not broken.",
      "Output quality and latency depend on Google Gemini, an external provider outside ToolHub's control.",
      "Count compliance is verified with up to three attempts, so a result can legitimately land as Close Match or Off Target.",
      "The topic prompt and any prior variation text are sent to Google Gemini — do not paste confidential material you would not share with that provider.",
      "Local history keeps only the last ten generations and lives in this browser's storage.",
    ],
    faqs: [
      {
        question: "Why does the tool say setup is required instead of generating?",
        answer:
          "Generation depends on a supported Gemini API key configured in the deployment. Without it the studio deliberately stays unavailable rather than erroring — the deployment operator must add the key before any generation can run.",
      },
      {
        question: "What exactly is sent to Google Gemini?",
        answer:
          "Your language and format choices, the requested count constraint, the topic prompt, and optionally the previous text when you press Variation. The request travels through ToolHub's server, which caches neither prompts nor results.",
      },
      {
        question: "How reliable is the exact count?",
        answer:
          "Each draft is recounted server-side against your target with up to three automatic verification attempts. The badge reports the outcome as 100% Match, Close Match, or Off Target, so you always know whether the constraint held.",
      },
      {
        question: "What can I do with a finished text?",
        answer:
          "Listen to it through browser speech synthesis in the selected language, save it to a local history of the last ten generations, share it via the native share sheet, download it as TXT, or request a fresh variation of it.",
      },
      {
        question: "Which count constraints can I target?",
        answer:
          "Characters, words, sentences, or lines — pick the type first and the slider plus numeric field adapt to that unit's range. The verification recount uses the same unit, so a 100-word request is checked as words, not characters.",
      },
    ],
  },
  "utm-stripper": {
    primaryIntent:
      "remove campaign and click identifiers from URL batches while protecting parameters that partners still require",
    introduction:
      "UTM & Tracking Stripper cleans tracking parameters from a pasted list of URLs directly in your browser. It removes utm_* names plus a documented set of click identifiers, lets you whitelist parameters a partner still needs, and exports the cleaned list with a CSV audit report. Parsing is syntactic only: no request is ever made to the links, so nothing leaves your device and no destination is fetched or verified.",
    benefits: [
      {
        title: "Auditable removals",
        body: "Every result records which keys were removed and which were kept, and the CSV report preserves that detail for review.",
      },
      {
        title: "Whitelist before you strip",
        body: "Protect partner-required names like utm_source; whitelist matching is case-insensitive and overrides both defaults and custom entries.",
      },
      {
        title: "Encoding left intact",
        body: "Query segments are edited in place, so parameter order, percent-encoding, plus signs and fragments survive instead of being re-serialized.",
      },
      {
        title: "Batch friendly, duplicate safe",
        body: "Paste newline, comma or whitespace separated lists; duplicate URLs stay in their original order and malformed lines are flagged rather than dropped.",
      },
    ],
    steps: [
      {
        title: "Paste or open the link batch",
        body: "Drop URLs into the input pane or open a .txt or .csv file; newlines, commas and whitespace are accepted as separators.",
      },
      {
        title: "Whitelist required parameters",
        body: "Add names that must survive, such as a partner's utm_source, in the whitelist field; matching ignores case.",
      },
      {
        title: "Add custom strip names",
        body: "List any extra parameter names your organization wants removed beyond the defaults; whitelisted names still win.",
      },
      {
        title: "Check the tracker disclosure",
        body: "Open the default tracker list to see every exact name removed alongside the utm_ prefix rule before you trust the output.",
      },
      {
        title: "Review counts and line details",
        body: "Read the total, changed and invalid tiles, then expand line details to see removed keys and the cleaned URL for each row.",
      },
      {
        title: "Copy or download results",
        body: "Copy the cleaned URL list for immediate use, or download the CSV report with original, cleaned, status and removed parameter columns.",
      },
    ],
    example: {
      input:
        "https://shop.example/p?id=7&utm_source=newsletter&utm_medium=email&fbclid=abc",
      output: "https://shop.example/p?id=7",
      explanation:
        "Verified engine output. Removed parameters in order: utm_source=newsletter, utm_medium=email, fbclid=abc. The id=7 parameter is kept in its original position, and the cleaned URL is exactly https://shop.example/p?id=7.",
    },
    useCases: [
      {
        title: "Campaign link hygiene",
        body: "Strip newsletter and ad click identifiers from a launch batch before the links go into a CMS, email template or shared document.",
        audience: "content teams",
      },
      {
        title: "Partner-safe cleaning",
        body: "Keep a required utm_source visible while removing the rest of the tracking set, so attribution agreements survive the cleanup.",
        audience: "marketers and affiliate managers",
      },
      {
        title: "Private sharing",
        body: "Remove click identifiers before posting links publicly so readers are not carrying your campaign trail into their own sessions.",
        audience: "privacy-conscious sharers",
      },
    ],
    limitations: [
      "Cleaning is syntactic only; the tool never requests a URL, so redirects, canonical tags and server-side tracking are outside its view.",
      "The tracker list is editorial rather than exhaustive, and app-specific parameter names must be added through the custom strip field.",
      "Whitelist entries override both default and custom rules, so an over-broad whitelist can leave tracking parameters in place.",
      "Input is split on commas as well as whitespace, so a raw comma inside a URL should be percent-encoded before pasting.",
    ],
    faqs: [
      {
        question: "Does this tool check where the cleaned links lead?",
        answer:
          "No. It only edits URL text in your browser and never fetches a destination, so redirects, landing page tags and server-side tracking remain unverified.",
      },
      {
        question: "Which parameters are removed by default?",
        answer:
          "All names beginning with utm_ plus the documented exact list, which includes fbclid, gclid, dclid, gbraid, wbraid, msclkid, mc_cid, mc_eid and others shown in the tracker disclosure.",
      },
      {
        question: "What happens if I whitelist utm_source?",
        answer:
          "The whitelist wins over both the utm_ prefix rule and the default list, so utm_source survives on every URL while other matching trackers are still removed. Matching ignores case.",
      },
      {
        question: "Are duplicate URLs removed from my batch?",
        answer:
          "No. Duplicate lines are kept in their original order so the output aligns with the input. Only parameter removal changes the URLs; the CSV report includes every row.",
      },
      {
        question: "How are malformed URLs handled?",
        answer:
          "A relative or malformed line is preserved exactly as pasted and marked invalid in the counts and CSV report, so a typo never silently deletes a link.",
      },
    ],
  },

  "ics-builder": {
    primaryIntent:
      "generate a deterministic single-event iCalendar file from explicit fields, then inspect existing VEVENT text without uploading event details",
    introduction:
      "iCalendar Event Builder creates the text of an importable .ics event from explicit UID, timestamp, date, attendee, and reminder fields, and checks pasted VEVENT blocks for common structural problems. It is for people who need to inspect the calendar payload rather than send invitations through a service. The .ics is built locally in your browser, and nothing is uploaded to ToolHub or a calendar provider. Each generated file contains one event, so recurring series are not authored or expanded. UTC output is deterministic, while floating local time, all-day dates, daylight-saving transitions, and the importing calendar's timezone settings still deserve an import test.",
    benefits: [
      {
        title: "See the calendar payload",
        body: "Every field is rendered as readable iCalendar text, including escaped SUMMARY and LOCATION values, UTC date stamps, display alarms, and CRLF line endings, so the result can be reviewed before download.",
      },
      {
        title: "Repeatable event identity",
        body: "Fixed UID, DTSTAMP, and SEQUENCE values make regeneration deterministic, while mailto normalization keeps organizer and attendee properties consistent without contacting either address.",
      },
      {
        title: "Escaping and folding built in",
        body: "Commas, semicolons, backslashes, and newlines in text fields are escaped, and long content lines fold at 75 UTF-8 bytes with continuation whitespace.",
      },
      {
        title: "Structural second opinion",
        body: "Paste an existing calendar to count VEVENT blocks, inspect the first event's key fields, and surface missing UID, DTSTAMP, DTSTART, or SUMMARY values plus duplicate UIDs.",
      },
    ],
    steps: [
      {
        title: "Enter stable event identity",
        body: "Provide a UID that belongs to this event and a DTSTAMP for when the calendar object is created; reuse them when regenerating the same revision so output stays byte-for-byte stable.",
      },
      {
        title: "Choose date semantics",
        body: "Set DTSTART and optional DTEND, then select UTC for an unambiguous instant, floating local time for a device-zone value, or all-day mode for VALUE=DATE fields. Check that the end is not before the start.",
      },
      {
        title: "Describe the occurrence",
        body: "Add the summary plus optional description, location, URL, organizer, attendee, status, transparency, and sequence. Text escaping is applied by the builder, and an existing mailto prefix is removed before canonical mailto properties are written.",
      },
      {
        title: "Set an optional display reminder",
        body: "Enter reminder minutes as a non-negative number to add a VALARM with a whole-minute trigger. Leave it unset for no alarm; this creates calendar text only and never delivers a notification itself.",
      },
      {
        title: "Build and inspect the VEVENT",
        body: "Generate the calendar, review each CRLF-delimited line, and copy or download the .ics text. Long lines are folded automatically, so account for leading spaces when comparing against unfolded notes.",
      },
      {
        title: "Validate before importing",
        body: "Paste calendar text into the validator to count events and inspect structural warnings. Treat warnings as a sanity check, then import the file into the target calendar to confirm timezone, alarm, and client-specific behavior.",
      },
    ],
    example: {
      input:
        '{"uid":"roadmap-20261215@toolhub.example","dtstamp":"2026-12-10T09:15:30Z","dtstart":"2026-12-15T14:30:00Z","dtend":"2026-12-15T15:45:00Z","summary":"Roadmap, review","description":"Bring notes\\nand decisions","location":"Room 3; west","reminderMinutes":10,"utc":true}',
      output: [
        "BEGIN:VCALENDAR",
        "PRODID:-//ToolHub//EN",
        "VERSION:2.0",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        "UID:roadmap-20261215@toolhub.example",
        "DTSTAMP:20261210T091530Z",
        "DTSTART:20261215T143000Z",
        "DTEND:20261215T154500Z",
        "SUMMARY:Roadmap\\, review",
        "DESCRIPTION:Bring notes\\nand decisions",
        "LOCATION:Room 3\\; west",
        "TRANSP:OPAQUE",
        "SEQUENCE:0",
        "BEGIN:VALARM",
        "TRIGGER:-PT10M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Reminder",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
      explanation:
        "Verified against buildIcs with this exact input in a scratch Vitest run. UTC mode writes both instants with a trailing Z, SUMMARY and LOCATION escape the comma and semicolon, and the description line break becomes a literal \\n sequence. The 10-minute reminder creates the VALARM, and the returned output string ends with CRLF after END:VCALENDAR.",
    },
    useCases: [
      {
        title: "Calendar handoff without a plugin",
        body: "Send a reviewed .ics payload to a teammate or attach it to a release ticket when the receiving system can import a file but should not receive account access.",
        audience: "developers and operations teams",
      },
      {
        title: "Reproducible event fixtures",
        body: "Generate the same VEVENT bytes in test fixtures or documentation from fixed UID and DTSTAMP values, then vary one field at a time to exercise parsers.",
        audience: "QA engineers and technical writers",
      },
      {
        title: "Calendar payload inspection",
        body: "Check an exported event for missing identity fields or duplicate UIDs before filing an import problem with a calendar vendor.",
        audience: "support engineers and calendar administrators",
      },
    ],
    limitations: [
      "Each generated file contains one VEVENT. RRULE, RDATE, EXDATE, recurrence expansion, and VTIMEZONE components are not authored, so a recurring series must be handled elsewhere.",
      "Floating local mode formats through the browser's timezone but writes neither TZID nor VTIMEZONE; the same input can therefore export a different wall-clock value on devices in different zones.",
      "All-day values use UTC date parts from the parsed input. Date-time strings near midnight can land on an unexpected calendar date, so date-only input is the safer choice.",
      "The validator checks only VEVENT count, a few required-field warnings, a basic DTSTART shape, and duplicate UIDs; it does not prove full RFC 5545 compliance or predict every client's import behavior.",
      "No invitation is sent and no calendar account is contacted. ORGANIZER and ATTENDEE are text properties only, and reminder delivery depends entirely on the importing application.",
    ],
    faqs: [
      {
        question: "Does this tool upload my event or send invitations?",
        answer:
          "No. buildIcs and parseIcs run in the browser, and the page only produces or inspects text. Nothing is uploaded, and ORGANIZER or ATTENDEE values never cause email delivery.",
      },
      {
        question: "Can I create a weekly recurring event?",
        answer:
          "Not in the generated VEVENT. The builder has no recurrence rule field and emits no RRULE, RDATE, or EXDATE, so use a calendar application for the series and verify any externally added recurrence separately.",
      },
      {
        question: "What is the difference between UTC and floating local output?",
        answer:
          "UTC mode writes an instant such as 20261215T143000Z. Floating mode writes local date and time components without TZID, so it is not tied to an unambiguous instant until a calendar interprets it.",
      },
      {
        question: "Why do commas and semicolons have backslashes in the file?",
        answer:
          "RFC 5545 TEXT values reserve those characters. The builder escapes them, along with backslashes and line breaks, so a SUMMARY like Roadmap, review is stored as SUMMARY:Roadmap\\, review and reads back correctly in a parser.",
      },
      {
        question: "Will a generated reminder always appear?",
        answer:
          "A non-negative reminder setting adds a DISPLAY VALARM with a whole-minute trigger, but the importing calendar controls whether alerts are enabled, shown, or suppressed. Import a sample event and check that client before relying on it.",
      },
    ],
  },
"thread-splitter": {
    primaryIntent:
      "divide a long draft into numbered, limit-aware posts at readable boundaries without publishing anything",
    introduction:
      "Paste a long draft, choose a platform preset or custom character limit, and split it into a numbered sequence that is ready for review and copying. The splitter prefers paragraph and sentence boundaries, falls back to word boundaries, and reserves room for numbering so the final sequence stays within the selected limit. X, Bluesky, Mastodon, LinkedIn, and custom targets are supported, with code-point character counts and warnings for unavoidable hard splits. Drafts and generated posts stay in browser memory; nothing is published, scheduled, or uploaded.",
    benefits: [
      {
        title: "Numbering that fits the limit",
        body: "The splitter calculates prefix widths to a fixed point, so a sequence that crosses from 9/9 to 10/10 or 99/100 still reserves the right amount of space.",
      },
      {
        title: "Readable split preferences",
        body: "Paragraph breaks come first, then sentence and word boundaries, before the engine resorts to splitting an unusually long token.",
      },
      {
        title: "Platform presets and custom targets",
        body: "Choose X at 280, Bluesky at 300, Mastodon at 500, LinkedIn at 3000, or enter a custom limit for another destination.",
      },
      {
        title: "Explicit hard-split warnings",
        body: "Long URLs, unbroken strings, and prefixes that consume too much of a tiny limit are flagged instead of being silently truncated or dropped.",
      },
    ],
    steps: [
      {
        title: "Paste the long draft",
        body: "Enter the source text or open a text file, then check the source character count before choosing how the sequence should be divided.",
      },
      {
        title: "Choose a destination limit",
        body: "Select a platform preset or Custom and enter a positive character limit. The limit includes both the post body and any numbering prefix.",
      },
      {
        title: "Set the numbering style",
        body: "Choose 1/n, [1/n], 1., or no numbering. Numbered output reserves enough room for the final total before splitting the text.",
      },
      {
        title: "Review boundaries and warnings",
        body: "Read each post, its code-point count, and any hard-split warning. Adjust the draft or limit when a URL, mention, or word needs manual handling.",
      },
      {
        title: "Copy or download the sequence",
        body: "Copy an individual post for immediate publishing, copy the full sequence, or download a text file. No post is sent to a social network.",
      },
    ],
    example: {
      input: "First thought. Second thought.",
      output: "1/2 First thought.\n\n2/2 Second thought.",
      explanation:
        "With a custom 20-character limit and 1/n numbering, the splitter prefers the sentence boundary and produces two numbered posts. The numbering reserves the 1/2 and 2/2 prefixes before calculating the available body length.",
    },
    useCases: [
      {
        title: "Technical thread drafting",
        body: "Break a release explanation into reviewable posts while keeping commands, URLs, and numbering visible before copying each item to a publishing tool.",
        audience: "developer advocates and maintainers",
      },
      {
        title: "Cross-network adaptation",
        body: "Compare the same source against X, Bluesky, Mastodon, and LinkedIn limits, then adjust wording where a link or phrase creates an awkward split.",
        audience: "social media editors",
      },
      {
        title: "Newsletter teaser sequences",
        body: "Turn a short announcement into a numbered set of posts with predictable counts and a downloadable archive of the exact reviewed sequence.",
        audience: "content marketers",
      },
    ],
    limitations: [
      "Splitting is heuristic. Sentence detection, links, mentions, Markdown, and emoji sequences can produce boundaries that need manual review before publishing.",
      "Counts use Unicode code points rather than each platform's exact weighting rules, so URLs, emoji, handles, and other special entities can consume a different allowance on the destination.",
      "An overlong URL or unbroken token can exceed the preferred boundary strategy and require a hard split, which is flagged but may make the content unusable.",
      "The tool prepares text only. It has no account connection, publishing, scheduling, media upload, or per-network preview capability.",
      "Numbering consumes part of the selected limit, so very small custom limits can be rejected when no body text would fit beside the prefix.",
    ],
    faqs: [
      {
        question: "Does the splitter publish or schedule the posts?",
        answer:
          "No. It prepares local text for review and copying only. No social account is contacted, and no post, schedule, or media is sent to a network.",
      },
      {
        question: "Why can the numbering change the total number of posts?",
        answer:
          "Number prefixes consume characters from each post. The engine recalculates the prefix width as the total grows, reaching a fixed point so 9/9 becoming 10/10 does not overflow the limit.",
      },
      {
        question: "Will every post end exactly at the platform limit?",
        answer:
          "No. The splitter favors readable paragraph, sentence, and word boundaries within the limit rather than filling every remaining character. Code-point counts are also only an approximation of platform-specific weighting.",
      },
      {
        question: "What happens to a URL longer than the selected limit?",
        answer:
          "If no readable boundary can make it fit, the engine hard-splits the token and marks the affected posts with a warning. Review or shorten that URL before publishing the sequence.",
      },
      {
        question: "Can I use a limit for a network that is not listed?",
        answer:
          "Yes. Choose Custom and enter a positive whole-number limit. The same boundary and numbering logic applies, but platform-specific counting and formatting rules remain your responsibility.",
      },
    ],
  },

"text-inspector": {
  primaryIntent:
    "measure code points, words, lines, UTF-8 bytes, hidden characters, and Unicode normalization status for pasted text",
  introduction:
    "Paste or open up to 2 MB of text in Text Inspector to get a single report of code points, UTF-16 code units, grapheme clusters, words, sentences, lines, paragraphs, UTF-8 bytes, and average word length. The tool divides word count by fixed rates of 200 words per minute for reading and 130 for speaking, counts spaces, tabs, line breaks, and other Unicode whitespace, and lists invisible or control characters with one-based line and column positions. Unicode status reports non-ASCII code point counts plus NFC and NFD normalization differences. All analysis runs on your device in the browser; nothing is uploaded or stored.",
  benefits: [
    {
      title: "Counting rules stated plainly",
      body: "Word totals include only whitespace-separated tokens with at least one letter or number, unique words compare case-insensitively, and average word length is rounded to two decimals, so every headline number has a clear rule behind it.",
    },
    {
      title: "Hidden characters with exact positions",
      body: "Zero-width characters, bidi marks, special spaces, soft hyphens, control codes, and variation selectors are categorized and listed with code point, label, one-based line, and code point column; totals stay exact even when the list is capped at 100 items.",
    },
    {
      title: "Fixed reading and speaking estimates",
      body: "Reading time is word count divided by 200 words per minute and speaking time is word count divided by 130 words per minute, labeled in the report card so there are no hidden assumptions.",
    },
    {
      title: "Unicode normalization check",
      body: "The Unicode panel reports how many code points sit above U+007F and whether the text equals its NFC form, changes under NFC, or changes under NFD, which helps catch decomposed accents before comparison.",
    },
  ],
  steps: [
    {
      title: "Load text or open a file",
      body: "Paste into the editor or open a local .txt, .md, .csv, or .log file; input is capped at 2 MB measured in UTF-8 bytes, and larger text returns a too-large message before analysis.",
    },
    {
      title: "Run the inspection",
      body: "Choose Analyze text to compute the report; opening a file analyzes it immediately, and typing resets the previous report until you run analysis again.",
    },
    {
      title: "Read the count cards",
      body: "Check characters as code points plus UTF-16 code units, words, unique words, sentences, lines, paragraphs, UTF-8 bytes, grapheme clusters, longest word and line lengths, and average word length.",
    },
    {
      title: "Review whitespace and Unicode status",
      body: "Inspect spaces, tabs, newlines, CRLF pairs, carriage returns, and other Unicode whitespace, then check the non-ASCII code point count, NFC status, and whether NFD normalization would change the text.",
    },
    {
      title: "Examine invisible characters by position",
      body: "Open the invisible and control section to see category badges and a table of code points with labels, line numbers, and code point columns; lists over 100 findings are truncated while totals remain exact.",
    },
    {
      title: "Copy the structured summary",
      body: "Use Copy summary JSON to place the full analysis result on the clipboard as JSON for a bug ticket, review note, or downstream script.",
    },
  ],
  example: {
    input: "Hello world. hello world!\n\nSecond line.",
    output:
      "codePoints: 39, codeUnits: 39, graphemes: 39, words: 6, uniqueWords: 5, sentences: 3, lines: 3, paragraphs: 2, bytesUtf8: 39, longestWordChars: 6, longestLineChars: 25, avgWordLength: 5.5; readingMinutes: 6 / 200, speakingMinutes: 6 / 130; spaces: 4, newlines: 2; invisible.total: 0",
    explanation:
      "Verified against analyzeText in text-inspector.spec.ts (the exact counts, averages, and timing test plus the whitespace assertions for the same sample). Pure punctuation is excluded from words, the blank line splits the two non-blank paragraph runs, and both timing values are the word count divided by the fixed 200 and 130 words-per-minute rates.",
  },
  useCases: [
    {
      title: "Check field and payload limits",
      body: "Compare default copy, validation messages, or API test strings against character, code point, and UTF-8 byte ceilings before a release ships.",
      audience: "product managers and QA testers",
    },
    {
      title: "Audit transcripts and scripts",
      body: "Spot stray control codes, special spaces, and decomposed accents in transcripts from meeting tools, then read the fixed-rate speaking estimate before a recording session.",
      audience: "video editors and content producers",
    },
    {
      title: "Review suspicious messages for hidden characters",
      body: "Locate zero-width space, bidi override, and soft hyphen code points at exact line and column positions when inspecting pasted messages or links from an untrusted source.",
      audience: "security reviewers and support agents",
    },
    {
      title: "Verify Unicode normalization of identifiers",
      body: "Confirm whether pasted identifiers, names, or search terms are NFC normalized or use decomposed sequences that can create duplicate keys.",
      audience: "data engineers",
    },
  ],
  limitations: [
    "Input must fit in 2 MB of UTF-8 bytes; the inspector rejects larger text with a too-large result and does not analyze a partial slice.",
    "Reading and speaking times use fixed rates of 200 and 130 words per minute; the rates cannot be changed and the estimates ignore pauses, punctuation, and audience pace.",
    "Grapheme counts come from Intl.Segmenter when the browser supports it and fall back to code point counts otherwise, so older environments can report a different grapheme figure.",
    "Sentences are a heuristic split on runs of period, exclamation mark, or question mark followed by whitespace or end of input, so abbreviations, decimals, and missing punctuation can shift the count.",
    "The inspector only reports findings; it does not edit, normalize, or remove invisible characters, and byte totals reflect UTF-8 only rather than UTF-16 or database column semantics.",
    "The invisible character list shows at most 100 findings while total and per-category counts stay exact.",
  ],
  faqs: [
    {
      question: "Are the reading and speaking speeds configurable?",
      answer:
        "No. The engine divides the word count by fixed constants: 200 words per minute for readingMinutes and 130 words per minute for speakingMinutes. The report labels both rates, and the returned values are raw minutes that the interface formats as minutes and seconds.",
    },
    {
      question: "How does the tool count words and sentences?",
      answer:
        "Words are whitespace-split tokens that contain at least one Unicode letter or number, so pure punctuation tokens are excluded, and unique words are compared after lowercasing. Sentences are counted by splitting on runs of period, exclamation mark, or question mark followed by whitespace or the end of the text.",
    },
    {
      question: "Why do code points, UTF-16 code units, and graphemes differ?",
      answer:
        "Code points count each Unicode scalar value once, while UTF-16 code units follow JavaScript string length and count supplementary characters such as emoji as two. Graphemes are counted with Intl.Segmenter when available, with code points as the fallback, so an accented character written as a base plus combining mark spans two code points but one grapheme.",
    },
    {
      question: "What does the invisible character list include and why is it capped?",
      answer:
        "It covers zero-width characters, bidi controls, special spaces such as NBSP and em space, soft hyphens, control codes, and variation selectors, each with a code point, label, line, and column. The list shows at most 100 occurrences, but the total and category counts remain exact and the result marks the list as truncated.",
    },
    {
      question: "How large can the text be and what happens to opened files?",
      answer:
        "The limit is 2,097,152 bytes measured as UTF-8, and anything larger returns a too-large result with the byte length and limit. You can paste text or open local .txt, .md, .csv, or .log files, and the analysis stays on your device with no upload or storage.",
    },
    {
      question: "What does the Unicode panel tell me about normalization?",
      answer:
        "It reports the non-ASCII code point count, whether the input already equals its NFC form, whether NFC normalization would change it, and whether NFD normalization would change it. A decomposed letter plus combining mark reports isNfc false and nfcDiffers true, while a precomposed character reports isNfc true and nfdDiffers true.",
    },
    {
      question: "Does the inspector clean or normalize the text for me?",
      answer:
        "No. It only computes counts and reports findings; it never edits, recomposes, or strips characters. Apply any fix in the source application, then paste the cleaned text again to confirm the totals and status changed as expected.",
    },
  ],
},
"regex-library": {
  primaryIntent:
    "browse 23 reviewed regex patterns with match samples and statically explain pasted patterns without executing them",
  introduction:
    "Regex Pattern Library and Explainer bundles 23 curated expressions across five categories with example matches, non-matches, and caveats, plus a static explainer for pasted patterns. You can test a sample of up to 200 KB against a curated pattern ID and inspect up to 500 matches while totals stay exact, or paste an expression up to 500 characters to receive an ordered token breakdown, decoded flags, statistics, and backtracking warnings. The explainer parses characters as text and never compiles or runs the pasted regex. Curated matching and static analysis run locally on your device.",
  benefits: [
    {
      title: "Curated patterns with counterexamples",
      body: "Each entry pairs a pattern and flags with a description, at least one matching sample, at least one non-matching sample, and a caveats note, so you can see what it accepts and what it deliberately rejects before reusing it.",
    },
    {
      title: "Static token breakdown",
      body: "Pasted patterns are lexed into literals, escapes, character classes, group markers, alternations, quantifiers, anchors, dots, and backreferences, each with an index offset and plain explanation, without compiling or evaluating the expression.",
    },
    {
      title: "Flag and syntax errors with positions",
      body: "The explainer decodes d, g, i, m, s, u, and y, rejects invalid or duplicate flags, and reports unclosed groups or classes, unmatched parentheses, dangling quantifiers, malformed escapes, and over-length patterns with the offending index.",
    },
    {
      title: "ReDoS warning heuristics",
      body: "Nested quantifiers, alternation inside a repeated group, and repeated wildcard quantifiers such as .*.* trigger plain warnings, and the interface marks backtracking warnings with a ReDoS risk badge for review.",
    },
    {
      title: "Predictable limits",
      body: "Curated sample tests accept up to 204,800 bytes and list at most 500 matches while counting the exact total, and the explainer accepts patterns up to 500 characters, keeping heavy input bounded.",
    },
  ],
  steps: [
    {
      title: "Search or filter the library",
      body: "Browse all 23 patterns or narrow the list by category such as Contact & identity, Web & network, Data & formats, Tokens & security, or Text, and use the search box to match id, name, description, pattern, or category text.",
    },
    {
      title: "Read the pattern details",
      body: "Select an entry to see its description, exact pattern text, flags, caveats, example matches, and example non-matches; use Copy pattern to take the expression into your editor.",
    },
    {
      title: "Test a sample against a curated entry",
      body: "Paste or type sample text and choose Test sample. Matching runs only for the selected curated pattern ID, accepts up to 200 KB, lists the first 500 matches with values and start indexes, and reports the exact total when truncated.",
    },
    {
      title: "Paste a regex into the explainer",
      body: "Switch to the Explainer tab, enter a pattern of at most 500 characters and optional flags, and choose Explain; the text is tokenized and never compiled or executed as a regular expression.",
    },
    {
      title: "Read the explanation and warnings",
      body: "Review the summary, stats, decoded flags, ordered token table, and any warnings such as nested quantifiers or alternation inside a repeated group, together with the ReDoS risk badge when backtracking language appears.",
    },
    {
      title: "Copy the static explanation",
      body: "Use Copy explanation to copy a plain-text report with summary, stats, flags, tokens, and warnings into review notes, or copy a curated pattern directly from its detail card.",
    },
  ],
  example: {
    input: "Pattern: ^\\d{3}-\\d{2}-\\d{4}$ with no flags",
    output:
      "10 tokens: ^ anchor; \\d escape; {3} quantifier; - literal; \\d escape; {2} quantifier; - literal; \\d escape; {4} quantifier; $ anchor. Summary starts with 'Matches:'. Warnings: []. Stats: groups 0, charClasses 0, quantifiers 3, tokens 10, length 19.",
    explanation:
      "Static lexer output from explainRegex in explain.spec.ts (the test that explains anchors, escapes, quantifiers, and literals). The pattern is parsed as text and never compiled or run; the three escape tokens are \\d, the two hyphens are literal tokens, the quantifiers are {3}, {2}, and {4}, and an anchored pattern of this shape raises no warnings.",
  },
  useCases: [
    {
      title: "Adopt a reviewed validation pattern",
      body: "Start from a curated entry such as email-practical, url-slug, or hex-color, read its caveats, then adapt its anchors or length limits in your own code instead of drafting from scratch.",
      audience: "web developers and form builders",
    },
    {
      title: "Review regex changes in a pull request",
      body: "Paste an unfamiliar pattern into the explainer and check its token list and backtracking warnings before approving it, keeping in mind that nothing is compiled or executed during the review.",
      audience: "code reviewers and maintainers",
    },
    {
      title: "Document a rule in plain language",
      body: "Copy the static explanation report into a specification so support staff and engineers share the same token-by-token reading of a matching rule.",
      audience: "technical writers and operations teams",
    },
    {
      title: "Test curated patterns on sample text",
      body: "Run a curated pattern against a representative sample up to 200 KB, check match values and indexes, and see whether the 500-match list cap truncated the output.",
      audience: "QA engineers",
    },
  ],
  limitations: [
    "The explainer is a static lexer only; it never compiles, evaluates, or runs the pasted pattern, so engine-specific semantics and runtime behavior are not tested.",
    "ReDoS warnings are shape-based heuristics for nested quantifiers, repeated alternations, and repeated wildcards; they can miss risky patterns or flag expressions that behave safely in practice.",
    "Curated sample matching runs only against the 23 built-in pattern IDs, uses the browser JavaScript regular expression engine (all built-in entries have empty flags), and is not a general regex tester.",
    "The curated examples and caveats describe syntax only; patterns such as email-practical, phone-e164, uuid-v4, jwt-shape, and aws-access-key-id do not validate real-world existence, checksums, signatures, or allocation.",
    "Limits are fixed at 204,800 UTF-8 bytes per sample, 500 listed matches while the total remains exact, and 500 characters per explained pattern; input beyond those bounds is rejected.",
    "The library covers common validation and extraction shapes only; it is not an exhaustive catalog, and some entries depend on JavaScript lookbehind or named groups.",
  ],
  faqs: [
    {
      question: "Does the explainer ever execute the regex I paste?",
      answer:
        "No. explainRegex reads the pattern character by character and returns tokens, a summary, stats, warnings, and flag meanings without creating a RegExp object or calling eval. Only the curated library entries are compiled and matched, and only when you invoke Test sample on a selected pattern.",
    },
    {
      question: "Which regular expression flags are recognized?",
      answer:
        "The explainer accepts d for indices, g for global, i for case-insensitive, m for multiline anchors, s for dot matching newline, u for unicode, and y for sticky. Any other letter or a repeated flag returns an error with the index of the offending character.",
    },
    {
      question: "What happens when my pattern has a syntax error?",
      answer:
        "The result reports a message and a character index instead of throwing. Examples include unclosed group, unmatched closing parenthesis, unclosed character class, quantifier has nothing to repeat, escape at end of pattern, malformed hex or unicode escapes, and patterns longer than 500 characters at index 500.",
    },
    {
      question: "What do the ReDoS warnings cover?",
      answer:
        "The lexer warns for nested quantifiers such as (a+)+$, alternation inside a repeated group such as (a|aa)+, and two or more wildcard repetitions such as .*.*; a repeated group containing a brace quantifier such as (.*){2,} also counts as nested. These are review prompts, not proof that a pattern is exploitable or safe.",
    },
    {
      question: "How does sample testing handle very large samples or many matches?",
      answer:
        "Samples are measured in UTF-8 bytes and anything above 204,800 bytes returns a too-large result before matching. When a sample produces more than 500 matches, the first 500 are listed with a warning showing the exact total, and a zero-length match advances lastIndex by one so the loop cannot stall.",
    },
    {
      question: "Are the curated patterns anchored or exhaustive validators?",
      answer:
        "It depends on the entry. Patterns such as url-slug use start and end anchors for full-string checks, while email-practical, domain-name, and others can match inside longer text, and several entries note that they are practical shapes rather than full RFC validators. Read the caveats field and add anchors or limits for your own field.",
    },
    {
      question: "What does a token index refer to?",
      answer:
        "The token index is the zero-based offset of that token inside the pattern string, not a match position in sample text. Match results from curated tests report their own zero-based index into the sample, so the two numbers belong to different strings.",
    },
  ],
},
} as const satisfies Partial<Record<ToolSlug, ToolGuide>>;