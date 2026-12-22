import type { ToolCollection } from "@/lib/registry";
import type { CollectionGuide } from "./guide-types";

export const collectionGuides = {
  "email-deliverability": {
    primaryIntent:
      "Prepare, score, and troubleshoot a campaign from neutral template to authenticated sending infrastructure.",
    introduction:
      "Most visitors arrive holding a campaign artifact: a finished creative, a captured header block, a raw recipient export, or a domain that keeps landing in spam. The template tools come first — Creative → Template Converter neutralizes a creative for inbox testing, while Email Header Reverse Converter turns a real header block into a reusable pattern template with date, recipient, and variable-atom macros. Spam-Trigger Checker then scores the copy against multilingual trigger dictionaries and rewrites risky phrases without breaking markup, and List Cleaner deduplicates and syntax-validates the address list before anything is sent. When the content is ready, the infrastructure side takes over: Email DNS Analyzer audits SPF, DMARC, common DKIM selectors, and MX records for the sending domain, and Sender Score & Blacklist Report checks the sending IPv4 address against seven DNS blocklists with reverse DNS, ASN, and holder context.",
    audience:
      "Deliverability practitioners and email marketers who need to explain why a campaign landed in spam, and ESP or in-house sending teams who maintain authenticated domains and warm IP pools. They are typically preparing a seed test, cleaning an imported list, or proving that SPF, DKIM, and DMARC are correctly published before a send.",
    workflow: [
      {
        title: "Neutralize the creative for testing",
        body: "Paste the campaign HTML into Creative → Template Converter to produce a neutral test template that keeps tags, links, layout, and protected placeholders intact. This removes content bias from seed and inbox-placement tests.",
      },
      {
        title: "Derive pattern templates from real mail",
        body: "Run a captured header block through Email Header Reverse Converter to generate a campaign pattern template with SMTP date, recipient, and variable-atom macros. It runs on-device, so header values never leave the browser.",
      },
      {
        title: "Score and rewrite the copy",
        body: "Check the message in Spam-Trigger Checker, which highlights trigger phrases in English, French, Dutch, Danish, and Swedish and offers markup-preserving rewrites. Iterate until the remaining risks are ones you have deliberately accepted.",
      },
      {
        title: "Clean the recipient list",
        body: "Drop the raw export into List Cleaner to trim and deduplicate lines, extract emails, URLs, or domains, validate address syntax, and export TXT or CSV. Cleaning happens in the browser, so list contents stay private.",
      },
      {
        title: "Verify domain and IP reputation",
        body: "Audit the sending domain with Email DNS Analyzer for SPF include chains, DMARC policy, common DKIM selectors, and MX records. Then run the sending IPv4 address through Sender Score & Blacklist Report to see blocklist listings plus reverse DNS, ASN, holder, and country context.",
      },
    ],
    faqs: [
      {
        question:
          "Do all of the email and deliverability tools process data the same way?",
        answer:
          "No. Creative → Template Converter, Email Header Reverse Converter, Spam-Trigger Checker, and List Cleaner run on-device; Email DNS Analyzer sends only the domain name to the ToolHub server for DNS queries; HTML Creative Translator and Sender Score & Blacklist Report reach external providers such as Google Translate, DeepL, DNS blocklist zones, and RIPEstat.",
      },
      {
        question: "Do I need an account to use these email tools?",
        answer:
          "No. All seven workspaces run without sign-in, and the on-device tools never upload your creative, headers, copy, or lists. Only the networked tools disclose exactly what they send, and each workspace states that before you run anything.",
      },
      {
        question: "What does the beta label mean for HTML translation and sender scoring?",
        answer:
          "HTML Creative Translator and Sender Score & Blacklist Report depend on external providers, so availability and output quality vary: translation depends on the configured provider, blocklist queries can be inconclusive, and the official Sender Score value may be unavailable in a given deployment. Both workspaces disclose the providers involved and how long results may sit in a non-durable server cache.",
      },
    ],
  },
  "network-dns": {
    primaryIntent:
      "Answer concrete questions about IPv4 space: what a block contains, who announces it, what resolves to it, and whether its ports respond.",
    introduction:
      "A network or DNS question usually starts with a fragment of infrastructure: a CIDR from a spreadsheet, a hostname from an incident ticket, or an unfamiliar IP in a mail log. Subnet Calculator does the deterministic math first — network, broadcast, host range, netmask, wildcard, usable hosts, and splitting a block into smaller subnets — entirely on-device. DNS Lookup and rDNS Checker then resolve the naming side, one hostname at a time for A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA records, or in batches of up to 512 addresses for PTR records. IP Range Lookup attributes the space, resolving announcing ASN, holder, country, and provider website data per subnet chunk, and Port Checker closes the loop by probing whether TCP ports on public IPv4 targets actually accept connections.",
    audience:
      "Network and DNS operators, site-reliability engineers, and mail server administrators who triage address space daily. They are dividing an allocation into deployable subnets, verifying that a delegation or PTR record propagated, mapping who owns a suspicious range, or confirming firewall changes took effect.",
    workflow: [
      {
        title: "Do the subnet math first",
        body: "Enter the address or CIDR into Subnet Calculator to confirm network and broadcast addresses, host range, netmask, wildcard mask, and usable host count, and split the block into smaller subnets. The calculation is on-device, so internal addressing never leaves the browser.",
      },
      {
        title: "Resolve the records",
        body: "Query DNS Lookup for the A, AAAA, MX, NS, TXT, CNAME, SOA, or CAA records of the hostname in question through the ToolHub server's resolver. This is the fastest way to see what the public DNS actually answers, not what a cached local resolver claims.",
      },
      {
        title: "Reverse-map the address block",
        body: "Batch-resolve PTR records for the IPs, CIDR, or range with rDNS Checker, which can enrich the first 10 addresses with reverse-IP and passive-DNS context. Unexpected or missing PTR records often explain mail rejection or allowlist failures.",
      },
      {
        title: "Establish who owns the space",
        body: "Run the prefix through IP Range Lookup to split it into subnet chunks and resolve the announcing ASN, holder, country, and provider website per chunk via RIPEstat and PeeringDB. Results export to CSV so the attribution can be attached to a ticket.",
      },
      {
        title: "Probe whether ports answer",
        body: "Finish with Port Checker, which runs bounded TCP connect checks across the public IPv4 targets and ports, up to 5,000 address-port combinations per request with progress and CSV export. A closed port where a service should listen usually points at the firewall or the daemon, and the scan proves which.",
      },
    ],
    faqs: [
      {
        question:
          "Which network and DNS tools involve external providers, and which stay local?",
        answer:
          "Subnet Calculator is entirely on-device; DNS Lookup and Port Checker talk only to the ToolHub server, which queries its own resolver or opens bounded TCP connections. IP Range Lookup sends prefixes to RIPEstat and PeeringDB, and rDNS Checker can consult reverse-IP and passive-DNS providers for the first 10 addresses in a batch.",
      },
      {
        question: "Can the Port Checker scan internal or private addresses?",
        answer:
          "No. Port Checker accepts public IPv4 targets only and refuses private and internal ranges, because scanning address space you do not control is neither useful from a shared server nor appropriate. Use Subnet Calculator and rDNS Checker for the internal side of the picture.",
      },
      {
        question: "Why do DNS lookups run on a server instead of in my browser?",
        answer:
          "Browsers cannot send arbitrary DNS queries over port 53, so DNS Lookup and the PTR resolution in rDNS Checker send the hostname or IP addresses to the ToolHub server, which queries its configured resolver. The workspaces label this as a server or external-provider execution and state that hostnames, addresses, and answers are processed for the request rather than cached.",
      },
    ],
  },
  "text-content": {
    primaryIntent:
      "Move text between scripts, generate controlled variations, and verify exactly what changed before content ships.",
    introduction:
      "Content work here tends to begin with a script or language constraint: a name list that must transliterate to Latin, a Cyrillic address block headed for an international form, or a campaign that needs many distinct phrasings from one seed sentence. Latin ↔ Cyrillic Toolkit handles the conversion side across 13 transliteration standards, with visual-twin swapping, mixed-script detection, normalization, and homoglyph stress tests. Spintax Studio then builds variation safely — it validates nested spintax, counts exact combinations, and generates seeded, reproducible versions while protecting campaign macros. Text Diff Checker verifies the result at line, word, or character granularity, and GoodWords generates fresh constrained copy with verified character, word, sentence, or line counts in 28 languages when the deployment has a Gemini key configured.",
    audience:
      "Localization and content teams moving copy between Latin and Cyrillic scripts, campaign copywriters who must produce many genuinely distinct variants of a message, and editors who need proof that a rewrite changed only what was intended.",
    workflow: [
      {
        title: "Convert and stress-test the script",
        body: "Run the source text through Latin ↔ Cyrillic Toolkit to transliterate under the standard your project requires, swap visual twins, and flag mixed-script words. The homoglyph stress tests expose characters that look identical but behave differently in matching and search.",
      },
      {
        title: "Build the variation set",
        body: "Write the spintax in Spintax Studio, which validates nesting, counts the exact number of combinations, and generates seeded reproducible variants while leaving campaign macros untouched. Seeded output means the same seed always reproduces the same variant.",
      },
      {
        title: "Prove what changed",
        body: "Compare the seed and each generated variant in Text Diff Checker at line, word, or character granularity, with case and whitespace controls. This catches accidental macro damage or unintended synonym drift before variants reach production.",
      },
      {
        title: "Generate constrained copy where allowed",
        body: "Use GoodWords to produce positive text in any of 28 languages when an exact character, word, sentence, or line count matters and the deployment has a supported Gemini API key. Generation is verified against the requested count across up to three attempts.",
      },
      {
        title: "Re-verify before handoff",
        body: "Return to Text Diff Checker to confirm the final approved copy against the last draft, so sign-off is based on a concrete diff rather than memory. Both versions stay in the browser throughout the comparison.",
      },
    ],
    faqs: [
      {
        question:
          "Which text and content tools send my writing to an external service?",
        answer:
          "Only GoodWords, which sends the language and format choices, requested count constraint, topic prompt, and an optional prior variation to Google Gemini for generation. Latin ↔ Cyrillic Toolkit, Spintax Studio, and Text Diff Checker all run entirely on-device and never upload the text.",
      },
      {
        question: "Why is GoodWords marked limited while the other text tools are not?",
        answer:
          "GoodWords generation works only when the deployment has a supported Gemini API key configured, so the workspace states that condition explicitly instead of failing silently. The other three tools in this collection need no configuration and are always available.",
      },
      {
        question: "How does the collection handle very large text inputs?",
        answer:
          "Latin ↔ Cyrillic Toolkit processes large inputs in a Web Worker so the interface stays responsive during transliteration, script analysis, and stress-test generation, and it accepts file input directly. Spintax Studio and Text Diff Checker compute in the browser as well, keeping any document size bounded only by the machine's memory.",
      },
    ],
  },
  "developer-data": {
    primaryIntent:
      "Format, validate, convert, and inspect the structured data and token formats developers exchange every day.",
    introduction:
      "The typical session starts with something that refuses to work: JSON with an invisible syntax error, a bearer token whose claims nobody has read, a spreadsheet export that an API will not accept. JSON Formatter pinpoints parsing mistakes with precise line and column messages before beautifying, minifying, sorting, or querying the data. JWT Decoder opens the token's header and payload and inspects its time claims, while Hash Generator computes MD5, SHA-family digests, and HMAC signatures for text or files. Around those sit the format bridges: CSV ↔ JSON Converter for delimited data, Markdown to HTML and HTML Viewer & Beautifier for markup, and Regex Tester for the pattern work that ties extraction and validation together.",
    audience:
      "Application developers, QA engineers, and technical writers who live in structured data. They are debugging an API payload mid-request, checking why a token expired, converting an export for an import script, or verifying a downloaded artifact's checksum before release.",
    workflow: [
      {
        title: "Make the JSON valid and readable",
        body: "Paste the payload into JSON Formatter to get a precise line-and-column error message for anything malformed, then beautify, minify, sort keys, or run a path query. Validation happens on every edit, so structural mistakes surface immediately.",
      },
      {
        title: "Inspect the token",
        body: "Decode the JWT in JWT Decoder to read its header and payload and check exp, nbf, and iat claims against the current time. Decoding is separate from verification, so an expired or oddly scoped claim is visible without any signature work.",
      },
      {
        title: "Convert the tabular data",
        body: "Run the spreadsheet export through CSV ↔ JSON Converter, which handles quoted fields, embedded newlines, and ragged rows for CSV, TSV, semicolon, and pipe delimiters. Convert in whichever direction the consuming system needs.",
      },
      {
        title: "Prepare the markup",
        body: "Render documentation with Markdown to HTML and its live preview, then open the result in HTML Viewer & Beautifier to indent, minify, or inspect the source in a sandboxed preview. Both run on-device, so unpublished copy and internal markup stay local.",
      },
      {
        title: "Verify content and patterns",
        body: "Compute MD5, SHA-1, SHA-256, SHA-384, SHA-512, or HMAC signatures in Hash Generator for text or files to confirm integrity, and develop the extraction or validation pattern live in Regex Tester with highlighted matches, capture groups, and a replacement preview.",
      },
    ],
    faqs: [
      {
        question: "Does any developer or data tool upload my files or tokens?",
        answer:
          "No. All seven workspaces in this collection — JSON Formatter, JWT Decoder, CSV ↔ JSON Converter, Hash Generator, Markdown to HTML, HTML Viewer & Beautifier, and Regex Tester — execute on-device, and none of them retains what you paste. Tokens, keys, and file contents never leave the browser.",
      },
      {
        question: "Does the JWT Decoder verify token signatures?",
        answer:
          "No. The workspace decodes the header and payload and inspects time claims such as exp, nbf, and iat, and it states plainly that signature verification is out of scope. Verification requires the issuer's secret or public key and a signature check, which is a different job from reading what a token contains.",
      },
      {
        question: "Which hash algorithms does the Hash Generator support?",
        answer:
          "It computes MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests for text or files, plus HMAC-SHA signatures when you supply a secret key. Everything is computed locally with the browser's crypto APIs, so hashing a confidential file or a signing key exposes nothing.",
      },
    ],
  },
  "files-documents": {
    primaryIntent:
      "Convert, extract, preview, and rebuild everyday document files without uploading them to a server.",
    introduction:
      "Document work often starts with a file locked inside a format: a workbook whose rows must reach a script, a PDF whose paragraphs need to move into notes, a saved HTML report holding a table, or a stack of PDFs that should become one packet. Four on-device workspaces cover those tasks without an upload step. Spreadsheet Converter reads XLSX, XLS, XLSM, and ODS workbooks, lets you pick one sheet, and exports CSV or JSON within a 10 MB file cap and a 200,000-row ceiling. HTML Table Extractor parses pasted or opened markup with DOMParser only, never rendering it, and exports a chosen top-level table as CSV, Markdown, or JSON while enforcing a 2 MB input cap and limits of 2,000 rows and 100 columns per table. PDF to Markdown reads the embedded text layer and returns plain Markdown paragraphs; it performs no OCR, refuses encrypted files, and reports an explicit no-text-layer result for image-only documents. PDF Page Toolkit merges up to 20 PDFs of 25 MB each within a 500-page total, lets you reorder, rotate, and delete pages, and renders local pdfjs previews before a pdf-lib rebuild. It has no split feature, and pdf-lib may drop form fields, interactive links, annotations, or attachments.",
    audience:
      "Operations staff, analysts, technical writers, and engineers who receive spreadsheets, PDFs, or saved HTML pages and need to reshape or read them quickly. They want a local utility that handles confidential payroll sheets, client packets, or documentation exports without sending files to a third-party conversion service.",
    workflow: [
      {
        title: "Convert the workbook sheet you need",
        body: "Open an XLSX, XLS, XLSM, or ODS file up to 10 MB in Spreadsheet Converter, choose the sheet, decide whether row one is a header, and export CSV or JSON on-device. Serialization stops at 200,000 rows and shows a notice when output is truncated.",
      },
      {
        title: "Pull a table out of saved HTML",
        body: "Paste markup or open a local HTML file up to 2 MB in HTML Table Extractor. The workspace parses it with DOMParser only, lists top-level tables, and exports one as CSV, Markdown, or JSON with a 2,000-row and 100-column ceiling plus explicit truncation warnings.",
      },
      {
        title: "Lift PDF paragraphs into Markdown",
        body: "Load a text-based PDF up to 25 MB and 500 pages into PDF to Markdown. The tool extracts the embedded text layer into plain Markdown paragraphs, refuses encrypted documents, and reports an image-only file as having no text layer because no OCR runs.",
      },
      {
        title: "Check orientation and rebuild the PDF",
        body: "Use PDF Page Toolkit to open up to 20 PDFs of 25 MB each within 500 total pages, reorder, rotate, or delete whole pages, and inspect local pdfjs previews. The pdf-lib export downloads one rebuilt file; there is no split feature, and forms, links, annotations, or attachments may be dropped.",
      },
    ],
    faqs: [
      {
        question: "Do these file tools upload documents to a server?",
        answer:
          "No. Spreadsheet Converter, HTML Table Extractor, PDF to Markdown, and PDF Page Toolkit all execute inside the browser tab. Workbook bytes, HTML markup, PDF content, and exported files stay on the device and are not retained by ToolHub.",
      },
      {
        question: "Can the PDF tools recover text from a scanned document?",
        answer:
          "PDF to Markdown reads only an existing text layer and never runs OCR, so image-only files return an explicit no-text-layer state; PDF Page Toolkit previews and rearranges pages but does not perform text recognition either.",
      },
      {
        question: "What happens when a file exceeds a workspace limit?",
        answer:
          "Each workspace enforces its caps up front or reports truncation: Spreadsheet Converter stops at 10 MB and 200,000 rows, HTML Table Extractor at 2 MB, 2,000 rows, and 100 columns, PDF to Markdown at 25 MB and 500 pages, and PDF Page Toolkit at 20 files, 25 MB each, and 500 total pages; splitting PDFs is not offered.",
      },
    ],
  },
  "media-links": {
    primaryIntent:
      "inspect, save, extract, and generate embed code for social platform links locally, without downloading media or contacting platforms from the workspace.",
    introduction:
      "Four on-device workspaces cover link inspection, local saving, link extraction, and embed-code generation, not media downloading. Social Post Link Inspector parses a pasted X/Twitter, YouTube, Instagram, Facebook, or TikTok address into platform, kind, identifier, handle, canonical URL, resolution flag, and warnings from the URL text alone, capped at 2,048 characters and never following short links. Watch-Later Link Vault stores normalized links with titles, notes, tags, and watched flags in this browser's localStorage under toolhub.link-vault.v1, with duplicate refusal, search, platform and status filters, JSON or CSV export, and JSON-only import under caps of 500 items, 200-character titles, 1,000-character notes, 10 tags of 32 characters, and 2,048-character URLs. Social Link Extractor scans pasted text or inert HTML parsed with DOMParser for anchor hrefs and visible text, deduplicates by canonical URL with occurrence counts, optionally includes ordinary links, and exports CSV or JSON within 2 MB and 1,000 unique links. Social Embed Builder assembles official embed snippets as plain text for supported posts and videos, with YouTube, X, Instagram, Facebook video, and TikTok formats, bounded dimensions, escaped captions, and notes that the embed loads from the platform only after being pasted into another site. None of the four is a media downloader, scraper, redirect resolver, or previewer.",
    audience:
      "Social media editors, researchers, community managers, newsletter writers, web publishers, and support staff who collect links from X, YouTube, Instagram, Facebook, and TikTok and need to inspect structure, keep local notes, extract rows, or prepare embed snippets. They want a browser workspace that states its limits, asks for no platform credentials, and does not download media or silently contact third-party servers.",
    workflow: [
      {
        title: "Classify a link before saving it",
        body: "Paste a copied social address into Social Post Link Inspector to read platform, kind, identifier, handle, canonical URL, resolved flag, and warnings. Short links such as fb.watch or vm.tiktok.com remain unresolved because the inspector never follows redirects.",
      },
      {
        title: "Keep a watch-later backlog in this browser",
        body: "Save the canonical address in Watch-Later Link Vault with a title, note, and tags, then mark entries watched and filter by search, platform, or status. The shelf allows up to 500 links in localStorage with duplicate refusal and JSON or CSV export; JSON import reports added and skipped counts.",
      },
      {
        title: "Pull links out of notes or saved markup",
        body: "Paste text or HTML into Social Link Extractor to scan anchors and visible text without rendering markup. Enable Include all links for ordinary URLs, review occurrence counts and unresolved short links, then copy or export CSV or JSON within the 2 MB and 1,000-link limits.",
      },
      {
        title: "Generate a platform embed snippet as text",
        body: "Use Social Embed Builder on a supported post or video URL to produce a YouTube iframe, X, Instagram, or TikTok blockquote, or Facebook video iframe. Adjust the caption and width, choose the YouTube nocookie domain, and copy the plain-text HTML; non-video Facebook paths and short links return errors instead of guesses.",
      },
      {
        title: "Disclose what loads after publishing",
        body: "Remember that the workspaces themselves do not fetch, preview, or render media, but an embed snippet pasted into another site loads scripts, frames, and media from the platform under its own policies. Review and disclose embeds before publishing.",
      },
    ],
    faqs: [
      {
        question: "Do any Media & Links tools download videos, images, or audio?",
        answer:
          "No. None of the four workspaces is a media downloader, scraper, redirect resolver, or previewer. They inspect URL strings, store your annotations in browser localStorage, scan pasted text or inert HTML with DOMParser, and assemble embed markup as plain text; any media transfer happens only if you later visit or embed the platform yourself.",
      },
      {
        question: "Which workspaces in this collection keep data in the browser?",
        answer:
          "Only Watch-Later Link Vault persists entries, writing them to this browser's localStorage under toolhub.link-vault.v1 with no account or cross-device sync; clearing site data removes them. The inspector, extractor, and embed builder hold input in page memory and discard it when the tab reloads or closes.",
      },
      {
        question: "When does a social platform actually receive a request?",
        answer:
          "Only after you paste generated embed code into an external site and load that page, where the platform serves its frame, scripts, or media under its own terms. The four ToolHub workspaces themselves make no network requests, send no platform credentials, and have no server handlers.",
      },
    ],
  },
} as const satisfies Record<ToolCollection, CollectionGuide>;