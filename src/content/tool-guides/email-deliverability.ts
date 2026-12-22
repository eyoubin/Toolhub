import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "../guide-types";

export const emailDeliverabilityGuides = {
  "creative-to-template": {
    primaryIntent:
      "turn a finished email creative into a neutral, filter-safe test template for seed and inbox-placement runs while every tag, link, and placeholder macro survives untouched",
    introduction:
      "Paste a finished campaign creative and the converter rewrites only its visible words into neutral, length-matched filler (or lorem ipsum), leaving tags, inline styles, links, images, and placeholder macros such as [username] or {a,12} exactly where they were. The result is a test template you can push through seed lists or inbox-placement checks without re-exposing offer copy. Generation happens in your browser; the creative, its links, and the template are never uploaded to ToolHub or any provider.",
    benefits: [
      {
        title: "Same layout, zero offer vocabulary",
        body: "Replacements are drawn from a bank of common, filter-safe words matched to the length of each original, so line breaks, table widths, and text-to-image ratios stay realistic while phrases like 50% OFF disappear.",
      },
      {
        title: "Protected tokens stay production-ready",
        body: "Placeholder syntax your sending platform depends on â€” [username]-style tags, {a,12} macros, and (Aa,8) patterns â€” is detected and passed through unchanged, so a template still personalizes correctly in a test send.",
      },
      {
        title: "Deterministic output when you need it",
        body: "Leave the seed field empty for a fresh template every paste, or enter a number and the same seed plus the same creative reproduces the exact same template, useful for comparing runs across filter versions.",
      },
      {
        title: "Sandboxed preview before export",
        body: "A Preview toggle renders the generated template in a sandboxed iframe so you can eyeball the layout, then copy it or download it as test-template.html (full document) or a fragment file.",
      },
    ],
    steps: [
      {
        title: "Open the converter",
        body: "Navigate to the Creative â†’ Template Converter workspace. The tool state is live â€” there is no submit button â€” and the word-source settings you last used are restored from local storage.",
      },
      {
        title: "Paste or drop the creative",
        body: "Paste the full creative HTML into the Input Â· Creative pane, or drag an .html file onto it. A file dropped on the pane loads its text straight into the editor.",
      },
      {
        title: "Choose the word source",
        body: "In the Word source select, pick Neutral words (length-matched) for the filter-safe random vocabulary or Lorem ipsum for classic filler text.",
      },
      {
        title: "Set digit handling and an optional seed",
        body: "Keep Randomize digits enabled to scramble prices and phone numbers digit-by-digit, and optionally type a numeric seed so the exact template can be regenerated later.",
      },
      {
        title: "Review the live output",
        body: "The Test template pane regenerates about a quarter-second after you stop typing, with a running count of replaced words and digits. Toggle Preview to render it in a sandboxed iframe.",
      },
      {
        title: "Copy or export the neutral template",
        body: "Use the copy button to grab the template text, or Download to save it â€” the filename is test-template.html for full documents and test-template-fragment.html for partial markup.",
      },
    ],
    useCases: [
      {
        title: "Seed-list and inbox-placement testing",
        body: "Convert a live campaign into a neutral variant so seed accounts receive the same HTML skeleton without the offer wording, isolating how infrastructure and layout affect placement.",
        audience: "deliverability engineers",
      },
      {
        title: "Sharing designs without leaking copy",
        body: "Hand an agency or teammate a template that preserves the exact structure and links of a creative while stripping its commercial text.",
        audience: "email designers",
      },
      {
        title: "Building a reusable test corpus",
        body: "Seed several variants of one creative with different numbers and keep a library of reproducible templates for regression-testing spam filters over time.",
        audience: "anti-spam researchers",
      },
    ],
    limitations: [
      "Only text nodes are rewritten â€” attribute values such as image alt text and title attributes pass through as-is.",
      "Randomized digits are scrambled per character, so a price becomes a random digit string of the same length rather than a plausible amount.",
      "The tool does not validate or repair HTML; malformed markup is carried into the template unchanged.",
      "Generation is a transformation, not a spam verdict â€” run the template through your own seed or placement pipeline to measure actual filtering.",
    ],
    faqs: [
      {
        question:
          "Will my merge tags and personalization macros still work in the generated template?",
        answer:
          "Yes. Bracketed tokens like [username], brace macros such as {a,12}, and parenthesized patterns like (Aa,8) are recognized as placeholders and copied through verbatim, so the template personalizes exactly like the original creative.",
      },
      {
        question: "Can I reproduce the same template twice?",
        answer:
          "Enter a number in the seed field before pasting. The generator uses a seeded PRNG, so an identical seed plus an identical creative always yields byte-for-byte the same template; an empty seed produces a new random result each time.",
      },
      {
        question: "Does converting change my links or images?",
        answer:
          "No. URLs, email addresses, image sources, inline styles, and the surrounding markup are excluded from rewriting â€” only human-readable words in text nodes are swapped for same-length neutral vocabulary.",
      },
      {
        question: "What actually happens to my creative when I paste it?",
        answer:
          "The conversion runs entirely in your browser with no network calls: the creative, its links, and the resulting template are never transmitted to ToolHub or any third party, and nothing is stored beyond your word-source preferences in local storage.",
      },
      {
        question: "Why does the output keep the same line lengths?",
        answer:
          "Each word is replaced by one of equal length so table cell widths, centered headlines, and text wrapping stay visually faithful to the original â€” which matters when layout is part of what you are testing.",
      },
    ],
  },
  "email-header-reverse": {
    primaryIntent:
      "reverse a captured email header block into a reusable pattern template of [smtp_date], [to], and variable-atom macros for replaying realistic campaign headers",
    introduction:
      "Drop in a real header block from any message you received and the converter re-emits it as a pattern template: the Date line becomes [smtp_date], the recipient line becomes [to], and variable words turn into atom macros such as {aAn,12}. Domains after the @ sign and atoms shorter than your cutoff stay literal, so the shape of the original message survives. Parsing runs entirely in your browser; header values are never uploaded.",
    benefits: [
      {
        title: "Headers become replayable patterns",
        body: "Variable atoms are classified into {a,x} lowercase, {A,x} uppercase, {n,x} digits, and the {an,x}, {An,x}, {aAn,x} mixed forms, turning a one-off header capture into a template your sender can fill per message.",
      },
      {
        title: "Domains and short atoms stay literal",
        body: "Everything from the @ through the domain is protected, and atoms shorter than the minimum-length cutoff (5 by default) pass through untouched, so identifying details like a sending domain never get mangled.",
      },
      {
        title: "Folded continuation lines are handled",
        body: "Headers wrapped across lines â€” the indented continuation syntax and un-indented blobs such as X-CMAE-Envelope â€” are treated as part of the previous header and converted with the same atom rules.",
      },
      {
        title: "Instant, offline conversion",
        body: "Parsing happens locally about 200 milliseconds after you stop typing, with a running count of headers and macros produced; nothing you paste is transmitted or stored.",
      },
    ],
    steps: [
      {
        title: "Open the workspace",
        body: "Go to the Email Header Reverse Converter. Your toggle and cutoff settings persist in this browser between visits.",
      },
      {
        title: "Paste the raw header block",
        body: "Paste the headers â€” from From: through the last header before the body â€” into the Input Â· Real header pane, or drop a .txt file onto it. Folded continuation lines are accepted.",
      },
      {
        title: "Toggle the date and recipient tags",
        body: "Keep Date â†’ [smtp_date] and To â†’ [to] enabled to replace those headers with send-time tags, or switch either off to keep the original values in the pattern.",
      },
      {
        title: "Decide how the subject is templated",
        body: "With Subject â†’ macros enabled, each qualifying word in the subject becomes an atom macro; disabling it leaves the subject line exactly as captured.",
      },
      {
        title: "Adjust the minimum atom length",
        body: "Set Min atom length (default 5) to control how short a word may be before it is treated as a fixed literal rather than a variable â€” raise it to keep more of the original text.",
      },
      {
        title: "Copy or download the pattern",
        body: "The Output Â· Pattern template pane updates as you type; use Copy Output or Download to save pattern-template.txt for your sending pipeline.",
      },
    ],
    example: {
      input: `From: Weekly Digest <mail@example.com>
Date: Sun, 2 Nov 2025 20:50:14 +0530
To: user@xtra.co.nz
Subject: weekly metrics report inside
Message-Id: <abc.123@newsletter.example.com>`,
      output: `From: {aAn,6} {aAn,6} <mail@example.com>
Date: [smtp_date]
To: [to]
Subject: {a,6} {a,7} {a,6} {a,6}
Message-Id: <abc.123@newsletter.example.com>`,
      explanation:
        "With the default settings (date and recipient tags on, subject macros on, minimum atom length 5), mixed-case atoms become {aAn,n}, lowercase atoms become {a,n}, and Date/To collapse to tags. The local part mail and the atoms abc and 123 in Message-Id stay literal because they are shorter than five characters, and everything from each @ onward is protected.",
    },
    useCases: [
      {
        title: "Replaying a proven header pattern",
        body: "Capture headers from a legitimate message whose header shape you want to mirror, reverse it into macros, and let your sending infrastructure fill in fresh dates, recipients, and wording per campaign.",
        audience: "deliverability engineers",
      },
      {
        title: "Documenting header conventions",
        body: "Turn the real Message-Id, From, and subject structures from your own mail stream into annotated templates that new campaigns must match.",
        audience: "email platform administrators",
      },
      {
        title: "Building fixtures for header tests",
        body: "Generate parametrized header patterns for automated send tests or parser unit tests without hand-editing captured headers each time.",
        audience: "developers",
      },
    ],
    limitations: [
      "The converter transforms text only â€” it does not send mail, connect to an SMTP server, or validate that the resulting pattern is deliverable.",
      "MIME-related headers (Content-Type, Content-Transfer-Encoding, MIME-Version, Content-Id, and similar) are always kept literal by design.",
      "Only alphanumerics are abstracted; punctuation, spacing, and non-Latin characters in header values stay exactly as captured.",
      "Header names must match the Name: value shape on a single line to be recognized; free-form text before the first header is passed through untouched.",
    ],
    faqs: [
      {
        question: "What do the {a,x}-style macros in the output mean?",
        answer:
          "Each macro describes the shape of the original word: {a,7} marks seven lowercase letters, {A,4} uppercase, {n,3} digits, and the mixed forms {an,x}, {An,x}, or {aAn,x} cover letter-digit and letter-digit-case combinations, so a sender can regenerate a plausible value of the same shape.",
      },
      {
        question: "Why did a short word in my header not become a macro?",
        answer:
          "Atoms shorter than the Min atom length cutoff â€” five characters by default â€” are treated as fixed literals. Lower the cutoff if you want words like mail or a numeric ID converted too.",
      },
      {
        question: "Is the sending domain ever templated?",
        answer:
          "Never. The span from the @ sign through the end of the domain in every header value is protected, so example.com or any other domain appears in the pattern exactly as it did in the source message.",
      },
      {
        question: "Do you need the full message or just the headers?",
        answer:
          "Just the header block. Paste everything from the first Name: value line up to the blank line before the body; wrapped continuation lines are folded back into their parent header automatically.",
      },
      {
        question: "Where is my pasted header data processed?",
        answer:
          "In your browser. Parsing and template generation are local JavaScript operations, no network request is made, and neither the input nor the pattern template is retained beyond the settings saved in local storage.",
      },
    ],
  },
  "spam-trigger-checker": {
    primaryIntent:
      "score email copy or HTML against multilingual spam-trigger dictionaries and rewrite the risky wording in place without disturbing the surrounding markup",
    introduction:
      "The checker scores what you paste against spam-trigger dictionaries in English, French, Dutch, Danish, and Swedish, then shows precisely which phrases, punctuation patterns, and HTML formatting tricks added points. Analysis runs live as you type, flags risky passages inline, and the clean-for-inbox rewrite proposes substitutions while preserving the surrounding HTML. Everything stays on your device â€” text, markup, findings, and rewrites are never uploaded. A high score is an editing signal, not a delivery verdict.",
    benefits: [
      {
        title: "Multilingual trigger dictionaries",
        body: "Five language packs cover English, French, Dutch, Danish, and Swedish; language is detected automatically from the visible copy and you can override it manually from the select when detection hesitates.",
      },
      {
        title: "Explainable per-rule scoring",
        body: "The results table lists every triggered rule with its hit count, points, example matches, and advice, and the risk score out of 100 maps to a Low, Medium, or High band so edits can be prioritized.",
      },
      {
        title: "Markup-aware HTML signals",
        body: "For HTML input the tool also counts images, base64-encoded images, tiny fonts, red text, hidden text, and the text-character balance â€” the structural tricks filters weigh alongside vocabulary.",
      },
      {
        title: "Clean-for-inbox rewrite that keeps the HTML",
        body: "One click produces a rewritten version with only the readable copy changed, shows the before/after scores and every substitution, and lets you apply it back into the editor or copy it out.",
      },
    ],
    steps: [
      {
        title: "Open the checker",
        body: "Load the Spam-Trigger Checker workspace. A Sample button fills the editor with deliberately risky text if you want to see the report format first.",
      },
      {
        title: "Paste the email body",
        body: "Paste plain text or a full HTML creative into the editor. HTML is detected automatically and only its text nodes are analyzed, while the structural HTML signals are collected in parallel.",
      },
      {
        title: "Confirm or set the language",
        body: "The language select defaults to Auto detect and shows what was recognized; switch it to English, French, Dutch, Danish, or Swedish explicitly if your copy mixes languages.",
      },
      {
        title: "Read the score and rule hits",
        body: "The score card shows the risk value out of 100 with its band, and the table beneath spells out each rule that triggered, how often, for how many points, and what to do about it.",
      },
      {
        title: "Inspect highlights and HTML signals",
        body: "Flagged passages are highlighted inline in context, and for HTML input a tile grid reports images, base64 images, tiny fonts, red text, hidden text, and text-character counts.",
      },
      {
        title: "Clean, copy, or export",
        body: "Use Clean for inbox to preview substitutions with their score delta, apply or copy the cleaned version, or export the full report with Copy report or the TXT download.",
      },
    ],
    useCases: [
      {
        title: "Pre-flight copy review",
        body: "Run every campaign subject line and body through the checker before scheduling, and fix the flagged vocabulary and punctuation instead of guessing what a filter might dislike.",
        audience: "email marketers",
      },
      {
        title: "Auditing localized campaigns",
        body: "Check French, Dutch, Danish, or Swedish variants with dedicated trigger packs rather than running them through an English-only word list.",
        audience: "localization teams",
      },
      {
        title: "Diagnosing a template after a placement drop",
        body: "Paste the exact HTML of a campaign that landed in spam and compare its rule hits and HTML signals against a sibling version that inboxed.",
        audience: "deliverability engineers",
      },
    ],
    limitations: [
      "The score is a heuristic content analysis, not a filter simulation â€” no mailbox provider, seed list, or reputation data is involved.",
      "Dictionaries cover English, French, Dutch, Danish, and Swedish only; copy in other languages falls back to the closest detected pack.",
      "Tokens such as [username] or (Aa,22) are analyzed as ordinary words and can add points even though they will be replaced at send time.",
      "The rewrite changes readable copy only; it does not fix structural issues like missing alt text or broken layout tables.",
      "Hover provenance shows term sources â€” English combines published Apache SpamAssassin rules with industry-consensus signals, while the other packs are editorial translations.",
    ],
    faqs: [
      {
        question: "Is a score of zero a guarantee my email will reach the inbox?",
        answer:
          "No. The number only measures trigger vocabulary, punctuation, and formatting patterns in the content you pasted; placement also depends on sender reputation, authentication, and recipient engagement, none of which this tool sees.",
      },
      {
        question: "How does the tool decide which language pack to apply?",
        answer:
          "It detects the language from the visible text of your paste and shows the choice in the select; if detection is uncertain it falls back, and you can always pin English, French, Dutch, Danish, or Swedish manually.",
      },
      {
        question: "Will cleaning my HTML break links or styling?",
        answer:
          "The rewrite returns the complete original HTML with only the human-readable text swapped for softer wording, so anchors, image tags, inline styles, and structure come through untouched â€” you can verify each listed substitution before applying it.",
      },
      {
        question: "Why are placeholder tokens like [username] being flagged?",
        answer:
          "Tokens are treated as ordinary words during analysis because filters see them too; if a token keeps adding points, test a variant where the surrounding copy is softened, since the token itself will be resolved at send time.",
      },
      {
        question: "Can I check just a subject line?",
        answer:
          "Yes â€” paste the subject on its own and the same dictionaries and rules apply, though with so few words the score moves sharply per match, so treat single-line results as directional.",
      },
    ],
  },
  "email-dns-analyzer": {
    primaryIntent:
      "audit one sending domain's SPF include chain, DMARC policy, common DKIM selectors, and MX records with direct server-side DNS queries and verdict cards",
    introduction:
      "Enter a sending domain and ToolHub's server queries DNS directly for its SPF record â€” walking the full include chain and counting lookups against the RFC limit of 10 â€” plus the DMARC policy with pct and rua detail, 26 common DKIM selectors, and MX records. Verdict cards rate each area GOOD, WARN, FAIL, or MISSING with the offending values spelled out. Only the domain name you type reaches the server, and neither the domain nor the report is cached afterwards.",
    benefits: [
      {
        title: "Full SPF include-chain walk",
        body: "The resolver follows nested includes up to a depth of 12 and reports the mechanism count, the all-policy, and how many of the 10 permitted DNS lookups the record consumes, with warnings before you hit the ceiling.",
      },
      {
        title: "DMARC read in full",
        body: "The report parses the policy (p=), any subdomain policy (sp=), the sampling percentage (pct=), and the aggregate-report destination (rua=), flagging records that lack aggregate reporting.",
      },
      {
        title: "DKIM selector sweep",
        body: "Twenty-six selectors used by major providers â€” default, google, selector1/2, s1/s2, k1, mailgun, sendgrid, and more â€” are queried so a missing record is distinguished from an unscanned custom selector.",
      },
      {
        title: "Verdicts, not raw dumps",
        body: "Each of SPF, DMARC, DKIM, and MX gets a GOOD, WARN, FAIL, or MISSING card with the exact records and errors beneath, and the whole report can be copied as text for tickets.",
      },
    ],
    steps: [
      {
        title: "Open the analyzer",
        body: "Load the Email DNS Analyzer workspace. No account or configuration is needed â€” the server uses its own DNS resolver.",
      },
      {
        title: "Enter the sending domain",
        body: "Type the domain your mail is sent from, such as yourdomain.com, into the Sending domain field. One domain per request; use the envelope-from domain, not a landing-page URL.",
      },
      {
        title: "Run the analysis",
        body: "Press Analyze DNS (or hit Enter). The domain is posted to ToolHub's server, which issues the DNS queries and returns the report â€” usually within a couple of seconds.",
      },
      {
        title: "Read the four verdict cards",
        body: "SPF, DMARC, DKIM, and MX each show a verdict with a headline; spend your attention on the listed warnings and failures, such as a soft all-mechanism or a missing rua destination.",
      },
      {
        title: "Check the SPF lookup budget",
        body: "On the SPF card compare the lookup count against the RFC limit of 10 â€” a record near the limit breaks silently the next time a provider adds an include.",
      },
      {
        title: "Copy the report",
        body: "Use the copy action to take the plain-text report â€” records, verdicts, warnings, and errors â€” into your runbook or ticket system.",
      },
    ],
    useCases: [
      {
        title: "Pre-launch authentication audit",
        body: "Verify a new sending domain publishes a valid SPF chain, an enforcement-ready DMARC policy, and at least one working DKIM selector before the first campaign goes out.",
        audience: "deliverability engineers",
      },
      {
        title: "Onboarding a new ESP",
        body: "After adding a provider's include to SPF and its selector to DKIM, re-run the audit to confirm both records resolve as expected.",
        audience: "email platform administrators",
      },
      {
        title: "Triage after a sudden placement drop",
        body: "Rule out authentication drift â€” expired selector, broken include, removed MX â€” as the cause before digging into reputation or content.",
        audience: "mail server operators",
      },
    ],
    limitations: [
      "DKIM is checked against 26 common selectors only; a provider using a custom selector will not be found, and no result here proves DKIM is absent.",
      "One domain per request â€” a portfolio of sending domains must be checked one at a time.",
      "Results reflect the resolver ToolHub's server uses; split-horizon DNS, geo-differentiated records, or recently changed zones can differ from what your own resolvers see.",
      "The tool reads DNS records only â€” it does not send test mail, verify alignment of the From: domain, or measure inbox placement.",
    ],
    faqs: [
      {
        question:
          "Why does the report say no DKIM selector was found when my mail signs correctly?",
        answer:
          "The scan covers 26 well-known selector names such as default, google, selector1, and s1. If your provider picked a custom selector, query it directly in DNS â€” a missing row in this report is not evidence that DKIM is missing.",
      },
      {
        question: "What does the SPF lookup count mean?",
        answer:
          "RFC 7208 caps a sender at 10 DNS-looking mechanisms (include, a, mx, ptr, exists, and redirects) per evaluation. The card shows how many your record consumes after walking every include, so you know how much headroom remains.",
      },
      {
        question: "Which domain should I enter for authentication checks?",
        answer:
          "The domain in the envelope-from (return-path) address drives SPF, while DMARC and DKIM attach to the visible From: domain â€” enter whichever one you are auditing, since the tool queries exactly the name you type.",
      },
      {
        question: "Does the analyzer send anything to third-party services?",
        answer:
          "No named providers are involved. The domain you enter goes to ToolHub's server, which queries DNS through its configured resolver; nothing is forwarded to an external API and the report is not cached.",
      },
      {
        question: "My DMARC shows p=none â€” is that a failure?",
        answer:
          "The card marks it WARN rather than GOOD because p=none only monitors and does not ask receivers to quarantine or reject unauthenticated mail; the record is valid, but it is not yet an enforcement policy.",
      },
    ],
  },
  "list-cleaner": {
    primaryIntent:
      "scrub a pasted mailing list in the browser by trimming, deduplicating, extracting addresses, and flagging syntactically invalid entries before an ESP import",
    introduction:
      "Paste a messy list â€” one address per line, comma-separated, or plain prose â€” and the cleaner trims, drops empties, deduplicates case-insensitively, and optionally pulls out just the email addresses, URLs, or domains. Structural validation flags entries a sender would bounce, and Gmail-style canonicalization collapses dots and plus-tags to one mailbox. Everything runs in your browser as you type; list contents are never sent to ToolHub or any other service.",
    benefits: [
      {
        title: "One-click cleaning pipeline",
        body: "The Trim, Drop empty, De-dupe, and Validate emails step chips chain together, so a paste of mixed-case repeats, padded lines, and blanks collapses to a normalized list instantly.",
      },
      {
        title: "Extraction from prose and CSV",
        body: "The Extract emails, Extract URLs, and Extract domains presets pull their targets out of arbitrary text â€” a comma-separated cell, a paragraph, or a full export â€” with trailing sentence punctuation stripped from URLs.",
      },
      {
        title: "Gmail canonicalization",
        body: "With the Gmail dots/+tags switch on, anika@gmail.com, an.ika@gmail.com, and anika+news@gmail.com collapse to a single mailbox, matching how Google actually delivers.",
      },
      {
        title: "Import-ready output formats",
        body: "Results update live with counters for lines out, duplicates, empties, and invalid entries; the invalid table names each reason, and the list downloads as clean-list.txt or quoted clean-list.csv (CRLF optional).",
      },
    ],
    steps: [
      {
        title: "Open the cleaner",
        body: "Load the List Cleaner workspace â€” the two-pane editor starts with the core cleaning steps enabled: Trim, Drop empty, and De-dupe.",
      },
      {
        title: "Paste the messy list",
        body: "Dump the raw lines, CSV fragment, or prose into the Input Â· messy list pane. A live counter shows how many lines were detected.",
      },
      {
        title: "Choose an extraction preset",
        body: "Leave Lines as-is to clean whole lines, or pick Extract emails, Extract URLs, or Extract domains to keep only those tokens from the text.",
      },
      {
        title: "Toggle validation and Gmail folding",
        body: "Enable Validate emails to send syntactically invalid entries to a reasons table, and switch on Gmail dots/+tags to fold dot and plus-tag variants of Gmail addresses together.",
      },
      {
        title: "Pick sort and output format",
        body: "Choose Keep order, A to Z, Z to A, or By length from the Sort select, and tick CRLF or Quoted CSV if your importer expects those formats.",
      },
      {
        title: "Review and export",
        body: "Check the Lines out / Duplicates / Empty removed / Invalid counters and the invalid-address table, then Copy the output or Download it as clean-list.txt or clean-list.csv.",
      },
    ],
    example: {
      input: `RSVP to anika@example.com or sales@shop.nl today!
anika@example.com`,
      output: `anika@example.com
sales@shop.nl`,
      explanation:
        "With the Extract emails preset and the default steps (Trim, Drop empty, De-dupe) active, both addresses are pulled out of the prose line; the standalone repeat of anika@example.com is removed by the case-insensitive de-dupe, leaving one entry per address in the original order.",
    },
    useCases: [
      {
        title: "Pre-import list hygiene",
        body: "Normalize a purchased, exported, or hand-collected list â€” trimmed, deduplicated, syntax-checked â€” before it reaches your ESP import queue.",
        audience: "email marketers",
      },
      {
        title: "Harvesting contacts from documents",
        body: "Extract just the email addresses or domains from meeting notes, CRM dumps, or web copy without scripting.",
        audience: "sales operations",
      },
      {
        title: "Debugging bounce files",
        body: "Paste a bounce log or NDR export, extract the addresses, and eyeball malformed entries with the per-address failure reasons.",
        audience: "mail server operators",
      },
    ],
    limitations: [
      "Validation is structural syntax only â€” an address can be perfectly formed yet still bounce; no mailbox existence, MX, or disposable-domain checks are performed.",
      "Extraction patterns recognize standard addresses, URLs, and dotted domains; exotic quoting, encoded characters, or IP-literal domains may be missed.",
      "Domain extraction lowercases results and strips a leading www., so original casing of harvested domains is not preserved.",
      "The Gmail fold applies to gmail.com and googlemail.com addresses; plus-tag variants at other providers are deduplicated only as exact (case-insensitive) matches.",
    ],
    faqs: [
      {
        question: "Does a green validation result mean the address will deliver?",
        answer:
          "It means the address is structurally sound â€” one @, a legal local part, plausible domain labels, and a two-character-or-longer TLD. Whether the mailbox exists is something only a real SMTP-level check or a test send can tell you.",
      },
      {
        question: "How does the Gmail dots/+tags option decide what is a duplicate?",
        answer:
          "For gmail.com and googlemail.com addresses it strips dots and everything from the first plus sign before comparing, so anika+news@gmail.com and an.ika@gmail.com both key to anika@gmail.com; other domains are compared case-insensitively as written.",
      },
      {
        question: "Can I get the output in a format my ESP's importer accepts?",
        answer:
          "The output is one entry per line by default; tick Quoted CSV for quoted one-per-line rows, and CRLF if your importer is Windows-targeted. The download filename switches to clean-list.csv when the CSV option is on.",
      },
      {
        question: "What happens to the invalid entries the tool removes?",
        answer:
          "They are excluded from the clean output but not discarded silently â€” a table below the panes lists each rejected address with its specific reason, such as a doubled dot in the local part or a missing @.",
      },
      {
        question: "Is my subscriber list uploaded anywhere while I clean it?",
        answer:
          "No. Trimming, deduplication, extraction, and validation are all browser-side JavaScript; the list never leaves the page, and nothing is stored once you close the tab.",
      },
    ],
  },
  "html-translate": {
    primaryIntent:
      "translate the visible text of an HTML email or web block into 37 languages while every tag, attribute, URL, and protected token keeps its original position",
    introduction:
      "Point this workspace at an HTML block or file, pick a target from 37 languages, and it translates the visible text while every tag, attribute, URL, and protected template token stays put. Only the extracted text segments and your language choices travel through ToolHub's server to the configured translation provider â€” Google Translate by default, DeepL when configured. Successful segment translations can sit in the server's memory cache for up to 24 hours; the cache is not durable storage.",
    benefits: [
      {
        title: "Markup survives translation",
        body: "Text is collected node by node, translated in batches, and written back into the exact positions, so tables, inline styles, links, image tags, and protected placeholder tokens come out structurally identical.",
      },
      {
        title: "Automatic language detection",
        body: "A local heuristic shows the detected source language while you type, and the From select can be left on Auto-detect or pinned to any of the 37 supported languages.",
      },
      {
        title: "Batched, resumable requests",
        body: "Segments are sent in batches of up to 20 blocks and 3,000 characters through a small concurrency pool; if rate limiting leaves blocks untranslated, pressing Translate again retries only the missing ones since finished segments are cached.",
      },
      {
        title: "Verify before you ship",
        body: "A Preview toggle renders the translated HTML in a sandboxed iframe, and the result can be copied or downloaded with the translated block count and provider name shown.",
      },
    ],
    steps: [
      {
        title: "Open the translator",
        body: "Load the HTML Creative Translator workspace. Your From and To language choices persist in this browser between sessions.",
      },
      {
        title: "Paste or drop the HTML",
        body: "Paste the HTML block into the input pane or drop an .html file onto it. The tool reports how many translatable text blocks it found; markup-only input raises a clear error.",
      },
      {
        title: "Confirm source and target languages",
        body: "Leave From on Auto-detect (a local heuristic preview of the detection appears as you type) or pick the source explicitly, then choose the target language â€” 37 are available.",
      },
      {
        title: "Run the translation",
        body: "Press Translate, or use Ctrl/Cmd + Enter from anywhere on the page. Text segments travel through ToolHub's server to the translation provider; tags and attributes never leave your browser.",
      },
      {
        title: "Retry any rate-limited blocks",
        body: "If a warning reports blocks left untranslated, press Translate again â€” segments already completed are served from cache instantly, so only the missing pieces are re-requested.",
      },
      {
        title: "Preview, copy, or download",
        body: "Toggle Preview to render the translated creative in a sandboxed iframe, then copy the HTML or download the file with the original structure intact.",
      },
    ],
    useCases: [
      {
        title: "Localizing email campaigns",
        body: "Take a finished English creative and produce structurally identical language variants for multilingual sends without reopening the design tool.",
        audience: "email marketers",
      },
      {
        title: "Drafting first-pass localized pages",
        body: "Translate landing-page or documentation HTML to give human reviewers a structured starting point rather than a flat text file.",
        audience: "localization teams",
      },
      {
        title: "Protecting template tokens during translation",
        body: "Run templates that contain {a,12}-style macros or [username] placeholders through translation and get them back untouched in the target language.",
        audience: "developers",
      },
    ],
    limitations: [
      "The tool is in beta: availability and output quality depend on the configured external translation provider, and provider outages or quota limits surface as failed or untranslated blocks.",
      "Only text content is translated â€” alt text, title attributes, meta tags, and other attribute values are left in the source language.",
      "Requests are capped at 200,000 characters and 400 segments per run; larger creatives must be split.",
      "Machine translation is not a substitute for native review â€” idioms, brand voice, and cultural fit need a human pass before sending.",
      "Segments and language choices pass through ToolHub's server to Google Translate or DeepL, and completed segments may persist in the server's in-memory cache for up to 24 hours.",
    ],
    faqs: [
      {
        question: "Which parts of my HTML are sent for translation?",
        answer:
          "Only the extracted text segments, the source language, and the target language leave your browser, routed through ToolHub's server to the configured provider. Tags, attributes, URLs, scripts, and protected tokens stay local and are reassembled afterwards.",
      },
      {
        question: "Why did some blocks come back untranslated?",
        answer:
          "The provider rate-limited those batches. Press Translate again: completed segments are returned from the server's cache immediately, so the retry only re-requests the pieces that failed.",
      },
      {
        question: "Can I translate between any pair of the supported languages?",
        answer:
          "You can pin any of the 37 languages as the source or target, or leave the source on Auto-detect; the provider handles the pair, so quality varies by language combination rather than by the tool.",
      },
      {
        question: "How large an email can I translate in one pass?",
        answer:
          "A single run accepts up to 200,000 characters across at most 400 text segments, batched internally at 20 segments and 3,000 characters per request; larger documents should be translated in sections.",
      },
      {
        question: "Will my template placeholders survive the round trip?",
        answer:
          "Yes. Protected tokens are masked as placeholders before the segments are sent and restored afterwards, so merge tags and macro patterns reappear in the translated HTML exactly where they started.",
      },
    ],
  },
  "sender-score": {
    primaryIntent:
      "check one IPv4 sender address across seven DNS blocklists with rDNS, ASN, and network-holder context, plus the official Sender Score when its report is reachable",
    introduction:
      "Enter one IPv4 address and the report queries seven DNS blocklists â€” Spamhaus ZEN, Barracuda, SpamCop, SORBS, UCEPROTECT, PSBL, and Backscatterer â€” then adds reverse DNS, ASN, holder, and country context from RIPEstat. When the official senderscore.org report is reachable, the live Sender Score number is fetched and kept for a day. The address goes through ToolHub's server to those providers; refused or failed checks are shown as inconclusive, never as a pass.",
    benefits: [
      {
        title: "Seven blocklists in one query",
        body: "A single submission checks the address against Spamhaus ZEN, Barracuda, SpamCop, SORBS, UCEPROTECT, PSBL, and Backscatterer, with each list's status, detail, and focus shown in one table.",
      },
      {
        title: "Network context next to listings",
        body: "Reverse DNS (PTR), ASN, holder organization, and country from RIPEstat sit beside the blocklist results, so you can tell a shared hosting pool from a dedicated range at a glance.",
      },
      {
        title: "Official Sender Score when available",
        body: "The report fetches the official score from senderscore.org through a local headless browser â€” the first lookup takes a few seconds and results are cached for 24 hours â€” with a link to the official report for verification.",
      },
      {
        title: "Honest inconclusive handling",
        body: "Blocklists that refuse queries from public resolvers, Spamhaus among them, are labeled query rejected with a link to the official check, and the verdict reports how many checks were inconclusive instead of implying all is well.",
      },
    ],
    steps: [
      {
        title: "Open the report tool",
        body: "Load the Sender Score & Blacklist Report workspace. It is a beta feature, so treat unavailable values as pending rather than as findings.",
      },
      {
        title: "Enter the sending IP",
        body: "Type the IPv4 address your mail is sent from â€” for example the outbound IP of your ESP pool â€” into the Sender IP address field. One address per report; IPv6 is not supported.",
      },
      {
        title: "Start the blocklist check",
        body: "Press Check reputation (or hit Enter). The address is posted to ToolHub's server, which queries the blocklist zones, RIPEstat, and when reachable the official Sender Score page.",
      },
      {
        title: "Read the verdict banner",
        body: "The banner states plainly whether the IP is listed and on how many of the checked lists, or that no listings were found with a count of inconclusive checks.",
      },
      {
        title: "Inspect the detail rows",
        body: "The blocklist table gives per-list status and detail â€” including query rejected rows for refused lookups â€” and the network tiles show the PTR record, ASN, holder, and country.",
      },
      {
        title: "Verify against the official sources",
        body: "Use the Open official report link to confirm the Sender Score and any rejected-list status directly with the operator before acting on the result.",
      },
    ],
    useCases: [
      {
        title: "Diagnosing a placement problem on one IP",
        body: "When campaigns from a specific address start lagging, check whether it picked up a listing and what its network context looks like before escalating to the provider.",
        audience: "deliverability engineers",
      },
      {
        title: "Vetting rented or dedicated infrastructure",
        body: "Screen an IP range before signing a contract by checking its addresses for existing blocklist history and holder reputation.",
        audience: "email platform administrators",
      },
      {
        title: "Routine postmaster hygiene",
        body: "Periodically run your outbound IPs through the report and catch new listings or rDNS changes early, keeping the recent-IP chips around for quick rechecks.",
        audience: "mail server operators",
      },
    ],
    limitations: [
      "The tool is in beta: blocklist access can be inconclusive, and the official Sender Score value may be unavailable in the deployment environment â€” a missing score is not a bad score.",
      "One IPv4 address per report; IPv6 addresses and whole ranges need separate handling with other tooling.",
      "Some operators, notably Spamhaus, refuse DNS queries from public resolvers, so their rows can read query rejected â€” that is a refused lookup, not a listing or an all-clear.",
      "The cached Sender Score can be up to 24 hours old, and unavailable results are cached for up to 5 minutes, so a just-changed reputation may not appear immediately.",
      "A report describes reputation signals only â€” it does not send mail, test authentication, or predict placement by itself.",
    ],
    faqs: [
      {
        question: "Why does Spamhaus show query rejected instead of listed or not listed?",
        answer:
          "Spamhaus blocks DNS queries coming from public resolvers, which includes the one ToolHub's server uses. The row is marked as a refused lookup with a link to the official check â€” treat it as unknown until you verify there.",
      },
      {
        question: "The official Sender Score says Unavailable â€” what does that mean?",
        answer:
          "The live fetch from senderscore.org, which runs through a headless browser, did not return a report this time. Retry later; meanwhile the blocklist and RIPEstat portions of the report are still valid, and the official link lets you check manually.",
      },
      {
        question: "Can I check an entire /24 subnet or an IPv6 address?",
        answer:
          "No â€” the report accepts exactly one IPv4 address per submission. For a range, run the addresses you care about individually, using the recent-IP chips to revisit each one.",
      },
      {
        question: "The verdict says not listed â€” is my reputation actually good?",
        answer:
          "It means the address was absent from every blocklist that answered conclusively. Reputation is broader than blocklists â€” engagement, complaint rates, and authentication all matter â€” and inconclusive checks are counted separately in the banner.",
      },
      {
        question: "How current is the data in a report?",
        answer:
          "Blocklist and RIPEstat lookups run live per request; the official Sender Score result is cached in server memory for 24 hours after a successful fetch, and unavailable results are remembered for only 5 minutes so retries get a fresh chance.",
      },
    ],
  },
  "spf-record-builder": {
    primaryIntent:
      "draft a syntactically valid SPF TXT record from your own sending sources while a static counter tracks the ten-lookup budget against the draft text",
    introduction:
      "Assemble an SPF record from the sending sources you actually use — literal IPs, provider includes, a and mx mechanisms — and watch a static counter track the RFC 7208 lookup budget as the draft grows. Every row is checked for shape (octet ranges, prefixes, hostname forms) with plain string rules, so typos surface before the record ever reaches a zone file. The draft is built locally in your browser: nothing is sent or looked up, and the lookup count reads the draft text itself rather than querying any resolver.",
    benefits: [
      {
        title: "Shape checks without a network",
        body: "Each row is validated literally as you type — IPv4 octets with /0-32 prefixes, IPv6 group forms, dotted hostnames — and malformed mechanisms are named in an error list before they can reach the record.",
      },
      {
        title: "A budget meter fed by the draft text",
        body: "The counter adds one lookup per include, a, mx, exists, and ptr term plus the redirect modifier, compares the total against the limit of ten, and flags over-budget drafts with a consolidation hint instead of pretending a resolver was asked.",
      },
      {
        title: "Row order you control",
        body: "Receivers evaluate mechanisms in the order the record lists them, so arrow buttons move any row up or down to mirror that evaluation, and duplicate entries are detected and called out for removal.",
      },
      {
        title: "No silent defaults in the output",
        body: "The record block shows the exact qualifier chosen for the closing all mechanism, and the +all, -all, and ?all selections each carry a plain-language caution so the consequence of the choice sits next to the text it produces.",
      },
    ],
    steps: [
      {
        title: "Add your first mechanism",
        body: "Press Add mechanism and pick a type from the select — ip4, ip6, include, a, mx, exists, or ptr. A new empty row appears with a type-specific placeholder showing the expected shape.",
      },
      {
        title: "Fill the value column",
        body: "Type the address or hostname for each row. ip4 takes 192.0.2.10-style literals with an optional /0-32 prefix; a and mx accept an empty value for the current domain or a host/prefix form; include and exists want full hostnames.",
      },
      {
        title: "Arrange the evaluation order",
        body: "Use the arrow buttons on each row to reorder mechanisms so the record reads the way receivers will evaluate it — most-specific or most-used sources first, bulk provider includes later.",
      },
      {
        title: "Pick the closing qualifier",
        body: "Choose the qualifier for the final all mechanism from the select: ~all is the default softfail, -all fails hard, +all passes everything, and ?all stays neutral. The selection is written into the record exactly as chosen.",
      },
      {
        title: "Read the budget and the warnings",
        body: "The meter shows how many of the ten permitted lookups the draft consumes and turns red past the ceiling; beneath it, warnings cover deprecated ptr terms, duplicate mechanisms, and records that outgrow a single 255-character TXT string.",
      },
      {
        title: "Copy, publish, then verify live",
        body: "Copy the record into your DNS panel and let the Email DNS Analyzer walk the published chain — resolving includes and confirming they exist is live verification, which this drafting tool deliberately does not attempt.",
      },
    ],
    example: {
      input: `ip4: 198.51.100.24
include: _spf.example.net
mx: (current domain)
a: mail.example.com/24
qualifier: ~ (softfail, default)`,
      output: `v=spf1 ip4:198.51.100.24 include:_spf.example.net mx a:mail.example.com/24 ~all`,
      explanation:
        "The four rows render as record terms in list order and the closing qualifier becomes ~all. The static counter reads 3 of 10 lookups — one include, one mx, one a — while the ip4 literal costs nothing. Nothing was resolved: the include is counted from the draft text, not checked in DNS.",
    },
    useCases: [
      {
        title: "Standing up authentication for a fresh domain",
        body: "List every system that will send as the new domain — website, helpdesk, CRM, ESP — as rows, and finish with a record whose shape is already sound before the zone file is touched.",
        audience: "deliverability engineers",
      },
      {
        title: "Trimming a record that hit the ceiling",
        body: "Enter your current sources as rows and watch the counter climb; when it passes ten, swap provider includes for the ip4 ranges their documentation publishes and see the budget recover instantly.",
        audience: "email platform administrators",
      },
      {
        title: "Recording who is authorized to send",
        body: "Keep the finished record and its mechanism rows as living documentation of every approved sending source, so the next infrastructure change starts from an inventory rather than memory.",
        audience: "mail server operators",
      },
    ],
    limitations: [
      "Validation is literal syntax only — no DNS query is ever made, so an include pointing at a domain that publishes nothing will pass here and fail only during live evaluation.",
      "The lookup count describes the draft text and cannot see nested includes; a provider chain that itself consumes lookups stays invisible until you run the Email DNS Analyzer.",
      "Bare a and mx rows authorize whichever domain the record is published on — the builder has no notion of that domain, so you decide the publishing context.",
      "Records longer than 255 characters must be split into several TXT strings by your DNS panel; panels differ in how they handle that, and the tool cannot check yours.",
      "The deprecated ptr mechanism is accepted and counted, but receivers routinely skip it — treat any record relying on ptr as unverified.",
    ],
    faqs: [
      {
        question: "Why does the tool never resolve my includes?",
        answer:
          "Resolving means DNS traffic, and this workspace is deliberately offline: the record is drafted locally in your browser with no lookups of any kind. The Email DNS Analyzer is the companion step — it walks the published chain server-side and confirms each include actually exists.",
      },
      {
        question: "What exactly does the lookup counter measure?",
        answer:
          "It counts DNS-looking terms in your draft text: every include, a, mx, exists, and ptr row plus the redirect modifier, one lookup each. That arithmetic is compared against the RFC 7208 ceiling of ten — it is never a live check and never a forecast of what nested includes consume.",
      },
      {
        question: "Which qualifier should I end the record with?",
        answer:
          "During rollout ~all is the conventional choice because softfail marks unlisted senders without refusing them; -all is the enforcement step once your source list is proven, while +all and ?all effectively give up control and carry their own caution notes in the output.",
      },
      {
        question: "My record is longer than 255 characters — is that a problem?",
        answer:
          "Not for the record itself: DNS allows a TXT entry made of several strings under 255 characters each, which receivers concatenate. The risk is panel-specific — some interfaces split automatically, others expect separate quoted strings — so the tool warns and leaves the mechanics to your host.",
      },
      {
        question: "Does editing here change my published DNS record?",
        answer:
          "No. Nothing leaves the page: the draft exists only in your tab, the copy button places text on your clipboard, and publishing happens when you paste the record into your DNS provider's interface yourself.",
      },
    ],
  },
  "dmarc-policy-generator": {
    primaryIntent:
      "generate a phased DMARC record that walks p from none through quarantine to reject with rua, pct, sp, alignment, and reporting-failure options filled for each stage",
    introduction:
      "Build a v=DMARC1 record field by field or by picking a stage preset — Monitor fills p=none, Quarantine fills p=quarantine with pct=100, Enforce fills p=reject — and keep editing whatever the preset set. Validation mirrors the rules published records must follow: pct stays an integer from 0 through 100, rua destinations must be mailto: URIs, alignment modes accept r or s, and fo takes 0/1/d/s combinations. Everything is assembled on-device in your browser; ToolHub never receives DMARC reports — the tool only suggests rua URIs you point at a mailbox you control.",
    benefits: [
      {
        title: "Preset stages, fully editable",
        body: "The Monitor, Quarantine, and Enforce buttons fill policy, subdomain policy, and percentage fields in one click, after which every value stays editable — the presets set a starting point, never a lock-in.",
      },
      {
        title: "Field rules that match published records",
        body: "The same constraints the Email DNS Analyzer enforces on live records apply here: pct must be a whole number from 0 to 100, rua entries must start with mailto:, and adkim and aspf accept only r or s.",
      },
      {
        title: "Alignment and failure options demystified",
        body: "Each optional field explains itself at the point of use — relaxed versus strict alignment, and which fo tokens trigger failure reports — so the record you publish contains settings you chose deliberately.",
      },
      {
        title: "A rollout path written into the page",
        body: "A visible checklist walks publish-monitor, watch-aggregate-reports, move-to-quarantine, then-reject, framed as editorial guidance to adapt rather than a measured timetable handed down as data.",
      },
    ],
    steps: [
      {
        title: "Choose the stage preset",
        body: "Click Monitor, Quarantine, or Enforce to fill the policy fields for that stage of the rollout; the form is prefetched in one click and every value remains yours to adjust afterwards.",
      },
      {
        title: "Point rua at a mailbox you control",
        body: "Enter one or more aggregate-report destinations, one mailto: URI per line. Anything that is not a mailto: address is rejected with a reason, because XML reports arrive by email.",
      },
      {
        title: "Decide the subdomain policy",
        body: "Set sp only if subdomains send mail under a different regime than the organizational domain; leaving it out lets subdomains inherit the main policy, which is usually what a first record wants.",
      },
      {
        title: "Set percentage and failure options",
        body: "pct matters from quarantine onward — 100 enforces the policy for every message, lower values sample it. Add fo tokens only if you also collect failure (ruf) reports through other means.",
      },
      {
        title: "Review alignment modes",
        body: "Keep adkim and aspf relaxed (r) unless you have a reason to demand strict domain identity; strict alignment is a common cause of legitimate mail failing once enforcement starts.",
      },
      {
        title: "Copy the record and follow the checklist",
        body: "Publish the copied TXT at _dmarc.yourdomain.com, then work down the visible checklist — confirm reports arrive at rua, study them for a stretch of weeks, and only then escalate the policy.",
      },
    ],
    example: {
      input: `preset: Quarantine
rua: mailto:dmarc-reports@example.com`,
      output: `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@example.com`,
      explanation:
        "The Quarantine preset fills p=quarantine and pct=100; the rua line renders as a single mailto destination. The minimal monitor variant of the same draft would be v=DMARC1; p=none — the generator emits v and p plus only the fields you actually set.",
    },
    useCases: [
      {
        title: "Publishing a first DMARC record",
        body: "Start a domain on the Monitor preset with a rua mailbox you read, so aggregate reports begin arriving while nothing is yet quarantined or rejected.",
        audience: "email platform administrators",
      },
      {
        title: "Escalating after a clean monitoring window",
        body: "Once aggregate reports show your legitimate sources aligned, apply the Quarantine or Enforce preset and republish the upgraded record at the same name.",
        audience: "deliverability engineers",
      },
      {
        title: "Splitting policy between domain and subdomains",
        body: "Give the organizational domain a strict sp while subdomains stay on none, or the reverse, using the sp field instead of publishing separate records per subdomain.",
        audience: "mail server operators",
      },
    ],
    limitations: [
      "ToolHub never receives DMARC reports; the tool suggests rua URIs and nothing more, and it cannot tell whether your chosen mailbox actually accepts XML attachments.",
      "The generator writes record text only — no DNS change is made, and the published record is whatever you paste into your own DNS panel.",
      "rf and ri are out of scope: the tool keeps to p, sp, pct, rua, adkim, aspf, and fo, and leaves report format and interval defaults untouched.",
      "With p=none a pct value changes nothing, and the tool says so in a warning rather than letting the field imply enforcement that is not there.",
      "rua syntax is checked as a mailto: URI with a plausible address — deliverability of that mailbox is outside what any local tool can confirm.",
    ],
    faqs: [
      {
        question: "How long should I stay on p=none before moving up?",
        answer:
          "Stay until your aggregate reports show every legitimate sending source aligned — commonly a few weeks of reports at your rua address, but the checklist frames this as guidance to adapt, not a schedule the tool measures or guarantees.",
      },
      {
        question: "What does pct actually control?",
        answer:
          "It applies the quarantine or reject policy to that percentage of otherwise-failing messages, so pct=25 quarantines a quarter of them while pct=100 enforces for all. With p=none it has no effect, which the tool warns about when the field is filled.",
      },
      {
        question: "Where do aggregate reports go if I use this tool?",
        answer:
          "Wherever you point rua — a mailbox you operate or a third-party analyzer you sign up for. ToolHub is not in the loop: reports travel directly from receiving mail providers to the destinations in the record, and this tool never sees them.",
      },
      {
        question: "Why did my rua line get rejected as a format error?",
        answer:
          "Aggregate report destinations must be mailto: URIs per RFC 7489, so a bare address or an https:// URL is declined with a message naming the problem — fix the prefix and the same line will be accepted.",
      },
      {
        question: "Does the generator validate alignment against my actual mail stream?",
        answer:
          "No. It builds the record from the fields you set and checks their syntax; whether SPF or DKIM actually aligns for your traffic is observable only in aggregate reports or a live audit such as the Email DNS Analyzer.",
      },
    ],
  },
  "list-unsubscribe-generator": {
    primaryIntent:
      "assemble RFC 8058 List-Unsubscribe and List-Unsubscribe-Post header values from validated mailto and https endpoints with one-click eligibility decided per URI",
    introduction:
      "Paste one or more unsubscribe endpoints — mailto: addresses or https:// URLs — and the generator emits the exact header values your sending platform needs: every URI angle-bracketed and comma-joined into List-Unsubscribe, plus List-Unsubscribe-Post: List-Unsubscribe=One-Click whenever at least one https URL is present. http:// URLs are accepted but flagged, because the one-click POST form only works over https. Validation, joining, and the eligibility decision all run locally in your browser; nothing is sent, fetched, or verified online.",
    benefits: [
      {
        title: "Both headers from one paste",
        body: "The output shows List-Unsubscribe with each URI wrapped in angle brackets and comma-joined in your order, and the Post header line beneath it exactly when one-click is possible — ready to copy as a pair.",
      },
      {
        title: "Per-line classification you can audit",
        body: "Every pasted line is labeled mailto, https, http, or invalid with a reason, so you can see at a glance which endpoint is carrying one-click and which entry failed the shape check.",
      },
      {
        title: "Honest one-click rules",
        body: "The Post header appears only when an https URL exists, mailto-only lists are told plainly they cannot do one-click, and http entries carry a switch-to-https warning rather than a silent downgrade.",
      },
      {
        title: "Local assembly with zero verification claims",
        body: "Header construction is a pure string operation in your browser — the tool never contacts an endpoint, and it says so instead of implying your unsubscribe flow was tested.",
      },
    ],
    steps: [
      {
        title: "Collect your unsubscribe endpoints",
        body: "Gather the mailto: address your platform processes and the https:// URL your web form serves; RFC 8058 allows one or both, and both together serve the widest set of receivers.",
      },
      {
        title: "Paste one URI per line",
        body: "Drop each endpoint on its own line in the input pane. Blank lines are skipped, and any line that is neither mailto: nor an http(s):// URL is flagged invalid with a reason.",
      },
      {
        title: "Read the per-line classification",
        body: "Beneath the input, each URI gets a colored marker: green for https (one-click capable), blue for mailto (no one-click), amber for http (flagged for the https requirement), red for invalid.",
      },
      {
        title: "Check the Post header rule",
        body: "List-Unsubscribe-Post: List-Unsubscribe=One-Click is emitted only when at least one https URL is present; with mailto endpoints only, the header is omitted and a note explains the https requirement.",
      },
      {
        title: "Copy the header pair",
        body: "One copy button takes both header lines — or the single line when no Post header applies — straight into your sending platform's custom-header settings.",
      },
      {
        title: "Test the flow with a real message",
        body: "Send yourself a campaign carrying the headers and try the unsubscribe link and the one-click button, because no local tool can confirm what the endpoint does when it is actually hit.",
      },
    ],
    example: {
      input: `mailto:unsubscribe@news.example.com
https://news.example.com/u?tok=7f3a`,
      output: `List-Unsubscribe: <mailto:unsubscribe@news.example.com>, <https://news.example.com/u?tok=7f3a>
List-Unsubscribe-Post: List-Unsubscribe=One-Click`,
      explanation:
        "Both URIs are valid, so they join angle-bracketed in the pasted order. The https URL makes the list one-click eligible, so the Post header is emitted; had the second line been http://, it would still appear in the List-Unsubscribe value but the Post header would be omitted and an https warning shown.",
    },
    useCases: [
      {
        title: "Meeting one-click requirements before a send",
        body: "Add an https unsubscribe endpoint to the header pair so Gmail- and Yahoo-class receivers can offer the one-click button bulk senders are expected to support.",
        audience: "email marketers",
      },
      {
        title: "Configuring a custom sending platform",
        body: "Produce the exact header strings a self-run or self-hosted MTA needs, in the angle-bracket comma-joined form the RFCs define, without hand-editing punctuation.",
        audience: "developers",
      },
      {
        title: "Auditing headers on existing campaigns",
        body: "Paste the URIs currently configured on a list and read the classification to see whether the mix actually supports one-click or silently falls back to mailto.",
        audience: "deliverability engineers",
      },
    ],
    limitations: [
      "The tool cannot verify that an endpoint honors one-click unsubscription — emitting the Post header asserts eligibility, not that the POST handler works.",
      "http:// URLs are accepted for the List-Unsubscribe value but never enable the Post header, since RFC 8058 one-click requires https transport.",
      "Nothing is ever sent: no test message is composed, no endpoint is pinged, and a working mailto handler is as unverified here as a working https one.",
      "Only List-Unsubscribe and List-Unsubscribe-Post are produced — List-Id, feedback-loop headers, and unsubscribe webhook payloads are out of scope.",
      "URI order is preserved exactly as pasted; receivers may pick the first entry, so put the endpoint you prefer to be used first.",
    ],
    faqs: [
      {
        question: "Why is the Post header missing when I only have mailto endpoints?",
        answer:
          "RFC 8058 defines one-click as an HTTPS POST to a URL, so a mailto-only list has nothing to post to. The generator omits List-Unsubscribe-Post in that case and says so, rather than emitting a header receivers would act on and fail.",
      },
      {
        question: "My endpoint is http:// — will the headers still work?",
        answer:
          "The URI joins the List-Unsubscribe value normally and receivers can still offer a regular unsubscribe link, but the one-click POST form requires https, so the Post header stays off until you serve the endpoint over https.",
      },
      {
        question: "Can the tool confirm my one-click endpoint works?",
        answer:
          "It cannot. Everything runs locally with no requests, so whether the endpoint parses the one-click body and unsubscribes the address is only provable by sending a real message and exercising the flow end to end.",
      },
      {
        question: "Should I list mailto, https, or both in the header?",
        answer:
          "Both is the common recommendation: receivers that prefer one-click use the https URL, older clients fall back to the mailto link, and the tool keeps whichever order you paste so you control the preference.",
      },
      {
        question: "Do the headers need to match my List-Id or campaign?",
        answer:
          "No — the values are constant per list, not per campaign. Generate them once per unsubscribe destination and reuse the same header pair on every message from that list.",
      },
    ],
  },
  "tracking-pixel-detector": {
    primaryIntent:
      "find hidden open and click trackers in an HTML email before it ships",
    introduction:
      "Marketing teams paste rendered campaign HTML into this workspace to see which images and links carry tracking before a send goes out. The scan runs entirely in your browser with the built-in HTML parser, so the markup, recipient data, and campaign URLs in the source never leave the page.",
    benefits: [
      {
        title: "See the invisible pixels",
        body: "Detects images with 0 or 1 pixel dimensions in attributes or inline CSS, the standard shape of an open tracker.",
      },
      {
        title: "Name the vendor",
        body: "Matches image and link hosts against a curated signature list for Mailchimp, HubSpot, Pardot, SendGrid, Klaviyo, and others.",
      },
      {
        title: "Catch click wrappers too",
        body: "Flags anchors whose hosts are known click-tracking domains, with an honest note that server-side rewrites cannot be proven statically.",
      },
      {
        title: "Keep the source private",
        body: "Parsing happens locally with DOMParser; nothing is uploaded, logged, or fetched while scanning.",
      },
    ],
    steps: [
      {
        title: "Load the email source",
        body: "Paste the full HTML source of the email, or load a saved .html file with the file opener.",
      },
      {
        title: "Run the scan",
        body: "Start the analysis. The tool counts images, flags tiny or hidden ones, and inspects anchor hosts.",
      },
      {
        title: "Review the findings",
        body: "Each row names the vendor or marks it unrecognized, with the evidence and source snippet.",
      },
      {
        title: "Check click wrappers",
        body: "Review links that may be rewritten server-side for click tracking, even when no pixel is present.",
      },
      {
        title: "Export the evidence",
        body: "Copy the findings as JSON or CSV for a ticket or a deliverability review.",
      },
    ],
    example: {
      input: '<img src="https://list-manage.com/track/open.php?u=42" width="1" height="1" alt="">',
      output:
        "images: 1, trackingPixels: 1, clickWrappers: 0\nmessage: Detected 1 tracking image and 0 click-tracking links.\nvendor: Mailchimp / Mandrill",
      explanation:
        "The width and height attributes mark the image as a 1x1 pixel, and the list-manage.com host matches the Mailchimp/Mandrill signature. No anchor tags are present, so the click-wrapper count stays at zero.",
    },
    useCases: [
      {
        title: "Pre-send privacy review",
        body: "Check a campaign for pixels that fire when a recipient opens the message, before legal or compliance signs off.",
        audience: "Email marketing teams",
      },
      {
        title: "Deliverability debugging",
        body: "Compare the image and link inventory against what the ESP dashboard reports, especially after template edits.",
        audience: "Deliverability engineers",
      },
      {
        title: "Client template audits",
        body: "Give a client a concrete list of third-party trackers embedded in a template they inherited.",
        audience: "Agencies and consultants",
      },
    ],
    limitations: [
      "Static pattern matching only; server-side click rewrites cannot be confirmed without sending a live message.",
      "Unknown tracking domains are labeled unrecognized, never safe.",
      "The scan does not render the email or fetch remote assets, so behavior added by scripts or external CSS is out of scope.",
      "DOMParser is required; when it is unavailable the result is inconclusive rather than a pass.",
    ],
    faqs: [
      {
        question: "Does finding a tracking pixel mean the email is unsafe?",
        answer:
          "No. It means the message contains an image that can report opens. Many legitimate newsletters use them; the report tells you which vendors are present so you can decide whether that matches your policy.",
      },
      {
        question: "Why does the tool say server-side rewrites may exist?",
        answer:
          "A link can point at a redirector that records the click before forwarding. The scanner can flag the host, but only a live send proves what the server does.",
      },
      {
        question: "Will it catch every tracker?",
        answer:
          "No. New or custom tracking domains are reported as unrecognized tiny images, and server-side or text-only tracking leaves no image to find.",
      },
      {
        question: "Is my pasted HTML uploaded?",
        answer:
          "No. Parsing and matching run in the browser with DOMParser. The page does not send the markup, recipients, or URLs anywhere.",
      },
    ],
  },
  "arf-parser": {
    primaryIntent:
      "read abuse feedback loop reports without a mailbox plugin",
    introduction:
      "Abuse desks and deliverability engineers use this workspace to turn raw ARF feedback-loop reports into the fields they actually triage: feedback type, source IP, reported domain, original recipients, and the original message headers. The parser runs locally on pasted or uploaded text; reports are never sent to ToolHub.",
    benefits: [
      {
        title: "Readable complaint fields",
        body: "Extracts the machine-readable feedback report section instead of leaving you to scroll through MIME boundaries.",
      },
      {
        title: "Original message context",
        body: "Pulls Subject, Message-ID, From, To, and Date from the message/rfc822 part next to the complaint.",
      },
      {
        title: "Honest inconclusive states",
        body: "Malformed or non-ARF input is labeled inconclusive, never a clean bill of health.",
      },
      {
        title: "Exportable evidence",
        body: "Copy the parsed report as JSON or a CSV row set for ticketing or trend tracking.",
      },
    ],
    steps: [
      {
        title: "Paste the report",
        body: "Open the raw feedback-loop message and paste the full source, including MIME boundaries.",
      },
      {
        title: "Parse it",
        body: "Run the parser. It unfolds headers, finds the feedback-report part, and reads the original message headers.",
      },
      {
        title: "Review warnings",
        body: "Check the warnings panel first. Inconclusive means the input did not look like a standard ARF report.",
      },
      {
        title: "Inspect recipients",
        body: "Multiple Original-Rcpt-To values are listed individually so suppression lists can be updated.",
      },
      {
        title: "Export the record",
        body: "Download the CSV or copy JSON for the abuse ticket or weekly complaint log.",
      },
    ],
    example: {
      input:
        'Content-Type: multipart/report; report-type=feedback-report; boundary="b"\n\n--b\nContent-Type: message/feedback-report\n\nFeedback-Type: abuse\nUser-Agent: ExampleFBL/1.0\nOriginal-Mail-From: sender@example.com\nOriginal-Rcpt-To: user@example.net\nArrival-Date: Wed, 18 Nov 2026 10:00:00 +0000\nSource-IP: 192.0.2.10\nReported-Domain: example.com\n\n--b\nContent-Type: message/rfc822\n\nSubject: Hello\nMessage-ID: <abc@example.com>\n--b--',
      output:
        "feedbackType: abuse\nsourceIp: 192.0.2.10\nreportedDomain: example.com\noriginalRcptTo: user@example.net\nsubject: Hello\nmessage: Parsed an ARF feedback report.",
      explanation:
        "The parser finds the feedback-report part for the machine-readable fields, then reads Subject from the message/rfc822 part. All core fields are present, so the report is treated as parsed rather than inconclusive.",
    },
    useCases: [
      {
        title: "Complaint triage",
        body: "Turn a provider FBL email into the facts needed to find the campaign and suppress the complainant.",
        audience: "Deliverability engineers",
      },
      {
        title: "Abuse desk evidence",
        body: "Produce a consistent record of source IP, reported domain, and original message ID for a hosting abuse ticket.",
        audience: "Hosting and ISP abuse teams",
      },
      {
        title: "List hygiene audits",
        body: "Compare complaint recipients against a suppression file without forwarding the raw report.",
        audience: "Email operations teams",
      },
    ],
    limitations: [
      "Vendor formats vary; unrecognized layouts are reported as inconclusive.",
      "Parsing is syntactic and does not verify that the report is authentic or that the source IP sent the mail.",
      "Attachments and message bodies are not extracted or rendered; only headers and report fields are read.",
      "No unsubscribe or suppression action is performed; the tool only produces the evidence.",
    ],
    faqs: [
      {
        question: "What is an ARF report?",
        answer:
          "It is the Abuse Reporting Format message that mailbox providers send to feedback-loop subscribers. It contains a machine-readable complaint section plus the original message headers.",
      },
      {
        question: "Why is my report inconclusive?",
        answer:
          "The parser could not find a feedback-report part or the core fields were absent. Vendor-specific wrappers are common, so check the raw source before trusting a verdict.",
      },
      {
        question: "Does parsing prove the complaint is genuine?",
        answer:
          "No. The tool reads the text you paste and does not validate signatures or DNS. Treat the output as structured evidence, not proof of origin.",
      },
      {
        question: "Can it unsubscribe the recipient automatically?",
        answer:
          "No. It extracts Original-Rcpt-To values so you can update suppression lists yourself, without sending anything from the browser.",
      },
    ],
  },
  "eml-inspector": {
    primaryIntent:
      "inspect a saved email file without a mail client",
    introduction:
      "Support and deliverability teams use this workspace to open a saved .eml file without importing it into a mailbox. It parses addressing, routing hops, authentication results, body parts, and attachments locally, so a suspicious message can be inspected without executing its HTML or contacting its sender.",
    benefits: [
      {
        title: "Headers without a mail client",
        body: "Read From, To, Cc, Subject, Date, and Message-ID without importing the message into a live mailbox.",
      },
      {
        title: "Routing and auth in one view",
        body: "Compare Received hops with the SPF, DKIM, and DMARC results recorded by the receiving server.",
      },
      {
        title: "Safe body inspection",
        body: "Read the text part directly and view the HTML part only as escaped source, never as rendered markup.",
      },
      {
        title: "Attachment inventory",
        body: "List filenames, content types, and sizes without extracting or opening the attachment content.",
      },
    ],
    steps: [
      {
        title: "Open the saved message",
        body: "Use the file opener or paste the raw .eml source into the workspace.",
      },
      {
        title: "Read the summary",
        body: "Check From, To, Cc, Subject, Date, and Message-ID before diving into parts.",
      },
      {
        title: "Trace the route",
        body: "Walk the Received hops from top to bottom and compare the Authentication-Results verdicts.",
      },
      {
        title: "Inspect body parts",
        body: "Read the text part directly and view HTML only as escaped source with the source toggle.",
      },
      {
        title: "Review attachments",
        body: "List filenames, content types, and sizes without extracting or opening them.",
      },
    ],
    example: {
      input:
        'From: Alice Example <alice@example.com>\nTo: Bob <bob@example.net>, carol@example.org\nSubject: Test message\nMessage-ID: <abc123@example.com>\nReceived: from mail.example.com by mx.example.net with ESMTPS; Wed, 18 Nov 2026 10:40:05 +0000\nAuthentication-Results: mx.example.net; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com; dmarc=pass header.from=example.com\n\nHello world',
      output:
        "from: Alice Example <alice@example.com>\nto: Bob <bob@example.net>, carol@example.org\nsubject: Test message\nreceived: mail.example.com -> mx.example.net (ESMTPS)\nauthentication: spf=pass, dkim=pass, dmarc=pass\ntext: Hello world",
      explanation:
        "The inspector parses the addressing and Message-ID headers, reads the single Received hop, and reports the three authentication verdicts exactly as the receiving server recorded them. The body has no MIME boundary, so the whole body is treated as text.",
    },
    useCases: [
      {
        title: "Phishing triage",
        body: "Inspect a reported message's routing and authentication results without rendering active content.",
        audience: "Security and IT teams",
      },
      {
        title: "Deliverability debugging",
        body: "Compare SPF, DKIM, and DMARC results with the Received chain when a message lands unexpectedly.",
        audience: "Email administrators",
      },
      {
        title: "Support handoffs",
        body: "Give a vendor the parsed facts of a customer's .eml without forwarding the original file.",
        audience: "Support teams",
      },
    ],
    limitations: [
      "HTML is shown as escaped source text only and is never rendered.",
      "Attachments are listed, not extracted or scanned.",
      "Quoted-printable and base64 text parts are decoded; exotic charsets and nested multiparts may be incomplete.",
      "Authentication results are read from the headers, not independently verified by this tool.",
    ],
    faqs: [
      {
        question: "Does opening an .eml file here run its scripts?",
        answer:
          "No. The HTML part is displayed as escaped source text inside a preformatted block, and no part of the message is executed.",
      },
      {
        question: "Can I download an attachment from the inspector?",
        answer:
          "No. The tool lists filename, content type, and size so you can identify parts, but extraction is intentionally out of scope.",
      },
      {
        question: "Why are authentication results shown but not verified?",
        answer:
          "They are claims recorded by the receiving server in the header. The workspace does not re-run SPF, DKIM, or DMARC checks, so treat them as reported values.",
      },
      {
        question: "What happens with unusual encodings?",
        answer:
          "Base64 and quoted-printable text parts are decoded. Other charsets or heavily nested MIME structures may be incomplete, and the raw source remains the source of truth.",
      },
    ],
  },
  "bounce-dsn-parser": {
    primaryIntent:
      "parse an RFC 3464 delivery status notification or pasted bounce in the browser into per-recipient actions, enhanced status codes, severity, categories, and suggested next steps",
    introduction:
      "Paste a bounce message, NDR, or delivery status notification and the parser reads what the reporting server actually recorded. For a standard RFC 3464 multipart/report it extracts the per-message Reporting-MTA and Arrival-Date plus each recipient block: Final-Recipient, Original-Recipient, Action, Status, Diagnostic-Code, Remote-MTA, Last-Attempt-Date, and Will-Retry-Until. Enhanced status codes are decoded into a severity, a category, and a suggested next step. When a message has no complete delivery-status part, a heuristic scanner looks for DSN fields and bounce codes in Outlook or Exchange prose and ESP notices, flags the report with usedHeuristicFallback, and lists warnings. Input without any recognizable DSN fields or bounce codes returns an explicit inconclusive result instead of a clean verdict. Everything runs in your browser on your device, the message is never logged or sent anywhere, and input is capped at 512 KB. Pair it with List Cleaner for list hygiene, EML Inspector for raw message structure, and ARF Parser for abuse report decoding.",
    benefits: [
      {
        title: "Per-message and per-recipient fields",
        body: "The report shows the Reporting-MTA and Arrival-Date once, then a card for every recipient with its action badge, enhanced status code, severity, category, suggested next step, diagnostic code, remote MTA, last attempt date, and retry deadline. Null fields are omitted instead of shown as empty guesses.",
      },
      {
        title: "Enhanced status codes explained",
        body: "Status codes such as 5.1.1 or 4.4.1 are split by class: 5.x.x is a permanent failure, 4.x.x is transient and may be retried, and 2.x.x is a success report. Known codes map to a specific category and remediation hint; unfamiliar codes fall back to a family-level explanation, and a missing Status field is reported as unknown severity rather than assumed permanent.",
      },
      {
        title: "Transparent heuristic fallback",
        body: "NDRs from Outlook and Exchange or plain-text notices from an ESP often lack a message/delivery-status part. The parser scans the text for fields like Final-Recipient, Action, Status, and Remote Server returned lines, then marks the report with a usedHeuristicFallback badge and writes warnings so you can tell inferred structure from RFC 3464 fields.",
      },
      {
        title: "Inconclusive is never clean",
        body: "If the pasted text contains no recognizable delivery-status fields or bounce status codes, the tool returns an explicit inconclusive panel: no verdict was produced, this is not an error, and it is not a clean result. Recognizable parses can be copied as JSON or downloaded as bounce-dsn-report.json for a ticket or runbook.",
      },
    ],
    steps: [
      {
        title: "Paste or open the bounce message",
        body: "Paste the full NDR, including headers when you have them, into the monospace input box, or use Open file to load a local .eml or .txt file of up to 512 KB. Opening a file reads it directly in your browser and does not send it anywhere.",
      },
      {
        title: "Run the on-device parser",
        body: "Select Parse bounce. The parser first looks for a multipart/report message/delivery-status structure and RFC 3464 field blocks, then falls back to its heuristic scanner for prose or partially forwarded notices. Input over 512 KB is rejected before parsing.",
      },
      {
        title: "Review the summary strip",
        body: "Check the overall outcome badge, the Reporting-MTA or Not reported label, the Arrival-Date, and the counts for total, failed, delayed, delivered, and other recipients. A heuristic fallback badge and a warnings list appear here whenever the parse relied on text scanning or hit an anomaly such as a missing Status field or an Action/Status mismatch.",
      },
      {
        title: "Inspect per-recipient findings",
        body: "Each recipient card lists only the fields that were present: action, enhanced status code, severity, category, suggested next step, diagnostic code, remote MTA, last attempt, and retry deadline. Use the suggested next step as a starting point, then confirm the mailbox, domain, or policy condition before resending.",
      },
      {
        title: "Copy or download the JSON report",
        body: "Use Copy report JSON to place the structured report on your clipboard, or Download JSON to save bounce-dsn-report.json. The report contains the summary, counts, warnings, and recipient records without the original message body.",
      },
    ],
    example: {
      input: `From: Mail Delivery Subsystem <MAILER-DAEMON@mx.example.net>
To: sender@example.com
Subject: Delivery Status Notification (Failure)
Date: Thu, 17 Dec 2026 12:00:00 +0000
MIME-Version: 1.0
Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_123"

--bnd_123
Content-Type: text/plain; charset=us-ascii

Your message could not be delivered to one or more recipients.

--bnd_123
Content-Type: message/delivery-status

Reporting-MTA: dns; mx.example.net
Arrival-Date: Thu, 17 Dec 2026 11:59:00 +0000

Final-Recipient: rfc822; a@example.com
Action: failed
Status: 5.1.1
Remote-MTA: dns; mx.example.org
Last-Attempt-Date: Thu, 17 Dec 2026 12:00:00 +0000
Diagnostic-Code: smtp;
 550 5.1.1 <a@example.com>: Recipient address rejected

--bnd_123--`,
      output: `reportingMta: dns; mx.example.net
arrivalDate: Thu, 17 Dec 2026 11:59:00 +0000
counts: total 1, failed 1, delayed 0, delivered 0, other 0
overallOutcome: failed
usedHeuristicFallback: false
warnings: none
recipient: a@example.com
action: failed
status: 5.1.1
severity: permanent
category: Bad destination mailbox address
suggestedFix: Verify the recipient address and confirm the mailbox exists before resending.
diagnosticCode: smtp; 550 5.1.1 <a@example.com>: Recipient address rejected
remoteMta: dns; mx.example.org
lastAttemptDate: Thu, 17 Dec 2026 12:00:00 +0000
willRetryUntil: null`,
      explanation:
        "This fixture is a standard multipart/report with a message/delivery-status part, so the parser reads the RFC 3464 fields directly and sets usedHeuristicFallback to false with no warnings. The per-message block gives Reporting-MTA dns; mx.example.net and the arrival date; the recipient block gives Final-Recipient a@example.com, Action failed, Status 5.1.1, Remote-MTA dns; mx.example.org, and the folded Diagnostic-Code. Status class 5 is permanent, so the recipient severity is permanent, the category is Bad destination mailbox address, and the suggested fix is to verify the address and confirm the mailbox exists before resending. No Will-Retry-Until field is present, so willRetryUntil is null, and the single failed recipient makes the overall outcome failed.",
    },
    useCases: [
      {
        title: "Separating hard failures from delayed attempts",
        body: "Paste an NDR from a mailbox provider and compare the failed, delayed, and delivered counts before removing addresses from a list or retrying a deferred recipient.",
        audience: "email operations teams",
      },
      {
        title: "Decoding forwarded Outlook and Exchange bounces",
        body: "Copy the Delivery has failed to these recipients prose from a forwarded NDR and let the heuristic fallback recover the recipient, status code such as 5.1.1, and category even without MIME delivery-status fields.",
        audience: "customer support staff",
      },
      {
        title: "Auditing remote MTA rejections",
        body: "Collect Diagnostic-Code and Remote-MTA values from campaign bounces as JSON to spot repeated policy, authentication, or mailbox rejections across sends.",
        audience: "deliverability analysts",
      },
    ],
    limitations: [
      "Heuristic fallback is best-effort: Outlook or Exchange prose, ESP notices, and plain text are scanned for addresses and bounce codes, and the usedHeuristicFallback flag plus warnings mark results that were inferred rather than read from RFC 3464 fields.",
      "Forwarded, indented, or re-wrapped bounces may lose field boundaries or diagnostic line continuations, so some recipients or status codes can be missed or merged; paste the original raw message when possible.",
      "Quoted-printable delivery-status parts are decoded, but unusual transfer encodings, base64-wrapped parts, or deeply nested MIME structures can be misread or incomplete.",
      "The parser reads the message only. It does not verify whether a mailbox exists, send test mail, query DNS, or check SPF, DKIM, and DMARC records, and its suggested fixes are guidance rather than proof that a retry will be accepted.",
      "Input is capped at 512 KB and parsing runs entirely in your browser on your device; the pasted or opened content is never logged or sent to a server.",
    ],
    faqs: [
      {
        question: "What does an inconclusive result mean in the bounce parser?",
        answer:
          "It means no recognizable delivery-status fields or bounce codes were found in the pasted text, so no verdict was produced. The panel states this explicitly: it is not an error and not a clean result. Paste the full raw NDR, including MIME headers and the message/delivery-status part, and try again.",
      },
      {
        question: "When does the parser fall back to heuristics?",
        answer:
          "When the input has no complete multipart/report delivery-status part but still contains recognizable DSN fields or bounce codes, such as Outlook and Exchange prose with Remote Server returned lines or an ESP text notice. The report then shows a usedHeuristicFallback badge and warnings, and fields such as action may be null when the prose did not state them.",
      },
      {
        question: "How are enhanced status codes turned into severity and category?",
        answer:
          "The first digit sets the class: 5.x.x is a permanent failure, 4.x.x is a transient failure, and 2.x.x is a success report. Specific codes map to categories such as 5.1.1 Bad destination mailbox address or 4.2.2 Mailbox full (temporary); unrecognized codes get a family-level category, and a recipient with no Status field gets unknown severity and the category No enhanced status code reported.",
      },
      {
        question: "Does the tool test mailbox existence or query DNS?",
        answer:
          "No. It only parses the text of the message you provide. It does not connect to mail servers, probe mailboxes, query DNS, or evaluate SPF, DKIM, and DMARC, and it makes no network requests from the page.",
      },
      {
        question: "Is the pasted bounce stored or logged anywhere?",
        answer:
          "No. Parsing happens entirely in your browser on your device. The message, parsed report, and exported JSON stay local, and the content is never logged, transmitted, or retained by ToolHub.",
      },
    ],
  },
  "dkim-generator": {
    primaryIntent:
      "create a fresh 2048-bit RSA DKIM keypair in the browser and format the selector DNS TXT record plus PKCS8 private key for email signing",
    introduction:
      "Enter a selector and signing domain, then generate a fresh 2048-bit RSA keypair locally with the browser WebCrypto API using RSASSA-PKCS1-v1_5 and SHA-256. The tool exports the public key as SPKI base64, builds the DKIM TXT value v=DKIM1; k=rsa; p=<base64> as quoted 255-character chunks and as one unquoted value, and presents the private key as PKCS8 PEM wrapped at 64 characters. Generation runs on your device with no server handler, storage, or logging: the private key lives only in browser page state, and reloading or leaving the page discards it.",
    benefits: [
      {
        title: "Keypair generated inside the tab",
        body: "WebCrypto generates a 2048-bit RSA keypair with SHA-256 directly in the page; both keys stay in browser state, with no upload, logging, or local storage, and a reload discards them.",
      },
      {
        title: "Two TXT record quoting forms",
        body: "The DNS value is built as v=DKIM1; k=rsa; p=<base64> and shown both as 255-character quoted chunks for zone files and as a single unquoted value for DNS panels that add their own quoting.",
      },
      {
        title: "PKCS8 private key and SPKI public key",
        body: "The private key is exported as PKCS8 PEM with a -----BEGIN PRIVATE KEY----- header and 64-character base64 lines, downloadable as <selector>.private.key.pem, while the public key is exported as SPKI base64.",
      },
      {
        title: "Selector and domain checked first",
        body: "Selector and domain inputs are trimmed, lowercased, and validated before key generation, rejecting whitespace, control characters, bad edge characters, empty labels, and overlong values with a specific message.",
      },
    ],
    steps: [
      {
        title: "Open the DKIM key generator",
        body: "Load the DKIM Key Generator workspace. The selector field starts with the value mail; the domain field is empty and expects the signing domain, not a full URL or email address.",
      },
      {
        title: "Enter selector and domain labels",
        body: "Type the selector your mail server or ESP is configured to sign with, such as mail or s1, and the domain that will sign mail, such as example.com. Both are normalized to lowercase before use.",
      },
      {
        title: "Run the local RSA 2048 generation",
        body: "Press Generate 2048-bit keypair and wait while WebCrypto creates the keys in your browser; this can take a moment and requires a secure browser context with crypto.subtle available.",
      },
      {
        title: "Copy the DNS name and TXT value",
        body: "Publish the shown record name <selector>._domainkey.<domain>. Choose the quoted 255-character chunks or the single unquoted value depending on how your DNS panel handles TXT quoting and parentheses.",
      },
      {
        title: "Save the private key before leaving",
        body: "Copy the PKCS8 PEM private key or press Download PEM to save <selector>.private.key.pem. The key exists only in page state, so copy or download it before reloading or closing the tab.",
      },
    ],
    example: {
      input: `Selector: "  Mail "
Domain: "Example.COM"
Public key base64: MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtestkeyA`,
      output: `selector: mail
domain: example.com
fqdn: mail._domainkey.example.com
recordValue: v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtestkeyA`,
      explanation:
        "The selector is trimmed and lowercased, the domain lowercases to example.com, and the record builder produces fqdn mail._domainkey.example.com with the v=DKIM1; k=rsa; p= prefix. Because this sample value is under 255 characters it becomes a single quoted TXT string; a real generated 2048-bit key is longer and is split into multiple quoted 255-character chunks.",
    },
    useCases: [
      {
        title: "Publishing DKIM for a new sending domain",
        body: "Generate the keypair locally, place the public TXT value in DNS at the selector name, and load the PEM private key into the signer that sends your mail.",
        audience: "email administrators",
      },
      {
        title: "Rotating a selector and retiring an old key",
        body: "Create a new selector and keypair, publish its TXT record, switch signing once the record resolves, and then remove the previous selector after mail flow is confirmed.",
        audience: "deliverability engineers",
      },
      {
        title: "Separating DNS access from signing access",
        body: "Give the DNS team only the record name and public TXT value while keeping the private key PEM on the mail server or ESP that performs signing.",
        audience: "devops and IT teams",
      },
    ],
    limitations: [
      "Only RSA 2048-bit keys with RSASSA-PKCS1-v1_5 and SHA-256 are generated; Ed25519 and other key sizes or algorithms are not supported.",
      "The tool only validates labels, formats the TXT record, and exports PEM keys; it does not sign messages, provide canonicalization or signing guidance, publish DNS, or test a selector.",
      "Keys are held only in browser page state with no server handler, storage, or logging; reloading or leaving the page discards them and regenerating replaces the previous pair, so copy the private key first.",
      "WebCrypto requires a secure context, so generation fails when crypto.subtle is unavailable on a plain HTTP origin.",
      "DNS panels differ in how they quote or parenthesize TXT strings, so the quoted chunks or single unquoted value may need to be pasted through the panel's own TXT editor.",
    ],
    faqs: [
      {
        question: "Where do the generated keys exist while I use the generator?",
        answer:
          "Only in the page's browser state. WebCrypto runs locally in the tab, there is no server handler that receives the keys, and nothing is stored or logged; a reload or navigation away discards both keys immediately.",
      },
      {
        question: "When should I use the quoted chunks instead of the unquoted TXT value?",
        answer:
          "Use the quoted 255-character chunks when your DNS panel expects zone-file string syntax, and use the single unquoted value when the panel quotes TXT data itself or has a dedicated DKIM or TXT editor. Panels vary, so follow the format your provider accepts.",
      },
      {
        question: "Can the generator make Ed25519 keys or a smaller RSA key?",
        answer:
          "No. It always requests a 2048-bit RSA keypair using RSASSA-PKCS1-v1_5 with SHA-256. Ed25519 and other sizes are outside the WebCrypto options used here, so those require separate tooling.",
      },
      {
        question: "How is the private key formatted for download?",
        answer:
          "The private key is exported as PKCS8 PEM with a -----BEGIN PRIVATE KEY----- header, 64-character base64 lines, and a trailing -----END PRIVATE KEY----- line. The Download PEM button saves it as <selector>.private.key.pem.",
      },
      {
        question: "Does the tool publish DNS or confirm my DKIM signing works?",
        answer:
          "Neither. It performs no DNS lookups and sends no mail; it only builds the record name, TXT value, and PEM outputs. Publish the TXT record with your provider and verify the selector with a DNS or authentication checker before switching live signing.",
      },
    ],
  },
  "subject-preview": {
    primaryIntent:
      "estimate inbox truncation for a subject line and preheader across Gmail, Outlook, and Apple Mail profiles with an approximate character-width model",
    introduction:
      "Paste a subject line and optional preheader to see approximate cut points across six Gmail, Outlook, and Apple Mail desktop and mobile profiles. Truncation uses an approximate character-width model with fixed column budgets: CJK and emoji count as wide, combining marks as zero, uppercase and wide letters as heavier than lowercase, and ellipses are added without splitting surrogate pairs. Each field is capped at 500 code points, an optional custom width from 1 to 200 applies to both fields, and results are explicitly approximate rather than pixel-accurate screenshots because real truncation also depends on client version, font, DPI, and settings. Everything runs in your browser and nothing leaves your device.",
    benefits: [
      {
        title: "Six built-in client column budgets",
        body: "Gmail Mobile uses 34 subject and 70 preheader columns, Gmail Desktop 70 and 100, Outlook Mobile 32 and 70, Outlook Desktop 58 and 90, Apple Mail Mobile 30 and 60, and Apple Mail Desktop 62 and 95.",
      },
      {
        title: "Width-aware cutoffs instead of character counts",
        body: "The heuristic counts CJK, Hangul, and emoji as two columns, combining and zero-width marks as zero, spaces and narrow punctuation as 0.5, m/w/M/W/@ as 1.4, uppercase as 1.15, and other characters as 1 before appending an ellipsis.",
      },
      {
        title: "Optional custom column width",
        body: "Enter a whole number from 1 to 200 to add a Custom width profile that applies the same column budget to both the subject and preheader; out-of-range or non-integer values are skipped with a warning.",
      },
      {
        title: "Caps, normalization, and safety details",
        body: "Each field is capped at 500 code points with a warning past the cap, line breaks and tabs normalize to spaces, other control characters are stripped, trailing spaces are trimmed before ellipses, and surrogate pairs are never split.",
      },
    ],
    steps: [
      {
        title: "Open the subject line preview",
        body: "Load the Subject Line Preview workspace. The subject and preheader inputs start empty, and a Sample button can fill both fields when you want to inspect the report layout first.",
      },
      {
        title: "Type or paste the subject line",
        body: "Enter the subject into the Subject line field. A counter shows Unicode code points against the 500-character cap, and anything beyond the cap is ignored and reported as a warning.",
      },
      {
        title: "Add an optional preheader",
        body: "Paste the preheader into the Preheader field to preview it as a separate line for every profile. It has its own 500-code-point cap and truncates independently of the subject.",
      },
      {
        title: "Set a custom width when needed",
        body: "Enter a whole number from 1 to 200 in Custom width in columns to add a custom profile for both subject and preheader; leave it blank to compare only the six built-in profiles.",
      },
      {
        title: "Compare profile cards and overflow",
        body: "Review each card for the subject and preheader preview, column usage against its limit, overflow in columns, and fits or truncated badges; mobile and Apple Mail profiles cut earliest.",
      },
      {
        title: "Copy the summary or JSON",
        body: "Use Copy summary for a plain-text report with the method note and per-profile previews, or Copy JSON for the raw evaluation including warnings, then paste it into a brief or ticket.",
      },
    ],
    example: {
      input: `Subject: 40 repetitions of the CJK character U+6F22
Preheader: (empty)
Custom width: (not set)`,
      output: `Gmail - Mobile
subject.width: 80
subject.limit: 34
subject.overflow: 46
subject.truncated: true
subject.preview: 16 repetitions of U+6F22 followed by "..."`,
      explanation:
        "Each U+6F22 code point measures 2 columns, so 40 copies measure 80 columns against the Gmail Mobile subject budget of 34. The model keeps 16 wide characters (32 columns) plus the 1.5-column ellipsis for 33.5 columns, reports overflow 46, and never splits a code point while cutting.",
    },
    useCases: [
      {
        title: "Checking a subject before scheduling a campaign",
        body: "Paste the planned subject and see whether the offer and brand name survive the narrowest mobile budgets before the send is queued.",
        audience: "email marketers",
      },
      {
        title: "Comparing mobile and desktop cut points",
        body: "Use the six cards side by side to check how much more of the same wording fits in desktop inbox panes than in mobile lists.",
        audience: "campaign managers",
      },
      {
        title: "Testing preheaders and custom layouts",
        body: "Check whether a preheader adds new information after truncation on each client, and enter a custom column width when you want to model a layout outside the six presets.",
        audience: "copywriters and content teams",
      },
    ],
    limitations: [
      "Results come from an approximate character-width model, not pixel-accurate screenshots or live renders from Gmail, Outlook, or Apple Mail.",
      "Real truncation varies with client version, font, DPI, user text-size settings, and inbox layout, so treat the cut points as guidance rather than exact predictions.",
      "Only the subject and preheader text are modeled; sender name, avatar, badges, thread counts, list padding, and device pixel density are not simulated.",
      "Subject and preheader are each capped at 500 Unicode code points, with extra input ignored and reported as a warning, and line breaks, tabs, and control characters are normalized before measuring.",
      "The built-in profiles use fixed budgets; the optional custom width is a manual 1-to-200 column budget applied to both fields, not a capture of another client.",
    ],
    faqs: [
      {
        question: "Are the preview cards actual screenshots from email apps?",
        answer:
          "No. Every card is computed from a character-width model and fixed column budgets, and the tool labels results as approximate. Real inboxes render with their own fonts and layouts, so the cards are not pixel-accurate captures.",
      },
      {
        question: "Which column budgets are built into the six client profiles?",
        answer:
          "The subject and preheader budgets are: Gmail Mobile 34 and 70, Gmail Desktop 70 and 100, Outlook Mobile 32 and 70, Outlook Desktop 58 and 90, Apple Mail Mobile 30 and 60, and Apple Mail Desktop 62 and 95 columns.",
      },
      {
        question: "How does the heuristic measure CJK, emoji, accents, and uppercase text?",
        answer:
          "CJK ideographs, Hangul, and emoji count as 2 columns; combining marks, zero-width characters, and control characters count as 0; spaces, narrow punctuation, i, l, and similar glyphs count as 0.5; m, w, M, W, and @ count as 1.4; uppercase letters count as 1.15; and ordinary characters count as 1.",
      },
      {
        question: "How does the optional custom width affect the results?",
        answer:
          "A whole number from 1 to 200 adds a Custom width profile at the end of the grid, and its column budget is used for both the subject line and the preheader. Values outside that range or non-integers are ignored and produce a warning.",
      },
      {
        question: "What happens when my subject or preheader exceeds 500 characters?",
        answer:
          "Each field is measured only up to its first 500 Unicode code points, where an emoji surrogate pair counts as one code point, and the tool emits a warning that the excess was ignored. Line breaks and tabs become spaces and other control characters are removed before width calculation.",
      },
    ],
  },

"homoglyph-checker": {
  primaryIntent:
    "screen pasted text, email addresses, URLs, and bare domains for mixed-script homoglyph letters, punycode lookalike hosts, and invisible Unicode controls using only local heuristic rules",
  introduction:
    "Paste up to 64 KB of text, email addresses, URLs, or bare domains and the checker scans every code point in your browser. It separates Latin from Cyrillic, Greek, and Armenian letters, flags words that mix Latin with those scripts when a confusable character sits in the word, decodes xn-- labels under RFC 3492 to show the Unicode host and its Latin skeleton, and lists zero-width, soft-hyphen, and bidi control characters. Risk is reported as none, low, medium, or high, and the summary only describes what was found rather than declaring the input safe. Nothing is sent to a server: there are no DNS, WHOIS, or reputation lookups.",
  benefits: [
    {
      title: "Mixed-script words flagged per character",
      body: "When a word contains Latin letters alongside Cyrillic, Greek, or Armenian letters, every character in the 66-entry confusable table is reported with its index, code point, script, and the Latin letter it resembles.",
    },
    {
      title: "Punycode labels decoded to Unicode",
      body: "Hostname labels starting with xn-- are decoded with an RFC 3492 decoder and reduced to a Latin skeleton, so xn--pypal-4ve.com resolves visually to paypal.com and its Cyrillic a is called out as high severity.",
    },
    {
      title: "Invisible and bidi controls separated by severity",
      body: "Zero-width spaces, joiners, word joiners, the BOM, and soft hyphens raise warnings, while bidi embeddings, overrides, isolates, and direction marks are treated as high-severity controls.",
    },
    {
      title: "Entity extraction without network calls",
      body: "Email addresses, http and https URLs, and bare dotted domains are pulled from the text and reported with host, punycode status, Unicode form, and Latin skeleton, using bundled tables only.",
    },
  ],
  steps: [
    {
      title: "Paste up to 64 KB of suspicious text",
      body: "Place the message, header snippet, email address, URL, or list of domains into the checker. Input is measured in UTF-8 bytes and anything above 65536 bytes is rejected as too large before scanning begins.",
    },
    {
      title: "Read the script breakdown and mixed-word count",
      body: "The result counts letters per script and records how many words mix Latin with Cyrillic, Greek, or Armenian; pure Cyrillic, Greek, and Armenian words and accented Latin words are counted but do not raise a mixed-script finding.",
    },
    {
      title: "Inspect each confusable code point",
      body: "For every flagged character review the index, Unicode name, code point, severity, and the Latin lookalike it maps to, together with a short context window, so a Cyrillic a is distinguished from a Latin a.",
    },
    {
      title: "Check extracted emails, URLs, and domains",
      body: "Each extracted email address, URL, and bare domain is listed with its normalized host; the punycode flag shows whether any label began with xn--, and the Unicode and Latin skeleton columns show what the host actually spells.",
    },
    {
      title: "Review punycode decoding warnings",
      body: "If a label beginning with xn-- cannot be decoded, the domain still appears with a null Unicode value and a warning explains that the punycode label could not be decoded instead of guessing at its contents.",
    },
    {
      title: "Interpret the risk level and summary",
      body: "High means at least one high-severity finding, medium means only warning-level findings, and none means no findings; low is reserved for findings that are neither high nor warning. The summary states the finding count and risk and never declares the input safe.",
    },
  ],
  example: {
    input: "xn--pypal-4ve.com",
    output: `risk: high
findings: 1
finding[0]: index 0, char U+0430 (CYRILLIC SMALL LETTER A), script Cyrillic, looksLike a, severity high, reason punycode domain, context xn--pypal-4ve.com
domain: token xn--pypal-4ve.com, host xn--pypal-4ve.com, punycode true, unicode p\\u0430ypal.com, looksLike paypal.com, findings 1
summary: Found 1 finding; risk high.`,
    explanation:
      "From the punycode domains test 'decodes a confusable punycode domain' in src/tools/homoglyph-checker/tests/homoglyph-checker.spec.ts: the label xn--pypal-4ve decodes to p\\u0430ypal.com, where U+0430 is CYRILLIC SMALL LETTER A and the Latin skeleton is paypal.com. The finding is recorded at index 0 with reason 'punycode domain' and severity 'high', the summary is 'Found 1 finding; risk high.', and the result risk is 'high'.",
  },
  useCases: [
    {
      title: "Triaging reported phishing links",
      body: "Inspect the sender address, display name, and links in a suspicious message to see whether a host mixes scripts, hides behind a punycode label, or carries invisible direction controls before escalating.",
      audience: "email security analysts",
    },
    {
      title: "Screening lookalike domain submissions",
      body: "Run domains from a takedown queue through the checker to read the decoded Unicode label and Latin skeleton, then decide which cases deserve manual confirmation against your brand's official domains.",
      audience: "brand protection teams",
    },
    {
      title: "Auditing form and chat input for hidden characters",
      body: "Paste names, subject lines, or free-text fields that look ordinary but behave oddly to surface zero-width characters, soft hyphens, or bidi overrides at their exact code point indexes.",
      audience: "trust and safety moderators",
    },
  ],
  limitations: [
    "The confusable table is a curated subset of 66 Cyrillic, Greek, and Armenian characters mapped to Latin skeletons; it is not the full Unicode confusables data and other scripts are not mapped.",
    "CJK, Hebrew, Arabic, Devanagari, Thai, Hangul, Hiragana, and Katakana ranges are identified for script counts but have no confusable entries, so CJK lookalikes are not detected.",
    "The checker does not compare an IDN homograph against a brand list or trademark database, so a paypal.com skeleton is evidence about the characters only, not of impersonation.",
    "Novel or unlisted lookalikes, combining marks, and visual similarities outside the 66-entry table can be missed; a mixed-script word with no table entry increments the mixed-word count but produces no finding.",
    "No DNS, WHOIS, certificate, or reputation lookup is performed and the tool makes no network requests; it cannot confirm who owns a domain or whether the domain is malicious.",
    "Input is limited to 65536 UTF-8 bytes and findings default to a cap of 200, after which a warning notes the truncation.",
  ],
  faqs: [
    {
      question: "What makes a word count as mixed-script in this checker?",
      answer:
        "A word is counted when it contains at least one Latin letter and at least one letter from Cyrillic, Greek, or Armenian. A finding is emitted only for characters that also appear in the 66-entry confusable table, so a mixed word with no listed lookalike raises the word count without a finding.",
    },
    {
      question: "Are pure Cyrillic words or accented Latin text flagged?",
      answer:
        "No. A word written entirely in Cyrillic, Greek, or Armenian is counted in the script totals but is not treated as mixed, and accented Latin letters such as the e-acute in cafe are classified as Latin, so they pass with no findings and risk stays none.",
    },
    {
      question: "How are xn-- domains decoded and scored?",
      answer:
        "Every label beginning with xn-- is decoded locally under RFC 3492. A decoded confusable character or non-Latin letter raises a high-severity 'punycode domain' finding, and the domain report shows the Unicode label, the Latin skeleton, and the finding count; a benign label such as xn--bcher-kva decodes to bucher with an umlaut and stays at risk none.",
    },
    {
      question: "What is the difference between a warning and a high finding?",
      answer:
        "Zero-width spaces, joiners, word joiners, the zero-width no-break space, and soft hyphens are warnings that set risk to medium when no high finding exists. Bidi embeddings, overrides, isolates, direction marks, and the Arabic letter mark are high-severity controls, and mixed-script and punycode confusables are also high.",
    },
    {
      question: "What do the none, low, medium, and high risk levels mean?",
      answer:
        "High is assigned when any finding is high severity, medium when the highest finding is a warning, and none when there are no findings. Low is reserved for findings that are neither high nor warning, though the current rules emit only high and warning findings.",
    },
    {
      question: "Can the summary prove that a message is safe?",
      answer:
        "No. A clean result reports risk none with the wording that no mixed-script confusable characters or invisible controls were found, which describes only the rules that ran; the check is heuristic, uses no reputation or DNS data, and cannot rule out spoofing outside its table.",
    },
  ],
},} as const satisfies Partial<Record<ToolSlug, ToolGuide>>;

