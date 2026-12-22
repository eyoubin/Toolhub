import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "../guide-types";

export const developerDataGuides = {
  "html-viewer": {
    primaryIntent:
      "inspect and tidy raw HTML - especially email creative - in a sandboxed preview that never executes scripts or phones home",
    introduction:
      "Paste or drop an HTML document and the viewer renders it inside a sandboxed frame while keeping the source one click away. Beautify re-indents tangled markup, minify strips comments and inter-tag whitespace, and find-and-replace works on either view. Everything - parsing, preview, formatting - happens in your browser; the HTML is never uploaded to ToolHub or anyone else. Email builders use it to sanity-check campaign markup before it reaches a sending platform.",
    benefits: [
      {
        title: "Sandboxed preview",
        body: "The preview runs in an iframe whose sandbox blocks scripts, forms, frames, and network connections, and a restrictive Content-Security-Policy denies remote assets. You can inspect untrusted markup without it executing anything.",
      },
      {
        title: "Beautify and minify in one place",
        body: "Beautify re-indents with consistent two-space nesting while preserving the verbatim contents of pre, style, and script elements. Minify drops comments and collapses inter-tag whitespace for a compact, shippable line.",
      },
      {
        title: "Email-oriented extras",
        body: "Apply campaign tracking parameters to every link, detect unsubscribe anchors across several languages, and insert a missing unsubscribe line when your sending setup requires one.",
      },
      {
        title: "Comfortable source work",
        body: "Zoom, S/M/L/Max height presets, fullscreen mode, live editing, and case-sensitive find-and-replace make long documents navigable without leaving the page.",
      },
    ],
    steps: [
      "Paste markup or drop an .html file into the input pane; press Load sample to fill in a demo document if you want to explore first.",
      "Read the preview pane, which renders inside the sandboxed iframe, then switch to the Source pane to see the exact markup behind it.",
      "Run Beautify to re-indent the document, or Minify to strip comments and inter-tag whitespace; either result can replace your input.",
      "Use find-and-replace, with the case-sensitive toggle when identifiers differ only by case, to fix repeated link or tracking snippets.",
      "Adjust zoom and the S/M/L/Max height preset, or enter fullscreen, to judge the layout at a comfortable size.",
      "Copy the result or download it as an .html file.",
    ],
    example: {
      input: "<ul><li>one</li><li>two</li></ul>",
      output: "<ul>\n  <li>one</li>\n  <li>two</li>\n</ul>",
      explanation:
        "Beautify puts each block element on its own line and indents children two spaces per level, keeping inline content on one line.",
    },
    useCases: [
      {
        title: "Email QA before a send",
        body: "Open vendor-exported campaign HTML, confirm the unsubscribe anchor is present, and apply tracking URLs before import into a sending platform.",
        audience: "email template builders",
      },
      {
        title: "Formatting dumped markup",
        body: "Beautify a minified page source so tags line up and a diff against a new version becomes readable.",
        audience: "frontend developers",
      },
      {
        title: "Safe inspection of unknown HTML",
        body: "Preview markup from a ticket or a third-party export knowing scripts, forms, and network calls are blocked inside the sandbox.",
        audience: "support and ops staff",
      },
    ],
    limitations: [
      "The sandboxed preview is not a browser-accurate render: scripts, forms, frames, and all network requests are blocked, and the restrictive CSP denies remote assets such as hosted images or web fonts.",
      "Because remote assets never load, email creative that depends on hosted images shows broken or empty regions in the preview.",
      "The beautifier is a lightweight dependency-free formatter; it handles common markup but does not enforce or repair standards compliance, and severely malformed input is re-emitted as-is where possible.",
      "The preview cannot emulate email-client quirks such as Outlook's Word rendering engine, so a clean preview does not guarantee how clients will display the creative.",
    ],
    faqs: [
      {
        question: "Will JavaScript in my pasted HTML run in the preview?",
        answer:
          "No. The preview iframe is sandboxed without script, form, or frame permissions, so pasted markup stays inert. That is deliberate so untrusted documents can be inspected safely.",
      },
      {
        question: "Why do remote images not appear in the preview?",
        answer:
          "A restrictive Content-Security-Policy blocks every network request from the preview, including hosted images and fonts. Inline data URIs render; external URLs do not.",
      },
      {
        question: "What is the difference between Beautify and Minify here?",
        answer:
          "Beautify re-indents the document two spaces per nesting level and leaves pre, style, and script contents untouched. Minify removes comments and inter-tag whitespace, producing compact output.",
      },
      {
        question: "Can I fix tracking links across a whole email in one pass?",
        answer:
          "Yes. Open the campaign panel, enter your base and wrapper URLs, and apply them to every anchor; unsubscribe anchors are detected and can be rewritten or inserted using your language and phrase settings.",
      },
      {
        question: "Does the viewer validate my HTML against a spec?",
        answer:
          "It runs a lightweight sanity check that warns when the input does not look like HTML, but it is not a validator. For standards conformance, pass the output through a dedicated validator.",
      },
    ],
  },

  "csv-json": {
    primaryIntent:
      "move tabular data between CSV-style delimited text and JSON without mangling quoted fields, embedded newlines, or uneven rows",
    introduction:
      "This converter turns CSV, TSV, semicolon, or pipe-delimited text into JSON and re-serializes JSON arrays back into delimited text, both directions from one screen. Quoted fields containing delimiters or line breaks parse correctly, ragged rows are padded and counted, and duplicate header names are disambiguated. Parsing and serialization run entirely in your browser, so spreadsheet exports, API payloads, and customer lists never leave your machine.",
    benefits: [
      {
        title: "Delimiter handling that matches reality",
        body: "Auto-detect picks between comma, semicolon, tab, and pipe, and you can pin one explicitly. Quoted fields containing delimiters, escaped quotes, or embedded newlines are parsed with RFC 4180-style rules.",
      },
      {
        title: "Ragged-row tolerance",
        body: "Rows shorter or longer than the header do not abort the conversion; they are padded with empty strings to the widest row and the exact count is reported so dirty exports surface immediately.",
      },
      {
        title: "Duplicate-header safety",
        body: "When two columns share a name, the second becomes name_2 instead of silently overwriting data in the JSON output.",
      },
      {
        title: "Round-tripping in one screen",
        body: "A swap button pipes the current output back into the input with the direction flipped, so a CSV-to-JSON-to-CSV round trip takes two clicks.",
      },
    ],
    steps: [
      "Choose the Direction: CSV to JSON or JSON to CSV.",
      "Paste delimited text, or a JSON array, into the input pane and press Load sample first if you want to see the expected shape.",
      "Leave Delimiter on Auto-detect or pin Comma, Semicolon, Tab, or Pipe.",
      "Toggle First row is header off when your data has no header row, then pick the Shape (array of objects or array of arrays) and Pretty print for the JSON side.",
      "Check the stat tiles - Rows, Columns, Ragged rows, Duplicate headers - to confirm the parse behaved as expected.",
      "Copy the result, download it as .json or .csv, or press the swap button to immediately convert it back.",
    ],
    example: {
      input: "id,name\n1,Alice",
      output: "[\n  {\n    \"id\": \"1\",\n    \"name\": \"Alice\"\n  }\n]",
      explanation:
        "Converted with the default settings (first row as header, array-of-objects shape, pretty print). Every value is serialized as a string, so the id stays \"1\".",
    },
    useCases: [
      {
        title: "Spreadsheet exports to APIs",
        body: "Turn a CRM or billing CSV export into the JSON array an endpoint expects, then convert responses back to delimited text for finance.",
        audience: "backend and data engineers",
      },
      {
        title: "Pre-ingestion data checks",
        body: "Count ragged rows and duplicate headers before a load job so malformed exports are caught before they reach the warehouse.",
        audience: "analysts",
      },
      {
        title: "Legacy delimited dumps",
        body: "Normalize old pipe- or tab-delimited files into JSON tooling without opening a spreadsheet application.",
        audience: "developers maintaining integrations",
      },
    ],
    limitations: [
      "CSV has no formal standard, so exotic dialects (backslash escapes, unusual charsets, non-RFC quoting) may parse differently than they did in the tool that produced them.",
      "JSON object values are emitted as strings; numeric or boolean typing is left to your downstream code.",
      "JSON to CSV accepts an array of objects or an array of arrays; a bare object or a mixed array is rejected with an error.",
      "Duplicate header names are renamed (name, name_2) rather than merged, preserving column count but changing names in the JSON keys.",
    ],
    faqs: [
      {
        question: "Does it handle fields that contain commas or line breaks?",
        answer:
          "Yes. Fields wrapped in double quotes may contain the delimiter, doubled quotes, and embedded newlines, which is what spreadsheet exports typically produce.",
      },
      {
        question: "Why did the id column come out as \"1\" instead of the number 1?",
        answer:
          "Delimited data carries no type information, so the converter serializes every cell as a string. Apply typing in the consuming code or a schema step.",
      },
      {
        question: "Can I convert tab-separated or pipe-separated files?",
        answer:
          "Yes. Auto-detect usually picks the right delimiter, and the Delimiter dropdown pins comma, semicolon, tab, or pipe whenever you want certainty.",
      },
      {
        question: "What happens when a row has fewer cells than the header?",
        answer:
          "The short row is padded with empty strings to the header width, the conversion still succeeds, and the Ragged rows counter reports how many rows were affected.",
      },
      {
        question: "Which line endings does the CSV output use?",
        answer:
          "Records are joined with CRLF, matching RFC 4180 and what Excel expects when the file is opened directly.",
      },
    ],
  },

  "markdown-to-html": {
    primaryIntent:
      "convert Markdown notes and READMEs into clean, escaped HTML while watching the rendered result update live beside the source",
    introduction:
      "Type or paste Markdown and watch headings, lists, tables, links, images, code blocks, and blockquotes become HTML in a live preview; a second tab shows the raw markup. The converter escapes all source text, so angle brackets and ampersands in your input end up correctly encoded instead of leaking into the document. Conversion runs in your browser only - nothing you type is uploaded - which makes it safe for unpublished drafts and internal documentation.",
    benefits: [
      {
        title: "Live two-view output",
        body: "The Preview tab renders the result while the HTML tab exposes the exact markup, so you can verify both appearance and structure without leaving the page.",
      },
      {
        title: "Safe, escaped output",
        body: "Raw HTML in the input is escaped, and javascript, vbscript, and data link schemes are neutralized to #, so the generated markup cannot inject scripts into your site.",
      },
      {
        title: "Tables with real alignment",
        body: "GFM pipe tables convert to proper thead and tbody markup, and colons in the separator row become left, right, or center text alignment on the matching cells.",
      },
      {
        title: "Fenced code with language hints",
        body: "Triple-backtick blocks become pre/code elements and the info string turns into a language-* class that syntax-highlighting libraries can pick up.",
      },
    ],
    steps: [
      "Paste Markdown into the input pane, or press Load sample for a document that exercises most supported constructs.",
      "Watch the Preview tab render as you type, then switch to the HTML tab to read the generated markup.",
      "Write ATX headings (# through ######), **bold**, *italic*, ~~strikethrough~~, `inline code`, links, images, and > blockquotes - each converts as you type.",
      "Build pipe tables with a colon-bearing separator row when a column needs alignment.",
      "Use Copy for the bare HTML fragment, or Download to get a standalone document wrapped in a doctype shell.",
      "Press the eraser button to clear the input when starting a new document.",
    ],
    example: {
      input: "# Hello\n\nSee [ToolHub](https://example.com/docs).",
      output: "<h1>Hello</h1>\n<p>See <a href=\"https://example.com/docs\">ToolHub</a></p>",
      explanation:
        "An ATX heading becomes an h1 and the paragraph's link becomes an anchor; all output text is HTML-escaped.",
    },
    useCases: [
      {
        title: "README and docs publishing",
        body: "Generate the HTML fragment a docs site or CMS expects from the same Markdown you keep in the repository.",
        audience: "open-source maintainers",
      },
      {
        title: "CMS and newsletter hand-off",
        body: "Convert drafts to escaped HTML that can be pasted into a CMS block without letting stray tags break the layout.",
        audience: "content editors",
      },
      {
        title: "Escaping untrusted text",
        body: "Turn user-authored Markdown into markup where angle brackets and quotes are encoded and script-capable URL schemes are defused.",
        audience: "web developers",
      },
    ],
    limitations: [
      "This is a hand-written Markdown subset, not full CommonMark: lists nest one level deep, and footnotes, task lists, and reference-style links are not supported.",
      "Raw HTML tags in the input are displayed as escaped text rather than rendered, by design.",
      "Link and image targets using javascript, vbscript, or data schemes are replaced with # rather than preserved.",
      "The Download button wraps the fragment in a minimal unstyled document; you supply your own CSS.",
    ],
    faqs: [
      {
        question: "Is the generated HTML safe to embed in my site?",
        answer:
          "The converter escapes ampersands, angle brackets, and quote characters in source text, and rewrites script-capable URL schemes to #. Markup from the Markdown cannot execute in the output.",
      },
      {
        question: "Why does my pasted <div> show up as visible text?",
        answer:
          "Inline and block HTML is escaped instead of passed through, so tags render literally. The converter's goal is predictable, injection-free output from plain Markdown.",
      },
      {
        question: "How do I align columns in a converted table?",
        answer:
          "Put colons in the separator row: |:--- for left, |---: for right, and |:---: for center. The alignment becomes an inline text-align style on the matching th and td cells.",
      },
      {
        question: "Does the downloaded file include styling?",
        answer:
          "No. Download produces a minimal standalone document - doctype, charset, viewport, title - containing the generated markup, so you can open it directly or attach your own stylesheet.",
      },
      {
        question: "Which Markdown features are supported?",
        answer:
          "ATX headings, paragraphs, bold, italic, strikethrough, inline code, fenced code blocks with language classes, links, images, blockquotes, one list level, horizontal rules, and GFM pipe tables.",
      },
    ],
  },

  "hash-generator": {
    primaryIntent:
      "compute every common digest - MD5 through SHA-512 plus HMAC-SHA - for text or a file while the secret key stays on the device",
    introduction:
      "Select text or a file and this tool calculates MD5, SHA-1, SHA-256, SHA-384, and SHA-512 at once, updating live as you type. Flip the HMAC switch to turn the SHA algorithms into keyed signatures using a shared secret you paste into the key field. Hashing runs locally with the Web Crypto API: file contents and secret keys are read into browser memory and never uploaded, which matters when the input is an unpublished build or a signing key.",
    benefits: [
      {
        title: "Every digest in one pass",
        body: "One input produces the full MD5 and SHA family side by side, so checking a vendor's SHA-256 checksum while also reproducing a legacy MD5 takes a single paste.",
      },
      {
        title: "File integrity checks",
        body: "Switch to the File source to hash downloads, build artifacts, or attachments directly; the bytes are read into the browser and never transmitted.",
      },
      {
        title: "HMAC without exposing keys",
        body: "Enable HMAC with key and enter a shared secret to compute HMAC-SHA signatures; the key exists only in this tab's memory and has no upload path.",
      },
      {
        title: "Copy-friendly formatting",
        body: "An Uppercase switch matches whatever casing your checksum file uses, and a one-click copy gathers every result as algorithm: value lines.",
      },
    ],
    steps: [
      "Choose the Text or File source button at the top of the tool.",
      "Type or paste the text, or pick a file, and the digests compute immediately for MD5, SHA-1, SHA-256, SHA-384, and SHA-512.",
      "Flip the HMAC with key switch and enter the shared secret if you need keyed signatures; MD5 is skipped in HMAC mode, leaving the four SHA variants.",
      "Toggle Uppercase when the reference digest you are comparing against is capitalized.",
      "Copy a single digest, or use the copy-all control to take every result as algorithm: value lines.",
    ],
    example: {
      input: "hello",
      output:
        "MD5: 5d41402abc4b2a76b9719d911017c592\nSHA-256: 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
      explanation:
        "Digests of the UTF-8 bytes of \"hello\", verified against the standard published vectors for both algorithms.",
    },
    useCases: [
      {
        title: "Verifying downloads",
        body: "Hash an installer or archive with SHA-256 and compare it to the checksum the vendor published before running anything.",
        audience: "developers and IT staff",
      },
      {
        title: "Debugging request signing",
        body: "Reproduce an HMAC-SHA-256 signature locally to troubleshoot a webhook or signed-URL implementation without pasting the secret into a cloud tool.",
        audience: "backend developers",
      },
      {
        title: "Legacy data pipelines",
        body: "Recompute MD5 for systems that still key on legacy digests while producing SHA-256 alongside for anything new.",
        audience: "data engineers",
      },
    ],
    limitations: [
      "MD5 and SHA-1 are collision-broken; use them only for non-security checksums, never for signatures or password storage.",
      "HMAC mode covers the SHA family only - the Web Crypto API offers no MD5 HMAC, so the MD5 row disappears when the switch is on.",
      "Text is encoded as UTF-8 before hashing, so a byte-for-byte match with another tool requires that tool to use the same encoding.",
      "Files are hashed in browser memory, so very large files are bounded by the device's available RAM.",
    ],
    faqs: [
      {
        question: "Which algorithm should I use to verify a file download?",
        answer:
          "SHA-256 is the sensible default: publishers list it widely, it is fast enough for large files, and it has no known collisions. Fall back to MD5 only when a legacy provider offers nothing better.",
      },
      {
        question: "What does the HMAC option actually compute?",
        answer:
          "A keyed message authentication code: the digest is mixed with your secret so holders of that secret can verify both the content and its origin. Without the switch you get plain, keyless digests.",
      },
      {
        question: "Is my secret key sent anywhere when I compute an HMAC?",
        answer:
          "No. The key is read into the tab's memory and passed to the browser's Web Crypto API locally; the tool has no mechanism that transmits it.",
      },
      {
        question: "Why is there no HMAC-MD5 result?",
        answer:
          "HMAC mode is built on the Web Crypto API, which implements HMAC for the SHA family but not MD5, so HMAC rows list SHA-1, SHA-256, SHA-384, and SHA-512 only.",
      },
      {
        question: "My digest does not match another tool's output - why?",
        answer:
          "Check the input encoding first: this tool hashes the UTF-8 bytes of text. A tool treating text as UTF-16, or appending a trailing newline, produces a different digest for the same visible string.",
      },
    ],
  },

  "jwt-decoder": {
    primaryIntent:
      "open a JWT to read its header, claims, and expiry windows while debugging authentication, without shipping the token to a server",
    introduction:
      "Paste a JSON Web Token and the decoder splits it into header, payload, and signature, pretty-prints the two JSON parts, and reports exp, nbf, and iat in plain language relative to your device clock. It exists for debugging: reading what a token actually asserts during development or incident triage. Decoding happens entirely in your browser and the token is never transmitted - but decoding is not verification, a distinction addressed plainly in the FAQ below.",
    benefits: [
      {
        title: "Instant three-part breakdown",
        body: "Header, payload, and signature panes appear as soon as the token parses, each with its own copy button and the signature labeled not verified.",
      },
      {
        title: "Time claims in plain language",
        body: "Expiry, not-before, and issued-at values convert from epoch seconds to readable text, with status lines such as a countdown to expiry and a not-yet-valid warning.",
      },
      {
        title: "Algorithm awareness",
        body: "The header's alg value is surfaced, and tokens declaring alg none are flagged with a reminder to reject them server-side.",
      },
      {
        title: "Safe for production tokens",
        body: "Decoding is pure base64url and JSON parsing in the browser, so tokens pasted while debugging a live system never leave the device.",
      },
    ],
    steps: [
      "Paste the token - three dot-separated base64url segments - into the Encoded token field, or press Load sample to see a decoded example.",
      "Read the Claims block first: it states whether the token is expired or not yet valid, relative to your device clock.",
      "Check the Issued and Not valid before lines to place the token on a timeline during an authentication investigation.",
      "Compare the Header and Payload panes against what your service expects: algorithm, key id, issuer, subject, and scopes.",
      "Copy the pretty-printed JSON of any part with its pane's copy button when filing a bug or building a test fixture.",
    ],
    example: {
      input:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTQyIiwiZXhwIjoxODkzNDU2MDAwfQ.sig",
      output:
        "header: {\"alg\": \"HS256\", \"typ\": \"JWT\"}\npayload: {\"sub\": \"user-42\", \"exp\": 1893456000}",
      explanation:
        "The base64url segments decode to the header and payload JSON; exp 1893456000 is 2030-01-01T00:00:00Z. The signature segment is displayed but never verified.",
    },
    useCases: [
      {
        title: "Debugging 401 responses",
        body: "Decode the bearer token a client actually sent to see its scopes, subject, and expiry before blaming the middleware.",
        audience: "backend and API developers",
      },
      {
        title: "Auth incident triage",
        body: "Read a token's iat and exp during an investigation to establish when credentials were minted and when they stopped working.",
        audience: "security and on-call engineers",
      },
      {
        title: "Building login flows",
        body: "Inspect ID tokens returned by an OAuth provider to confirm which claims your app will receive before wiring up the UI.",
        audience: "frontend developers",
      },
    ],
    limitations: [
      "The tool does not verify signatures: it displays the signature segment, but nothing checks it against a key, so a decoded token proves nothing on its own.",
      "Expiry and not-before checks run against your device's clock; a wrong clock skews every verdict.",
      "Only compact-serialization JWS tokens (header.payload.signature) are supported; encrypted JWE tokens, which have five segments, cannot be read here.",
      "Issuer and audience claims are displayed but never validated against an expected value.",
    ],
    faqs: [
      {
        question: "Does this tool verify the token's signature?",
        answer:
          "No. It decodes and displays the header, payload, and signature, but verification requires the issuer's key and belongs in your server or SDK. Treat what you read here as unauthenticated until your backend validates it.",
      },
      {
        question: "Why can anyone read a JWT's payload without the key?",
        answer:
          "The middle segment is plain base64url, not encryption. Anyone holding the token can decode it, which is exactly why this tool works locally - and why secrets must never be placed in a JWT payload.",
      },
      {
        question: "What does the expiry status actually compare?",
        answer:
          "The exp claim's epoch seconds against your device's current time. If the token looks expired here but your server accepts it, compare the two clocks before debugging anything else.",
      },
      {
        question: "Can it decode an encrypted token (JWE)?",
        answer:
          "No. JWE tokens have five dot-separated parts and require a decryption key; this decoder reads three-part JWS tokens only.",
      },
      {
        question: "The header says the algorithm is none - what should I do?",
        answer:
          "Treat that token as unsigned. The tool flags it because unsigned tokens must be rejected by your server unless that algorithm was explicitly configured, and unverified none-tokens slipping into logs is a classic vulnerability.",
      },
    ],
  },

  "json-formatter": {
    primaryIntent:
      "reformat, minify, sort, and path-query JSON while pinpointing syntax errors by exact line and column",
    introduction:
      "Drop in messy or minified JSON and get it beautified at your chosen indent, or collapse it to a single line for embedding. A Sort keys switch alphabetizes object keys at every depth, and a query box extracts just the slice you need with a path such as $.store.books[*].title. When input is broken, the validator reports the offending line and column instead of a generic failure. Parsing, formatting, and querying all run in your browser with nothing uploaded.",
    benefits: [
      {
        title: "Errors you can act on",
        body: "Invalid input produces a message with the exact line and column of the syntax problem, which turns debugging a large response into a five-second fix.",
      },
      {
        title: "Indentation your way",
        body: "Choose two spaces, four spaces, or tabs, matching your project's editor settings before committing the output.",
      },
      {
        title: "Deep key sorting",
        body: "The Sort keys switch alphabetizes object keys recursively, producing stable, diff-friendly files for fixtures and snapshots.",
      },
      {
        title: "Targeted extraction",
        body: "The query field pulls a sub-value out of a large document, so you can grab every title under $.store.books[*] without writing a script.",
      },
    ],
    steps: [
      "Paste JSON into the Input pane; valid documents format immediately in the Formatted output pane.",
      "Pick the Indent value - 2, 4, or Tab - to control the output's nesting width.",
      "Toggle Sort keys when you want object keys alphabetized at every level of the document.",
      "If parsing failed, read the error message: it names the line and column so you can jump straight to the problem.",
      "Enter a path such as $.store.books[*].title in the query field to extract matching values.",
      "Use Format or Minify to replace the input with the beautified or single-line version, then copy or download the result.",
    ],
    example: {
      input: "{\"name\": \"Dune\", \"price\": 9.5}",
      output: "{\"name\":\"Dune\",\"price\":9.5}",
      explanation:
        "Minify removes the whitespace after each separator; formatting with indent 2 instead spreads the object across lines with two-space nesting.",
    },
    useCases: [
      {
        title: "Debugging API responses",
        body: "Paste a minified service response, locate a syntax error by line and column if it is malformed, and extract one field with a path query.",
        audience: "backend and frontend developers",
      },
      {
        title: "Normalizing test fixtures",
        body: "Sort keys and apply a fixed indent so two logically equal JSON files diff as identical.",
        audience: "QA engineers",
      },
      {
        title: "Shrinking payloads",
        body: "Minify a settings document before inlining it into an environment variable or a single-line script string.",
        audience: "developers embedding config",
      },
    ],
    limitations: [
      "The parser accepts one JSON value at a time; concatenated documents or newline-delimited JSON must be split before formatting.",
      "Duplicate object keys cannot be recovered after parsing - the last occurrence wins, as in standard JSON parsing.",
      "Key sorting is alphabetical by character code and applies to objects only; array element order is never rearranged.",
      "The query field covers a practical path subset (root, property, and wildcard steps such as $.store.books[*].title), not the full JSONPath specification.",
    ],
    faqs: [
      {
        question: "How specific is the error message for invalid JSON?",
        answer:
          "It names the line and column where parsing stopped, so a stray comma or missing brace in a large document is located directly rather than by bisecting the input.",
      },
      {
        question: "Does sorting keys rearrange my arrays?",
        answer:
          "No. Only object keys are alphabetized, recursively at every nesting depth; array elements keep their order because reordering them would change meaning.",
      },
      {
        question: "Can I format JSON that contains comments or trailing commas?",
        answer:
          "No. The tool parses strict JSON, the same grammar as JSON.parse, so slash comments and trailing commas are reported as syntax errors with their position.",
      },
      {
        question: "What path syntax does the query field use?",
        answer:
          "Root-dollar paths with property access and wildcards, for example $.store.books[*].title, which returns every title in the books array. It handles common lookups rather than the entire JSONPath spec.",
      },
      {
        question: "How do I get the output back onto one line?",
        answer:
          "Press Minify, which re-serializes the parsed document without whitespace; the Format button does the opposite using the selected indent size.",
      },
    ],
  },

  "regex-tester": {
    primaryIntent:
      "prototype JavaScript regular expressions against live sample text with match highlighting, group tables, and a replacement preview",
    introduction:
      "Enter a pattern, toggle flags, and paste test text - matches highlight immediately, and a table lists every match with its index and capture groups. A replacement preview applies the pattern the way String.replace would, so you can see the rewritten output before committing it to code. Patterns compile with the browser's ECMAScript engine, so what works here is what will run in your JavaScript; compilation and matching happen in your browser and neither patterns nor test text are uploaded.",
    benefits: [
      {
        title: "ECMAScript-faithful results",
        body: "The pattern compiles with the same RegExp engine your JavaScript uses, so lookahead, named groups, and flag behavior here match production exactly.",
      },
      {
        title: "Group-level visibility",
        body: "Every match is listed with its index and capture groups in a table, which makes complex patterns with nested groups easy to audit.",
      },
      {
        title: "Replacement rehearsal",
        body: "The replace preview performs the substitution with $1-style references and gives you a copy button for the final string.",
      },
      {
        title: "Starting points included",
        body: "Presets for email, ISO date, IPv4, and hex colour load a working pattern plus sample text, so you iterate from a base instead of a blank field.",
      },
    ],
    steps: [
      "Click a preset (Email, ISO date, IPv4, Hex colour) to load a starter pattern and text, or type your own into the Pattern field between the slashes.",
      "Toggle flags in the row beneath the pattern - global, case-insensitive, and the rest - and watch the match count update.",
      "Paste your real-world sample into the Test text box; oversized inputs are capped, so trim giant logs to the relevant section.",
      "Read the matches table: each row shows the match index, the matched text, and its capture groups.",
      "Enter a replacement template using $1 and $2 references to preview the rewritten output, then press Copy result.",
      "Use Copy matches to take every matched string at once for a report or test data.",
    ],
    example: {
      input:
        "pattern (\d{4})-(\d{2})-(\d{2}) with the g flag, against the text: 2026-11-17 and 2026-12-01",
      output:
        "2 matches; the first is 2026-11-17 with capture groups 2026, 11, and 17",
      explanation:
        "The pattern captures year, month, and day separately; with the global flag on, the second date is reported as an additional match.",
    },
    useCases: [
      {
        title: "Validating input rules",
        body: "Prove a pattern accepts and rejects the right strings before wiring it into a form validator.",
        audience: "frontend developers",
      },
      {
        title: "Building log scrapers",
        body: "Iterate on a pattern against a real log excerpt, using capture groups to pull timestamps and severity levels.",
        audience: "SRE and ops engineers",
      },
      {
        title: "Mass text rewriting",
        body: "Preview a String.replace-style substitution across sample paragraphs before running it in an editor script.",
        audience: "technical writers",
      },
    ],
    limitations: [
      "Only the ECMAScript dialect is supported: PCRE constructs such as \K, possessive quantifiers, and subroutine calls fail or behave differently, and RE2's deterministic syntax is not available.",
      "Test text is capped at a fixed length and the match list truncates for display, so a pattern's full behavior on huge inputs should be confirmed in code.",
      "The replacement preview mirrors String.replace semantics for the given flags; it is not a general sed or perl s/// emulator.",
      "Results depend on the browser's engine version, so very new syntax may fail in older browsers even though it compiles here.",
    ],
    faqs: [
      {
        question: "Is this PCRE syntax or JavaScript syntax?",
        answer:
          "JavaScript (ECMAScript) specifically, because the pattern runs in your browser's RegExp engine. Constructs like \K or possessive quantifiers that PCRE accepts will error here, and some Unicode behaviors differ in the other direction.",
      },
      {
        question: "Why do some of my capture groups show as empty?",
        answer:
          "A group that did not participate in a given match - for example the second alternative in (a)|(b) - is undefined for that row. Check the specific row in the matches table; other rows may populate it.",
      },
      {
        question: "How does the replacement preview treat $1 references?",
        answer:
          "Like String.replace: $1 through $9 refer to numbered groups and named groups are referenced by name. Groups that did not match substitute as empty strings, exactly as they would in your code.",
      },
      {
        question: "Does the tester support lookbehind?",
        answer:
          "Yes, as far as your browser does: current engines implement lookbehind, so a pattern like (?<=@)\w+ compiles here on an up-to-date browser. Older engines reject it, and the pattern error will say so.",
      },
      {
        question: "Why is only part of my long log being matched?",
        answer:
          "The test area limits input length and the match list truncates for display. Paste the relevant section, confirm the pattern here, then run the full data through your application.",
      },
    ],
  },

  "spreadsheet-converter": {
    primaryIntent:
      "open a workbook file and export one of its sheets to delimited or JSON text while the spreadsheet stays on the local device",
    introduction:
      "Choose an XLSX, XLS, XLSM, or ODS workbook and the converter lists every sheet inside it, then turns the sheet you pick into comma-delimited CSV or a JSON array. A header-row toggle decides whether the first row becomes column names, and duplicate header names are disambiguated instead of overwritten. The workbook is parsed by SheetJS directly in your browser, so payroll exports, supplier price lists, and any other spreadsheet containing real business data never leave your machine.",
    benefits: [
      {
        title: "Real spreadsheet formats, not just text",
        body: "Binary XLS and XLSM workbooks, Office Open XML XLSX, and OpenDocument ODS all parse through SheetJS, so a file straight out of Excel, LibreOffice, or Google Sheets exports cleanly.",
      },
      {
        title: "Sheet-level control",
        body: "Multi-sheet workbooks list every tab by name, and you convert exactly one sheet at a time, which keeps output predictable when a workbook mixes data tabs with pivot or notes tabs.",
      },
      {
        title: "Header handling with disambiguation",
        body: "The First row is header switch treats row one as column names for JSON keys and the CSV header line, and repeated names become name_2 rather than silently clobbering values.",
      },
      {
        title: "Preview before you commit",
        body: "The first data rows render as a table beside the serialized output, so you can confirm the parse, the header choice, and empty-cell behavior before copying or downloading.",
      },
    ],
    steps: [
      { title: "Pick a workbook", body: "Select an .xlsx, .xls, .xlsm, or .ods file up to 10 MB; the sheet dropdown fills with every tab found in the file." },
      { title: "Choose the sheet", body: "Pick the tab you want from the Sheet dropdown; the preview and output recompute for that sheet only." },
      { title: "Set the output format", body: "Choose CSV for a comma-delimited file with RFC 4180 quoting, or JSON for a pretty-printed array of objects keyed by the header names." },
      { title: "Decide on the header row", body: "Leave First row is header on when row one holds column names; switch it off to get column_1, column_2 style names and keep row one as data." },
      { title: "Check the preview and stats", body: "Read the preview table and the data-row, column, and duplicate-header tiles to confirm empty cells, merged ranges, and truncated counts before exporting." },
      { title: "Copy or download", body: "Copy the serialized text, or download it as sheetname.csv or sheetname.json; both files are produced entirely on your device." },
    ],
    example: {
      input: "A two-column sheet named Prices with the header row Product, Qty and the data rows Notebook/3 and Pen, blue/12",
      output: "Product,Qty\r\nNotebook,3\r\n\"Pen, blue\",12",
      explanation:
        "CSV output with First row is header on. The Qty value is serialized as the string \"3\" in JSON mode, and the cell containing a comma is quoted per RFC 4180; as JSON the same sheet is [{\"Product\":\"Notebook\",\"Qty\":\"3\"},{\"Product\":\"Pen, blue\",\"Qty\":\"12\"}].",
    },
    useCases: [
      {
        title: "Workbook to API payload",
        body: "Turn a supplier price-list tab into the JSON array an importer or script expects without opening Excel or writing a one-off macro.",
        audience: "backend and integration developers",
      },
      {
        title: "Confidential finance exports",
        body: "Convert payroll or revenue workbooks to CSV for a reporting pipeline knowing the bytes were parsed locally and never transmitted.",
        audience: "finance and operations staff",
      },
      {
        title: "Triage of messy exports",
        body: "Open an unknown workbook, inspect sheet names, row counts, and duplicate headers in the stat tiles before loading the data anywhere else.",
        audience: "data analysts",
      },
    ],
    limitations: [
      "Workbooks are limited to 10 MB because parsing happens in browser memory; larger files must be split or exported sheet-by-sheet.",
      "Only the selected sheet is converted; formulas are read as their last saved value, and cross-sheet references resolve to whatever the stored cached value contains.",
      "Merged ranges keep their value only in the top-left cell, so unmerged positions serialize as empty strings rather than repeating the merged value.",
      "Serialization is capped at 200,000 data rows per conversion, with a visible notice when output is truncated.",
      "JSON values are always strings; numbers and dates keep no numeric type, and dates serialize as ISO YYYY-MM-DD (with a THH:MM:SS suffix when the cell stores a time).",
    ],
    faqs: [
      {
        question: "Is my workbook uploaded anywhere when I convert it?",
        answer:
          "No. The file is read with the browser FileReader API and parsed by SheetJS inside this tab; there is no network request carrying workbook bytes, and nothing is stored after you close the page.",
      },
      {
        question: "How are cells containing dates exported?",
        answer:
          "Date cells serialize as ISO text: YYYY-MM-DD when the cell is date-only, and YYYY-MM-DDTHH:MM:SS when it stores a time as well. The serial-number encoding Excel uses internally is never emitted.",
      },
      {
        question: "What happens to merged cells in my sheet?",
        answer:
          "Only the top-left cell of a merged range holds the value, so the remaining positions in the range export as empty strings. Unmerge and fill the range first if you need the value repeated on every row.",
      },
      {
        question: "Why does every JSON value come out as a string?",
        answer:
          "Delimited and spreadsheet cell data has no declared type once serialized, so the converter keeps values verbatim as strings and lets your consuming code or schema apply numeric parsing explicitly.",
      },
      {
        question: "Can I convert several sheets in one pass?",
        answer:
          "One sheet converts at a time by design, which keeps multi-tab workbooks predictable. Switch tabs in the Sheet dropdown and copy or download each result; every re-selection reconverts instantly on your device.",
      },
    ],
  },

  "timestamp-converter": {
    primaryIntent:
      "convert epoch counters and date strings in both directions - seconds, milliseconds, microseconds, ISO 8601, zone-local, and relative phrasing - with honest on-device formatting",
    introduction:
      "Paste an epoch counter, an ISO 8601 string, or RFC 2822-style text and the converter identifies the dialect, then lays out every reading of that instant side by side: epoch seconds and milliseconds, ISO 8601 in UTC and in any IANA zone you pick, a locale-format line, and relative phrasing such as 3 hours ago. The reverse direction works the same way - a date string returns its epoch counter. Auto-detection is honest about ambiguity, and a manual selector pins the unit when digit counts are unclear. Everything runs on-device through the browser's Intl API; timestamps, zones, and locales are never sent anywhere. A natural companion is the JWT decoder, whose exp, iat, and nbf claims are epoch seconds you can paste straight into this tool.",
    benefits: [
      {
        title: "Every reading of one instant",
        body: "One input produces epoch seconds, epoch milliseconds, ISO 8601 UTC, ISO in the selected zone with its numeric offset, a full locale-format line, and relative phrasing, each row individually copyable.",
      },
      {
        title: "Dialect detection with an override",
        body: "Ten-digit inputs read as seconds, thirteen as milliseconds, and sixteen as microseconds, and ambiguous digit counts say so instead of guessing silently; a manual selector pins seconds, milliseconds, microseconds, ISO 8601, or RFC 2822-style text.",
      },
      {
        title: "Any IANA timezone, named honestly",
        body: "The zone list comes from the browser's own Intl database, the header shows your device's active zone, and output rows carry the numeric offset such as UTC+05:00 so nothing about the rendering is ambiguous.",
      },
      {
        title: "Pairs with the JWT decoder",
        body: "Because exp, iat, and nbf claims are plain epoch seconds, a token decoded in the JWT decoder drops straight into this tool to reveal the exact expiry moment in your timezone.",
      },
    ],
    steps: [
      { title: "Paste a timestamp", body: "Type or paste an epoch counter, an ISO 8601 string, or RFC 2822-style text such as Wed, 18 Nov 2025 10:40:00 +0000, or press Load sample to see the accepted shapes." },
      { title: "Pick the dialect", body: "Leave Input format on Auto detect, or pin Epoch seconds, Epoch milliseconds, Epoch microseconds, ISO 8601, or RFC 2822-style text whenever auto-detection needs help." },
      { title: "Choose the timezone", body: "Select any IANA zone from the dropdown, which fills from the browser's Intl database; the device's own zone is shown in the header and preselected where available." },
      { title: "Set the locale", body: "Enter a BCP 47 tag such as en-US or de-DE to control the locale-format row, which renders the instant with full date and long time styling." },
      { title: "Read the live chip", body: "The Live chip ticks every second with the device's current epoch counter and clock, so log lines can be anchored to wall-clock time at a glance." },
      { title: "Copy or reverse", body: "Copy any output row with its button, or press Use ISO UTC as input to feed the UTC reading back through the converter in the opposite direction." },
    ],
    example: {
      input: "1763462400",
      output:
        "Epoch seconds: 1763462400\nEpoch milliseconds: 1763462400000\nISO 8601 (UTC): 2025-11-18T10:40:00.000Z\nISO 8601 in Etc/GMT-5 (UTC+05:00): 2025-11-18T15:40:00.000+05:00",
      explanation:
        "Converted with Auto detect (ten digits read as epoch seconds) and timezone Etc/GMT-5, a fixed UTC+05:00 zone with no DST; the same instant renders as 2025-11-18T10:40:00.000Z in the UTC zone. Values verified against the tool's engine test suite.",
    },
    useCases: [
      {
        title: "Log triage",
        body: "Paste an epoch counter from a log line to see the exact wall-clock moment in your zone, or work backwards: turn a reported incident time into the epoch range a query needs.",
        audience: "on-call and SRE engineers",
      },
      {
        title: "JWT expiry inspection",
        body: "Decode a token in the JWT decoder, paste its exp claim here, and read the precise expiry instant and its distance from now instead of eyeballing a raw counter.",
        audience: "backend and API developers",
      },
      {
        title: "API debugging",
        body: "Check that a service's created_at or expiry fields line up with the ISO strings and epoch counters the endpoint contract promises, before blaming the client or the server.",
        audience: "integrators and QA engineers",
      },
    ],
    limitations: [
      "Timezone conversion uses the browser's Intl database, so historical offsets for past dates depend on the device's installed zone rules and can differ between browsers or OS updates.",
      "JavaScript Dates carry no leap seconds; the parser rejects a :60 second rather than folding it away, so timestamps from leap-second-aware systems need manual adjustment.",
      "Only ISO 8601 has a defined grammar here; RFC 2822-style and other free-text forms go through the browser's Date parser, whose accepted formats are engine-dependent.",
      "Auto-detection of epoch units is a digit-count heuristic; ten-, thirteen-, and sixteen-digit values are unambiguous in practice, but other lengths are flagged and the manual override is the reliable path.",
      "Relative phrasing buckets at seconds, minutes, hours, days, weeks, months, and years through Intl.RelativeTimeFormat, so intermediate spans round to the nearest bucket rather than counting exact durations.",
    ],
    faqs: [
      {
        question: "Which unit should I paste - seconds, milliseconds, or microseconds?",
        answer:
          "The tool reads ten-digit values as seconds, thirteen-digit values as milliseconds, and sixteen-digit values as microseconds, and it tells you when a digit count is ambiguous. When in doubt, pin the unit with the Input format selector.",
      },
      {
        question: "Is my timestamp sent to a server?",
        answer:
          "No. Parsing, unit detection, timezone conversion, and relative formatting all run in your browser through the Intl API; nothing you paste leaves the device, and ToolHub retains no part of the input.",
      },
      {
        question: "Why does the JWT decoder pair with this tool?",
        answer:
          "The exp, iat, and nbf claims in a JSON Web Token are plain epoch seconds. Decode the token there, paste the claim value here, and the raw counter becomes a dated, zoned, relative reading of the token's lifetime.",
      },
      {
        question: "Why did my date without an offset come out in UTC?",
        answer:
          "An ISO date-time with no Z or offset suffix is interpreted as UTC so results stay predictable across devices, and a note under the input says so. Append an explicit offset or Z to have that shift applied exactly.",
      },
      {
        question: "Can it handle dates far in the past or future?",
        answer:
          "Yes, within the range JavaScript Dates support, roughly 273,790 years either side of 1970. Values beyond that, or numbers too long to classify as a unit, are rejected with a clear message instead of a wrong answer.",
      },
    ],
  },

  "webhook-signature-verifier": {
    primaryIntent:
      "prove whether a captured webhook body and a provider signing secret reproduce the exact HMAC header before changing endpoint code",
    introduction:
      "Capture a delivery, choose the sender's scheme, and rebuild the HMAC over the raw body with the shared secret. Stripe t= and v1= fields, GitHub sha256= or legacy sha1= prefixes, Shopify base64, and generic hex signatures all produce a clear match or mismatch with the full computed digest. The payload, signature, and secret stay in this browser tab; nothing is transmitted and no request is replayed. Stripe timestamp age is reported beside the verdict, with an old-but-valid signature shown as a warning rather than mislabeled as a bad HMAC.",
    benefits: [
      {
        title: "Provider presets, one verdict",
        body: "Stripe, GitHub, Shopify, and two generic HMAC variants share one verification flow while each parser enforces the header syntax its provider actually sends.",
      },
      {
        title: "Timestamp context beside the match",
        body: "Stripe results include t, age at verification, and the configured tolerance, so a valid old delivery is distinguishable from a forged or incorrectly signed one.",
      },
      {
        title: "Exact-body diagnostics",
        body: "The verifier signs the textarea contents as given, including spaces and line breaks, which exposes the reformatting mistakes that commonly break webhook checks.",
      },
      {
        title: "A result you can paste into a ticket",
        body: "Copy a single line containing the verdict, scheme, algorithm, full computed signature, and timestamp context without copying the secret itself.",
      },
    ],
    steps: [
      {
        title: "Select the sender",
        body: "Choose Stripe, GitHub, Shopify, Generic HMAC-SHA256, or Generic HMAC-SHA1 so the parser and signed-data recipe match the delivery.",
      },
      {
        title: "Paste the raw delivery body",
        body: "Copy the request body exactly as received, before JSON parsing or re-serialization. Do not trim whitespace; leaving the body empty is valid when the sender signed an empty payload.",
      },
      {
        title: "Add the signing secret",
        body: "Enter the provider endpoint secret or shared key. Use the show toggle only when you need to check a paste, and treat the empty-secret warning as an insecure test condition.",
      },
      {
        title: "Enter only the signature value",
        body: "Paste the header value without its field name. Stripe uses t=...,v1=..., GitHub uses sha256= or sha1=, Shopify uses base64, and generic presets expect bare hex.",
      },
      {
        title: "Verify and inspect every field",
        body: "Read the match verdict, full digest, scheme, and any timestamp age or warning. For Stripe, adjust tolerance if your replay policy differs from the 300-second default.",
      },
      {
        title: "Copy the outcome",
        body: "Use Copy result to capture a diagnostic line for a bug report or incident note. The line deliberately excludes the payload and shared secret.",
      },
    ],
    example: {
      input:
        "Scheme: stripe\nHeader: t=1700000000,v1=c328a57cc10c93c59f75ce2e96ff5e878936e50a2cfcf86ae2fb5ad900555c11\nPayload: {}\nSecret: whsec_test_123\nVerification time: 1700000120 (Unix seconds)",
      output:
        "Match\nScheme: Stripe (HMAC-SHA256, hex)\nDigest: c328a57cc10c93c59f75ce2e96ff5e878936e50a2cfcf86ae2fb5ad900555c11\nTimestamp age: 120 seconds (tolerance 300 seconds)",
      explanation:
        "Stripe signs 1700000000.{} with HMAC-SHA256 and the fake secret whsec_test_123, producing the v1 value shown above. The fixed vector was computed with Node crypto and verified through this tool's engine in a scratch Vitest run. Pinning verification time makes the age reproducible; at a current clock reading this correctly signed sample would remain a match but report the old-timestamp warning.",
    },
    useCases: [
      {
        title: "Debugging a 401 from a webhook route",
        body: "Reproduce the provider signature against the captured body to learn whether the failure comes from raw-body middleware, the wrong secret, or a parser that changed whitespace.",
        audience: "API developers",
      },
      {
        title: "Validating a secret rotation",
        body: "Check a delivery signed with the new endpoint credential before switching production traffic, then confirm an old-signature failure after the rotation is complete.",
        audience: "DevOps engineers",
      },
      {
        title: "Triaging a vendor delivery without replay",
        body: "Compare the header and body attached to a support ticket against the expected HMAC, giving an evidence-backed answer without sending another request to the customer endpoint.",
        audience: "support engineers",
      },
    ],
    limitations: [
      "Only the listed HMAC schemes are supported; RSA, ECDSA, encrypted payloads, and provider-specific canonicalization outside these presets are not verified.",
      "This is a verifier, not a replay client: it fetches nothing, sends no request, and cannot confirm that your endpoint accepts or processes a delivery.",
      "The secret is held in page memory and can be revealed with the show toggle, so use a trusted device and avoid leaving sensitive values in the clipboard or a shared browser profile.",
      "The textarea signs UTF-8 text exactly as entered; arbitrary binary bodies and byte sequences that cannot be represented faithfully in a JavaScript string require a byte-oriented checker.",
      "Stripe age uses your device clock and is advisory here. Other schemes have no timestamp check, and the tool never decides your application's replay-acceptance policy.",
    ],
    faqs: [
      {
        question: "Does a matching HMAC prove the webhook is safe to process?",
        answer:
          "It proves that someone holding the shared secret signed those exact bytes. It does not validate the payload schema, authorize the event, or replace timestamp and replay checks in your endpoint.",
      },
      {
        question: "Why does verification fail when the JSON looks identical?",
        answer:
          "Signatures cover raw bytes, not parsed objects. A trailing newline, changed indentation, escaped slash, or different key order after re-serialization produces a different HMAC even when the JSON values match.",
      },
      {
        question: "What does the old Stripe timestamp state mean?",
        answer:
          "The HMAC matched first, then the t value was found outside the configured tolerance. The result stays a match with an explicit warning; a bad signature at the same age is still a mismatch.",
      },
      {
        question: "Can this send a test webhook to my local server?",
        answer:
          "No. The tool has no network or replay path. Use the provider's delivery tooling or your own HTTP client to send requests, then paste the resulting body and signature here for diagnosis.",
      },
      {
        question: "Why is an empty secret allowed but marked insecure?",
        answer:
          "HMAC is mathematically defined for a zero-length key and WebCrypto-compatible key padding can reproduce it. Because anyone could forge that value, the verifier computes it only with a visible insecurity warning.",
      },
    ],
  },

  "secret-leak-scanner": {
    primaryIntent:
      "scan pasted configs, logs, and diffs for exposed credentials, then review masked findings before sharing or committing the text",
    introduction:
      "Paste a configuration file, log excerpt, environment dump, or patch and this scanner looks for AWS key IDs, GitHub tokens, JSON Web Tokens, private-key headers, credential assignments, connection-string passwords, and long high-entropy strings. Results show a rule, severity, line and column, and a masked value, with JSON and CSV reports for follow-up. Detection runs entirely in your browser: the text is parsed in page memory and is never uploaded to ToolHub or any other service.",
    benefits: [
      {
        title: "Masks before you review",
        body: "Long values keep only their first four and last two characters in findings and context, limiting further exposure while still giving you enough shape to recognize a credential.",
      },
      {
        title: "Seven complementary checks",
        body: "Known token shapes, private-key headers, assignments, connection-string passwords, and a Shannon-entropy pass catch both named credentials and random-looking values that lack a useful variable name.",
      },
      {
        title: "Positions for fast triage",
        body: "Every match includes a one-based line and column plus the surrounding line with the value masked, so you can locate the source without copying the secret into another tool.",
      },
      {
        title: "Portable evidence",
        body: "Copy the full JSON result or download CSV with rule, severity, position, length, masked value, and context columns for a review ticket or a cleanup checklist.",
      },
    ],
    steps: [
      {
        title: "Paste or open the text",
        body: "Paste configs, logs, environment files, JSON, YAML, or diffs into the input pane, or open a local text file; the scanner accepts the content as text and does not execute it.",
      },
      {
        title: "Tune the scan",
        body: "Leave high-entropy detection on for broad coverage, or turn it off when you only want named rules; set Max findings to a positive limit that matches your review capacity.",
      },
      {
        title: "Run the patterns",
        body: "Press Scan text to evaluate the current input with the selected options. The scan is explicit, so editing the text clears the previous result until you run it again.",
      },
      {
        title: "Review each location",
        body: "Read the rule, severity, masked value, line and column, and masked context, then compare them against the original before rotating or redacting a credential.",
      },
      {
        title: "Export the report",
        body: "Copy the JSON result or download the CSV findings for follow-up, using the summary message and per-rule counts to decide what needs attention first.",
      },
    ],
    example: {
      input: "AKIAIOSFODNN7EXAMPLE",
      output:
        "{\n  \"findings\": [\n    {\n      \"rule\": \"aws-access-key-id\",\n      \"severity\": \"high\",\n      \"value\": \"AKIA**************LE\",\n      \"line\": 1,\n      \"column\": 1,\n      \"context\": \"AKIA**************LE\",\n      \"length\": 20\n    }\n  ],\n  \"counts\": {\n    \"aws-access-key-id\": 1,\n    \"github-token\": 0,\n    \"jwt\": 0,\n    \"private-key\": 0,\n    \"api-assignment\": 0,\n    \"connection-password\": 0,\n    \"high-entropy\": 0\n  },\n  \"total\": 1,\n  \"truncated\": false,\n  \"message\": \"Found 1 potential secret to review.\"\n}",
      explanation:
        "This is the complete object returned by scanSecrets with default options, rendered with JSON.stringify(result, null, 2). The sample is the published AWS example access key ID; the aws-access-key-id rule matches its 20 characters and masks the middle 14 with asterisks. The literal was captured by running the real engine in a scratch Vitest test.",
    },
    useCases: [
      {
        title: "Pre-commit credential checks",
        body: "Scan a staged configuration or diff for a key that slipped out of an environment variable before the change reaches a shared branch.",
        audience: "application developers",
      },
      {
        title: "Ticket and log hygiene",
        body: "Check a diagnostic bundle or log excerpt before attaching it to a customer ticket, using the line and column data to redact the original safely.",
        audience: "support and operations engineers",
      },
      {
        title: "Incident scoping",
        body: "Run exported configuration text through the rule set to locate repeated token shapes and identify which files need credential rotation.",
        audience: "security responders",
      },
    ],
    limitations: [
      "Detection is heuristic and a clean result is not proof that the text is clean; unusual formats, transformed secrets, or short passwords can be missed, so manual review remains necessary.",
      "The scanner identifies candidate values but never validates them with AWS, GitHub, or another provider, so it cannot tell whether a credential is live, revoked, or authorized.",
      "Masking reduces exposure in the report, but exported JSON and CSV still describe sensitive material and should be handled as confidential review artifacts.",
      "Input and findings live in browser memory, and the configurable finding cap truncates the returned list when matches exceed it, so very large scans may need to be split.",
    ],
    faqs: [
      {
        question: "Does a clean scan prove my file is safe to share?",
        answer:
          "No. The rules cover common credential shapes and selected high-entropy candidates, but novel formats, obfuscated values, and short secrets can evade them. Treat a clean result as one review signal, not a guarantee.",
      },
      {
        question: "Why was an AWS-looking value reported under a generic assignment?",
        answer:
          "Assignment matching runs before the AWS-specific pattern and duplicate values are suppressed after their first match. An aws_access_key_id assignment can therefore keep the api-assignment rule even though the value also fits AKIA or ASIA syntax.",
      },
      {
        question: "Does high entropy mean the string is definitely a password?",
        answer:
          "No. Entropy only measures character distribution after length and character-class checks. Random identifiers, hashes, and encoded assets can be flagged, so compare each candidate with its original context before acting.",
      },
      {
        question: "Are discovered credentials checked or revoked automatically?",
        answer:
          "No network verification or revocation occurs. The tool reports local matches only; you must inspect the owning system and rotate or revoke the credential through its provider.",
      },
    ],
  },

  "log-line-parser": {
    primaryIntent:
      "split mixed JSON, web access, and syslog lines into consistent fields, then summarize levels, HTTP status classes, and time ranges",
    introduction:
      "Paste a batch of application or web-server logs and each nonblank line is classified as JSON, nginx or Apache combined, BSD-style syslog, or generic text. The table exposes whichever timestamp, level, client IP, method, path, status, byte count, and message fields were recognized, while summary tiles count formats, severities, and HTTP families. The parser runs in the browser only; log text is read into page memory for local parsing and is never uploaded.",
    benefits: [
      {
        title: "Four readers, one table",
        body: "JSON records, combined access logs, syslog lines, and plain text land in a shared row shape so mixed incident excerpts can be reviewed without preparing separate files.",
      },
      {
        title: "Per-line format selection",
        body: "Auto mode tries JSON, combined, and syslog parsing independently on every line instead of forcing one format across a file that mixes application and server output.",
      },
      {
        title: "Operational rollups",
        body: "Summary tiles count formats, normalized severity levels, and 2xx through 5xx responses, with an ISO or CLF time range when the timestamps are parseable.",
      },
      {
        title: "Safe fallback and export",
        body: "Unrecognized input stays visible as a generic row with its raw text, and CSV export includes every parsed row rather than stopping at the table preview limit.",
      },
    ],
    steps: [
      {
        title: "Paste or open log lines",
        body: "Paste one record per line or open a .log, .txt, or .json file. Blank lines are skipped, and a byte-order mark at the start of the text is removed before parsing.",
      },
      {
        title: "Choose format detection",
        body: "Leave Auto-detect per line selected for mixed input, or pin JSON, nginx or Apache combined, or Syslog when you know the source; failed pins still fall back to generic rows.",
      },
      {
        title: "Check parsing rollups",
        body: "Check the parsed-row count, format and level summaries, HTTP status families, and time range to confirm that the detector interpreted the excerpt as expected.",
      },
      {
        title: "Inspect parsed rows",
        body: "Review timestamp, level, status, path, and message columns; status and path columns appear only when at least one row contains those fields.",
      },
      {
        title: "Download CSV",
        body: "Export all parsed rows with the fixed format, timestamp, level, IP, method, path, status, bytes, and message columns for spreadsheet or downstream analysis.",
      },
    ],
    example: {
      input:
        "127.0.0.1 - - [10/Oct/2000:13:55:36 -0700] \"GET /apache_pb.gif HTTP/1.0\" 200 2326",
      output:
        "{\n  \"timestamp\": \"10/Oct/2000:13:55:36 -0700\",\n  \"ip\": \"127.0.0.1\",\n  \"method\": \"GET\",\n  \"path\": \"/apache_pb.gif\",\n  \"status\": 200,\n  \"bytes\": 2326,\n  \"message\": \"GET /apache_pb.gif HTTP/1.0\",\n  \"raw\": \"127.0.0.1 - - [10/Oct/2000:13:55:36 -0700] \\\"GET /apache_pb.gif HTTP/1.0\\\" 200 2326\",\n  \"format\": \"combined\"\n}",
      explanation:
        "This is the complete row returned by parseLogLine with the default auto choice, rendered with JSON.stringify(row, null, 2). JSON parsing fails first, then the combined pattern extracts the CLF timestamp, client address, request parts, numeric status, and byte count. The literal was captured by running the real engine in a scratch Vitest test.",
    },
    useCases: [
      {
        title: "Web error triage",
        body: "Turn an access-log excerpt into status, path, and timestamp columns so failing requests can be grouped before the relevant application lines are opened.",
        audience: "site reliability engineers",
      },
      {
        title: "Mixed incident timelines",
        body: "Paste JSON application records beside web and syslog lines, then use the shared format and normalized level fields to orient an incident review.",
        audience: "incident responders",
      },
      {
        title: "Fixture preparation",
        body: "Convert a handful of representative production lines into a consistent CSV extract for a parser test fixture or a reproducible bug report.",
        audience: "QA and support engineers",
      },
    ],
    limitations: [
      "Auto-detection is heuristic, not universal: it recognizes one supported JSON shape, the combined access-log pattern, and a common syslog shape, while custom layouts remain generic text.",
      "Only ISO date, zoned ISO date-time, and CLF timestamps feed the time range; the yearless syslog timestamp stays visible as text but never contributes to that range.",
      "A JSON line must be an object containing at least one recognized level, message, or time key; arrays and unrelated JSON objects are not treated as structured log records.",
      "Parsing is line-based, so pretty-printed JSON, stack traces, and continuation lines become separate rows, and the table preview shows at most 5000 rows even though CSV contains all rows.",
    ],
    faqs: [
      {
        question: "Why did my JSON log line fall back to generic text?",
        answer:
          "The line must start with an object and parse successfully, then contain at least one recognized key such as level, severity, msg, message, time, timestamp, or ts. Arrays, scalar JSON, and objects with unrelated keys stay generic.",
      },
      {
        question: "Can I mix application JSON and web-server lines in one paste?",
        answer:
          "Yes. Auto mode runs each detector separately on every nonblank line, so neighboring rows can have different format values. Pinning a format is useful only when you want every line tested against that one reader first.",
      },
      {
        question: "Why is the time range empty for my syslog excerpt?",
        answer:
          "The syslog reader keeps values such as Oct 11 22:14:15 exactly as written, but the time-range calculation accepts ISO and CLF forms only. Add a year-bearing ISO or CLF timestamp when a chronological range is required.",
      },
      {
        question: "Does CSV include rows beyond the table preview cap?",
        answer:
          "Yes. The preview caps its row array at 5000 for display, while the export passes all parsed rows to the CSV serializer. Blank input lines are omitted before either path.",
      },
    ],
  },

  "json-schema-validator": {
    primaryIntent:
      "check a JSON payload against a draft-07 or 2020-12 schema locally, with sorted instance paths and line-aware JSON parse errors",
    introduction:
      "Paste a schema and a payload to compile the schema with Ajv and validate the document without sending either to a server. Choose JSON Schema draft-07 or 2020-12; the report separates malformed JSON, schema compilation failures, and ordinary validation failures, then lists errors by instance path and schema path. Parsing, compilation, and validation execute in your browser, so proprietary payloads and unpublished schemas are never uploaded.",
    benefits: [
      {
        title: "Two validator targets",
        body: "Select draft-07 for the classic Ajv build or 2020-12 for the dedicated Ajv2020 build, keeping keyword behavior aligned with the schema dialect you intend to test.",
      },
      {
        title: "Failures separated by cause",
        body: "Malformed schema or payload JSON reports a line and column, an uncompilable schema returns a schema error, and a compiled mismatch returns ordinary validation issues.",
      },
      {
        title: "Stable, bounded error list",
        body: "Validation issues sort by instance path, schema path, keyword, and message for repeatable reports, with a visible note when more than 200 errors are truncated.",
      },
      {
        title: "Honest format notices",
        body: "The report finds format keywords in schema positions and says that format was not asserted, preventing a passing result from being mistaken for format validation.",
      },
    ],
    steps: [
      {
        title: "Paste the schema",
        body: "Enter the JSON Schema document as JSON, including its type, properties, required list, composition keywords, and any local definitions the schema uses.",
      },
      {
        title: "Paste the payload",
        body: "Enter the instance you want to test in the separate payload field; both inputs are parsed independently so a syntax mistake can be attributed to the right side.",
      },
      {
        title: "Select the draft",
        body: "Choose draft-07 or 2020-12 to load the corresponding Ajv implementation, matching the dialect declared by the schema instead of expecting automatic conversion.",
      },
      {
        title: "Read the top-level verdict",
        body: "Check for valid, invalid, schema-error, or payload-error status, then use the reported line and column or schema compilation message to locate structural problems.",
      },
      {
        title: "Work through the report",
        body: "For an invalid payload, review each instance path, schema path, keyword, message, and params object, and read warnings or format notices before relying on the verdict.",
      },
    ],
    example: {
      input:
        "Schema: {\"type\":\"object\",\"properties\":{\"age\":{\"type\":\"integer\",\"minimum\":18},\"name\":{\"type\":\"string\"}},\"required\":[\"name\"]}\nPayload: {\"age\":16}\nDraft: draft-07",
      output:
        "{\n  \"draft\": \"draft-07\",\n  \"draftLabel\": \"JSON Schema draft-07\",\n  \"warnings\": [],\n  \"compileWarnings\": [],\n  \"info\": [],\n  \"schemaError\": null,\n  \"inputError\": null,\n  \"valid\": false,\n  \"status\": \"invalid\",\n  \"errors\": [\n    {\n      \"instancePath\": \"\",\n      \"schemaPath\": \"#/required\",\n      \"keyword\": \"required\",\n      \"message\": \"must have required property 'name'\",\n      \"params\": {\n        \"missingProperty\": \"name\"\n      }\n    },\n    {\n      \"instancePath\": \"/age\",\n      \"schemaPath\": \"#/properties/age/minimum\",\n      \"keyword\": \"minimum\",\n      \"message\": \"must be >= 18\",\n      \"params\": {\n        \"comparison\": \">=\",\n        \"limit\": 18\n      }\n    }\n  ],\n  \"errorCount\": 2,\n  \"truncated\": false,\n  \"truncationNote\": null\n}",
      explanation:
        "This is the complete report returned by validateJsonSchema for the shown schema, payload, and draft, rendered with JSON.stringify(report, null, 2). The missing name produces the root required error, while 16 violates minimum 18; sorting places the empty instance path first. The literal was captured by running the real engine in a scratch Vitest test.",
    },
    useCases: [
      {
        title: "API contract checks",
        body: "Validate a captured request or response against the published schema to identify the exact property that violates a contract before filing an integration bug.",
        audience: "API and integration developers",
      },
      {
        title: "Configuration payload debugging",
        body: "Test a service settings document against its schema and use instance paths to distinguish a missing required key from a value of the wrong type.",
        audience: "platform engineers",
      },
      {
        title: "Schema migration rehearsal",
        body: "Run the same payload through the draft targets to expose keyword or reference behavior that needs attention before a schema is republished.",
        audience: "schema maintainers",
      },
    ],
    limitations: [
      "The format keyword is informational only: email, date-time, hostname, and other formats are not asserted because ajv-formats is not loaded, so a valid verdict does not prove format compliance.",
      "Only draft-07 and 2020-12 targets are offered; schemas written for draft-04, draft-06, or another vocabulary may need conversion or a validator built for that dialect.",
      "The report retains the total error count but displays at most 200 validation issues, so deeply invalid payloads must be corrected in batches or narrowed before the remaining errors can be reviewed.",
      "Schema compilation has no custom remote resolver, so an unresolved external $ref produces a schema error rather than being fetched; self-contained schemas and local definitions avoid that failure.",
    ],
    faqs: [
      {
        question: "Why can format email pass while the text is not an email address?",
        answer:
          "Formats are deliberately not asserted. The validator compiles with validateFormats disabled and reports each format use as informational, so structural validation can pass while an email, date-time, or hostname value remains unchecked.",
      },
      {
        question: "Which draft should I select for my schema?",
        answer:
          "Match the dialect the schema was written for, usually indicated by its $schema declaration or expected keywords. The selector loads a different Ajv implementation; it does not translate a schema from one draft to another.",
      },
      {
        question: "What separates invalid from schema-error?",
        answer:
          "Invalid means the schema compiled and the payload failed one or more assertions, producing the errors array. Schema-error means Ajv could not compile the schema, while payload-error and schema JSON syntax failures are reported separately with positions.",
      },
      {
        question: "Are all validation errors included in a large report?",
        answer:
          "All errors are counted and sorted, but only the first 200 are returned for display. The truncation note gives the total, so you can fix the shown issues and rerun to reveal a later batch.",
      },
    ],
  },
"xml-formatter": {
    primaryIntent:
      "tidy and validate XML while testing namespace-aware XPath 1.0 expressions against the same local document",
    introduction:
      "Paste an XML document to check parser errors, re-indent its tree, or remove formatting whitespace, then run an XPath 1.0 expression against that same parsed result. Element, attribute, text, comment, CDATA, and processing-instruction matches are identified by kind instead of being flattened into ambiguous text. Formatting, minification, validation, and XPath evaluation all happen in the browser; the document and expression remain in page memory and are never uploaded.",
    benefits: [
      {
        title: "Three operations on one tree",
        body: "Validate parser structure, beautify with two-space, four-space, or tab indentation, and minify without copying the document between separate utilities.",
      },
      {
        title: "Typed XPath matches",
        body: "Results distinguish elements, attributes, text nodes, comments, CDATA sections, processing instructions, and primitive string, number, or boolean values.",
      },
      {
        title: "No entity resolution",
        body: "DTD and entity declarations are rejected with an explicit message rather than being fetched, expanded, or silently interpreted.",
      },
      {
        title: "Export the exact view",
        body: "Copy or download the formatted or minified XML, and copy a readable XPath result report with the expression and match count.",
      },
    ],
    steps: [
      {
        title: "Load the XML source",
        body: "Paste XML into the input pane or open an .xml or text file. The parser reports malformed markup before a formatting result is offered.",
      },
      {
        title: "Choose formatting behavior",
        body: "Select two spaces, four spaces, or tabs, then choose Format to re-indent the document or Minify to produce a compact version.",
      },
      {
        title: "Run the XML operation",
        body: "Use Validate when you only need a structural verdict, or apply Format or Minify and review any parser error with its line and column when available.",
      },
      {
        title: "Evaluate an XPath expression",
        body: "Enter an XPath 1.0 path such as //item[@id='a']/text(), evaluate it against the current document, and read the typed result list.",
      },
      {
        title: "Inspect typed matches and export",
        body: "Review element names, attribute values, node text, or primitive results, then copy the formatted XML, minified XML, or XPath report for the next step.",
      },
    ],
    example: {
      input: "<catalog><book id=\"b1\"><title>Dune</title></book></catalog>",
      output:
        '<catalog>\n  <book id="b1">\n    <title>Dune</title>\n  </book>\n</catalog>',
      explanation:
        "Formatting with two spaces places each nested element on its own line and preserves the id attribute and title text. The XPath //book/title/text() can then be evaluated against the same document to return the text value Dune.",
    },
    useCases: [
      {
        title: "Configuration readability",
        body: "Re-indent a compact XML configuration and confirm that the document is well formed before comparing it with a deployment template.",
        audience: "platform and release engineers",
      },
      {
        title: "XPath extraction rehearsal",
        body: "Test an XPath 1.0 expression against a representative document and inspect whether it returns nodes or a primitive value before adding it to code.",
        audience: "integration developers",
      },
      {
        title: "Payload size checks",
        body: "Minify formatted XML and compare character counts before placing a static payload into a size-sensitive fixture or message.",
        audience: "QA and API engineers",
      },
    ],
    limitations: [
      "Parsing and namespace behavior follow the browser XML parser, which can differ from server-side XML stacks for malformed documents, custom prefixes, or unusual encodings.",
      "Only XPath 1.0 is evaluated. XQuery, XPath 2.0 and newer functions, and XSLT transformations are not supported.",
      "DTD and entity declarations are rejected, and external entities, schemas, and stylesheets are never fetched or resolved.",
      "Formatting is a readability aid rather than schema validation; a well-formed document can still violate a DTD, XSD, or application contract.",
      "XPath result display is capped at 200 matches with the total reported, and very large documents are bounded by browser memory and responsiveness.",
    ],
    faqs: [
      {
        question: "Does formatting prove that my XML matches an XSD?",
        answer:
          "No. Formatting and validation here check XML well-formedness only. An XSD or DTD adds structural and datatype rules that require a schema-aware validator outside this workspace.",
      },
      {
        question: "Why are DTD and entity declarations rejected?",
        answer:
          "External entity resolution can trigger network access and entity expansion can consume excessive resources. Rejecting declarations keeps parsing local and avoids both behaviors.",
      },
      {
        question: "Can I evaluate XPath 2.0 expressions here?",
        answer:
          "No. The evaluator supports XPath 1.0 only. Expressions that use XPath 2.0 syntax, functions, or sequence semantics return an unsupported or invalid-expression result instead of being approximated.",
      },
      {
        question: "What is the difference between a node result and a primitive result?",
        answer:
          "A path such as //book returns nodes, while string(//book), count(//book), or a boolean comparison returns a primitive value. The result panel labels the kind so the two are not confused.",
      },
      {
        question: "Does minification change the meaning of the document?",
        answer:
          "Minification removes formatting-only whitespace between elements while preserving meaningful text, attributes, comments, and CDATA. Review mixed-content documents where spaces between inline elements can be significant.",
      },
    ],
  },

  "cron-helper": {
    primaryIntent:
      "explain a standard five-field cron schedule and preview its next runs in a selected IANA timezone",
    introduction:
      "Enter a five-field cron expression to validate every field, read a plain-language schedule, inspect the allowed values, and preview the next five run times in a chosen IANA timezone. Standard names, lists, ranges, steps, and common @daily or @weekly shortcuts are supported; seconds and Quartz-specific fields are deliberately excluded. Parsing and calendar searches run in your browser, making the helper suitable for private deployment schedules while leaving job execution to the target scheduler.",
    benefits: [
      {
        title: "Calendar-aware run search",
        body: "Next-run calculations account for month lengths, leap years, and the standard day-of-month and day-of-week matching rules instead of adding a fixed interval.",
      },
      {
        title: "Zone-specific schedule preview",
        body: "Choose an IANA timezone to see five upcoming local run times with UTC ISO values, including daylight-saving offsets supplied by the browser.",
      },
      {
        title: "Field-by-field explanation",
        body: "Minute, hour, day, month, and weekday fields are shown with their parsed values, making a compact expression easier to review before deployment.",
      },
      {
        title: "Shortcuts without extensions",
        body: "Common aliases such as @hourly, @daily, @weekly, @monthly, and @yearly expand to standard five-field expressions without introducing seconds or years.",
      },
    ],
    steps: [
      {
        title: "Enter a five-field expression",
        body: "Type a cron expression such as */15 9-17 * * MON-FRI, or load the sample. Month and weekday names are accepted alongside numeric values.",
      },
      {
        title: "Read the schedule explanation",
        body: "Check the plain-language summary and per-field values for mistakes in ranges, step intervals, month names, or weekday numbering before using the schedule.",
      },
      {
        title: "Select an IANA timezone",
        body: "Choose the zone in which the scheduler should be interpreted. The preview also shows UTC ISO values so cross-region handoffs can be compared.",
      },
      {
        title: "Review the next five runs",
        body: "Read each upcoming local run and its UTC equivalent. Runs are strictly after the reference instant, and impossible calendars report that no upcoming run was found.",
      },
      {
        title: "Copy the schedule summary",
        body: "Copy the expression, explanation, timezone, and upcoming run list for a deployment note or review ticket after checking the target scheduler semantics.",
      },
    ],
    example: {
      input: "*/15 * * * *",
      output: "Every 15 minutes, every hour, every day.",
      explanation:
        "The minute field expands to 0, 15, 30, and 45 while the hour, day-of-month, month, and day-of-week fields remain unrestricted. In a selected timezone the preview lists the next five matching instants strictly after the current reference time.",
    },
    useCases: [
      {
        title: "Deployment schedule review",
        body: "Translate a crontab entry into a readable summary and inspect upcoming dates before a reviewer approves a production schedule.",
        audience: "DevOps and release engineers",
      },
      {
        title: "Cross-region handoff",
        body: "Compare the next runs in the operations team's timezone with their UTC equivalents so an on-call handoff does not depend on mental offset math.",
        audience: "distributed operations teams",
      },
      {
        title: "Calendar edge-case checks",
        body: "Test leap-day, month-end, and weekday schedules to confirm that an expression will actually match a future date rather than assuming a fixed interval.",
        audience: "QA and platform engineers",
      },
    ],
    limitations: [
      "Only standard five-field cron is accepted. Seconds, years, Quartz extensions, and scheduler-specific macros outside the documented aliases are rejected.",
      "When both day-of-month and day-of-week are restricted, standard cron matches when either field matches; this OR behavior can surprise users expecting an intersection.",
      "Timezone offsets and daylight-saving transitions follow the browser's IANA data, while the production scheduler may use a different tzdata version or timezone configuration.",
      "The next-run search is bounded. An impossible expression such as February 31 reports that no upcoming run was found instead of searching forever.",
      "This helper previews schedules only and never executes jobs, edits a crontab, or contacts the system that will run the expression.",
    ],
    faqs: [
      {
        question: "Can I use a six-field expression with seconds?",
        answer:
          "No. The parser accepts exactly five fields, plus documented aliases that expand to five fields. Remove the seconds field or translate the intended schedule into minute-level cron syntax.",
      },
      {
        question: "What happens when day-of-month and day-of-week are both restricted?",
        answer:
          "Standard cron uses OR semantics for those two fields. For example, a fixed day of the month and Monday both produce matches, so the preview can contain dates that satisfy either restriction.",
      },
      {
        question: "Why does a daylight-saving transition change the UTC run time?",
        answer:
          "The schedule is expressed in local wall-clock time. When the selected zone changes its UTC offset, the same local hour maps to a different UTC instant, and the preview reflects that shift.",
      },
      {
        question: "Does the helper run my cron job or install it on a server?",
        answer:
          "No. It only parses text and calculates candidate run times in the browser. Copy the reviewed expression into the target scheduler, whose own timezone and execution semantics still apply.",
      },
      {
        question: "Are weekday numbers the same as in every cron implementation?",
        answer:
          "This helper accepts 0 through 7 with both 0 and 7 meaning Sunday, and names SUN through SAT. Scheduler-specific extensions beyond that standard are not inferred.",
      },
    ],
  },

  "json-to-typescript": {
    primaryIntent:
      "infer deterministic TypeScript interfaces or aliases from a sample JSON document with explicit optional and nullable handling",
    introduction:
      "Paste a representative JSON value to generate TypeScript declarations without uploading the sample. Object shapes found across array elements are merged, properties absent from some members become optional, and explicit null values produce nullable unions. Choose the root name, interface or type-alias style, and whether declarations are exported, then copy or download the result. The generator is deterministic and runs entirely in your browser, so property order and repeated runs remain stable for the same input and options.",
    benefits: [
      {
        title: "Object shapes merge across arrays",
        body: "Array elements are inspected together, so keys missing from one object become optional while keys present in every object remain required.",
      },
      {
        title: "Missing and null stay distinct",
        body: "An absent property produces an optional marker, while a present null produces a null union; a property can be both optional and nullable when the sample requires it.",
      },
      {
        title: "Identifiers are made safe",
        body: "Property names that are not valid TypeScript identifiers are quoted, and generated type names are normalized into deterministic PascalCase declarations.",
      },
      {
        title: "Output style is configurable",
        body: "Select interfaces or type aliases, choose a root declaration name, and include or omit export keywords without changing the inferred shape.",
      },
    ],
    steps: [
      {
        title: "Paste a representative JSON sample",
        body: "Enter valid JSON or open a .json file. Include objects with varying keys when you want optional-property inference to reflect more than one example.",
      },
      {
        title: "Name the root declaration",
        body: "Set a root name such as ApiResponse. Nested declaration names are derived from their property keys and sanitized into valid TypeScript identifiers.",
      },
      {
        title: "Choose declaration and export style",
        body: "Pick interface or type-alias output and decide whether each declaration should be exported, then review the generated text as options change.",
      },
      {
        title: "Review inferred declarations",
        body: "Check required and optional properties, null unions, array unions, quoted keys, and nested declaration names against the actual contract the sample represents.",
      },
      {
        title: "Copy or download the types",
        body: "Copy the generated declarations into a TypeScript project or download a .ts file, then compile them against real payloads before treating them as a contract.",
      },
    ],
    example: {
      input: '{"id":1,"name":"Ada","active":true}',
      output:
        "export interface Root {\n  id: number;\n  name: string;\n  active: boolean;\n}",
      explanation:
        "With Root as the declaration name, interface mode, and export enabled, the three JSON keys retain their input order and map to number, string, and boolean properties. The exact output is deterministic for the same input and options.",
    },
    useCases: [
      {
        title: "API response starting point",
        body: "Turn a captured response into a readable declaration, then refine optional fields and unions against additional examples before committing the type.",
        audience: "frontend and integration developers",
      },
      {
        title: "Fixture shape documentation",
        body: "Generate a stable declaration for a JSON test fixture so reviewers can see the expected nested structure without decoding a large payload manually.",
        audience: "QA engineers",
      },
      {
        title: "Legacy payload migration",
        body: "Infer an initial interface from an old export and use the quoted keys and nullable markers as a checklist for a stricter hand-written model.",
        audience: "developers modernizing data pipelines",
      },
    ],
    limitations: [
      "Inference describes only the supplied sample. Unseen optional fields, narrower literal values, and production-only variants cannot be discovered from one payload.",
      "Mixed arrays produce union types that may need manual narrowing, especially when object shapes differ substantially between elements.",
      "Numbers, date-like strings, URLs, and identifiers are not inferred semantically; date-like strings remain strings and all numbers use number.",
      "The generated declarations are text and are not compiled by this workspace, so review complex unions and naming choices in a TypeScript project.",
      "Property order follows the sample for deterministic output; it is a formatting choice rather than a statement about runtime ordering requirements.",
    ],
    faqs: [
      {
        question: "Why did a property become optional?",
        answer:
          "At least one object in the merged array shape did not contain that key. The generator marks it optional instead of pretending every element has the property.",
      },
      {
        question: "Why does a property include null in its type?",
        answer:
          "A null value was present in the sample. An absent key and a key with null are tracked separately, so the output can be optional, nullable, or both.",
      },
      {
        question: "What type is generated for an empty array?",
        answer:
          "An empty array has no element evidence, so it becomes unknown[] rather than any[] or a guessed domain type. Replace unknown after you inspect the real contract.",
      },
      {
        question: "Can I use property names that contain spaces or reserved words?",
        answer:
          "Yes. Unsafe or reserved property names are emitted with quotes, and nested declaration names are sanitized into valid PascalCase identifiers derived from the source keys.",
      },
      {
        question: "Does the generator prove that my API always returns this shape?",
        answer:
          "No. It describes the sample only. Additional payloads can reveal optional fields, new union members, or semantic constraints that require manual refinement.",
      },
    ],
  },

  "svg-optimizer": {
    primaryIntent:
      "reduce SVG markup with local SVGO, inspect byte savings, and preview the sanitized result as an isolated image",
    introduction:
      "Paste or open SVG markup to minify it with SVGO in your browser, compare original and optimized byte sizes, and inspect the cleaned result as an image. The optimizer preserves viewBox by default and removes active content such as scripts, event-handler attributes, and JavaScript URLs before the result is offered for copy or download. SVGO loads on demand inside this tool's engine only; markup and previews are never uploaded. Preview uses an image data URI rather than inline same-origin markup, so inspecting the result does not execute SVG content in the page.",
    benefits: [
      {
        title: "Measured byte savings",
        body: "Original and optimized sizes use UTF-8 byte counts, with an exact savings percentage and character counts for quick before-and-after comparison.",
      },
      {
        title: "Active content is stripped",
        body: "Scripts, event-handler attributes, and JavaScript URLs are removed, and the report identifies when sanitization changed the source.",
      },
      {
        title: "Preview stays an image",
        body: "The optimized SVG renders through an img data URI, never as inline HTML, an iframe, or script-capable same-origin content.",
      },
      {
        title: "SVGO loads on demand",
        body: "The optimizer library is dynamically imported inside the tool engine only when needed, keeping it out of catalog metadata and other workspaces.",
      },
    ],
    steps: [
      {
        title: "Provide SVG markup",
        body: "Paste SVG text or open an .svg file up to 5 MB. The input must contain one well-formed svg root element before optimization can run.",
      },
      {
        title: "Optimize with the local engine",
        body: "Run the optimizer to load SVGO in the browser and apply the configured preset. Wait for the result instead of copying the original while the engine is loading.",
      },
      {
        title: "Check size and safety notices",
        body: "Compare original and optimized byte counts and review any script, event-handler, or JavaScript URL removals reported by the sanitizer.",
      },
      {
        title: "Inspect the isolated preview",
        body: "View the optimized SVG as an image and inspect the output markup, watching for filters, fonts, external references, or ID changes that need manual review.",
      },
      {
        title: "Copy or download the cleaned SVG",
        body: "Copy the optimized markup or download an .svg file only after the preview and notices match your expectations for the destination.",
      },
    ],
    example: {
      input:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#ff0000"/></svg>',
      output:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="red" d="M0 0h10v10z"/></svg>',
      explanation:
        "SVGO preset-default can convert a simple rect into a compact path and shorten the red color, while the explicit viewBox remains. The exact optimized output and byte savings depend on the installed SVGO version and the source markup.",
    },
    useCases: [
      {
        title: "Icon payload reduction",
        body: "Minify an exported icon and compare byte savings before committing the cleaned asset to an application or design-system package.",
        audience: "frontend developers",
      },
      {
        title: "Untrusted SVG cleanup",
        body: "Remove scripts, event handlers, and JavaScript URLs from a submitted SVG before using it as an image in a page or document.",
        audience: "content and moderation teams",
      },
      {
        title: "Export quality review",
        body: "Check whether an editor export retained its viewBox and inspect the optimized visual result before replacing a production asset.",
        audience: "designers and web engineers",
      },
    ],
    limitations: [
      "SVGO preset-default can alter path data, colors, metadata, and IDs; review the optimized markup instead of assuming byte-for-byte visual or structural equivalence.",
      "The image preview does not load external resources in the page, but SVGs with external fonts, images, filters, or references still need review for their destination behavior.",
      "Script and event-handler removal targets common active content and is not a substitute for a dedicated security review of hostile SVG or the context where it will be embedded.",
      "Input is capped at 5 MB and optimization runs in the browser; very complex documents can be slow or memory-intensive.",
      "The preview is an image rendering, not proof that every browser, email client, or design tool will render the optimized SVG identically.",
    ],
    faqs: [
      {
        question: "Can an optimized SVG run JavaScript in this page?",
        answer:
          "The tool removes scripts, event handlers, and JavaScript URLs, and the preview is loaded as an image data URI rather than inline HTML. That isolation is intentional for untrusted markup.",
      },
      {
        question: "Does optimization preserve the viewBox?",
        answer:
          "The configured SVGO preset keeps viewBox. Review the output anyway when the source has unusual dimensions, nested viewBox values, or editor-specific attributes.",
      },
      {
        question: "Why did the optimized file change shape commands or colors?",
        answer:
          "SVGO preset-default includes plugins that convert shapes, collapse paths, and shorten colors when it considers the result equivalent. Those transformations reduce bytes but can alter source structure.",
      },
      {
        question: "Are external images and fonts fetched during optimization?",
        answer:
          "No external resources are fetched by the tool. References may remain in SVG markup for review, and the image preview does not give them permission to load in the ToolHub page.",
      },
      {
        question: "Is the byte saving calculated from character count?",
        answer:
          "No. Sizes are measured as UTF-8 bytes with TextEncoder, so non-ASCII characters are counted accurately and the savings percentage uses those byte totals.",
      },
    ],
  },
  "pdf-to-markdown": {
    primaryIntent:
      "extract a PDF text layer into plain Markdown paragraphs without OCR, rendering, or uploads",
    introduction:
      "This tool reads the embedded text layer of a PDF you open and turns it into plain Markdown paragraphs. It walks the pages in order, rebuilds each line from the positioned text runs, and separates blocks with blank lines based on the vertical gaps it detects. It does not infer headings, lists, tables, links, or images, and it never renders the page or runs OCR. Encrypted or password-protected files are refused, image-only documents return an explicit no-text-layer result, and corrupt files are rejected. Parsing happens in this browser tab, so the PDF and the generated Markdown stay on your device.",
    benefits: [
      {
        title: "Reads only the embedded text",
        body: "Text comes from the PDF text layer that already exists in the file, so the tool has nothing to guess or invent and never performs OCR.",
      },
      {
        title: "Blank-line paragraphs from spacing",
        body: "Lines are grouped into blocks using the vertical gaps between them, and blocks are separated by a blank line so the output reads as paragraphs.",
      },
      {
        title: "Keeps the file on your device",
        body: "Parsing runs in the browser tab and the .md file is created locally, so a confidential document can be converted without an upload step.",
      },
    ],
    steps: [
      {
        title: "Open the PDF in this browser tab",
        body: "Use Open PDF or drop a .pdf file onto the panel. The file is read from your device and must be 25 MB or smaller and 500 pages or fewer, or it is refused before parsing.",
      },
      {
        title: "Read the extraction summary",
        body: "After parsing, check the page count, pages with text, total characters, and any warning such as a page that had no extractable text layer.",
      },
      {
        title: "Copy or download the Markdown",
        body: "Review the output pane, then use Copy Markdown or Download .md to move the plain paragraph text into your editor; the download name follows the source file.",
      },
      {
        title: "Tidy paragraphs by hand",
        body: "Because headings, lists, tables, and links are not inferred, add the Markdown syntax yourself where the plain paragraphs need structure before publishing.",
      },
    ],
    example: {
      input:
        "A two-page test PDF built with pdf-lib: page one draws PDF to Markdown at 18 pt, then First paragraph line one. and First paragraph line two. at 12 pt on consecutive baselines; page two draws Second page title and Second page body.",
      output:
        "PDF to Markdown\n\nFirst paragraph line one.\nFirst paragraph line two.\n\nSecond page title\n\nSecond page body.",
      explanation:
        "The engine keeps the two 12 pt lines in one paragraph with a single line break, inserts a blank line where the wider title gap appears, and joins page two with another blank line. The fixture asserts this exact string and a character count of 102, which counts each text line plus the line breaks between them, not the blank separators.",
    },
    useCases: [
      {
        title: "Documentation text capture",
        body: "Pull the prose out of an exported manual so it can be reformatted as Markdown, then add headings and links by hand where they belong.",
        audience: "technical writers",
      },
      {
        title: "Report paragraph extraction",
        body: "Recover quoted text from a text-based report PDF for a summary or a spreadsheet without retyping every paragraph.",
        audience: "analysts",
      },
      {
        title: "Plain-text comparison",
        body: "Get a plain copy of a born-digital PDF for a grep, a diff, or a translation pass where the original layout does not matter.",
        audience: "researchers",
      },
    ],
    limitations: [
      "Headings, lists, tables, links, and images are not detected; the output is plain paragraphs and any structure must be added by hand.",
      "Encrypted or password-protected PDFs are not opened, and corrupt or malformed files are rejected with an explicit error.",
      "Scanned or image-only pages contain no text layer, so an image-only file returns a no-text-layer result instead of OCR text.",
      "A file must be 25 MB or smaller and 500 pages or fewer; larger documents are refused before any page is parsed.",
    ],
    faqs: [
      {
        question: "Does this tool add headings or tables to the Markdown?",
        answer:
          "No. It assembles the text layer into paragraphs separated by blank lines. Headings, lists, tables, links, and images are not inferred, so add that syntax yourself after extraction.",
      },
      {
        question: "What happens when I open a scanned PDF?",
        answer:
          "A page with no embedded text produces nothing, and if the whole document is image-only the tool reports that no extractable text layer was found. OCR is not supported and no words are invented.",
      },
      {
        question: "Can it open a password-protected PDF?",
        answer:
          "Encrypted and password-protected files are refused with an explicit message. Remove the password with the document owner or a trusted tool, then open the decrypted copy in this tab.",
      },
      {
        question: "What limits apply to the PDF I open?",
        answer:
          "One PDF can be at most 25 MB and 500 pages. Files above either cap are stopped before parsing, so a very long or very large document must be split first.",
      },
      {
        question: "Where does the conversion run?",
        answer:
          "The PDF is parsed by pdf.js inside this browser tab, and the .md file is produced locally. The document and the generated text are not sent to ToolHub.",
      },
    ],
  },
  "pdf-page-toolkit": {
    primaryIntent:
      "preview, merge, reorder, rotate, and delete PDF pages and export one rebuilt document in the browser",
    introduction:
      "This toolkit changes which pages a PDF contains and what order they appear in, then writes one new document. Open as many as twenty PDFs, move individual pages up or down, rotate a page by 90, 180, or 270 degrees, delete pages you do not want, and check each result as a local thumbnail or in a larger reader dialog. Previews are rendered inside this browser tab with pdfjs at the current combined rotation so you can catch sideways pages and wrong order before building. Files are merged in the order you opened them, and the export is downloaded from the browser through a Blob URL. pdf-lib copies the pages on your device, encrypted PDFs are not opened, and some interactive features may not survive a rebuild.",
    benefits: [
      {
        title: "Merge in the order you opened",
        body: "Each opened file is appended in sequence, and pages are copied in the order shown, so you control the final page sequence before building the output.",
      },
      {
        title: "Whole-page operations only",
        body: "Move, rotate, and delete actions act on complete pages, which keeps the export an ordinary PDF instead of a rasterized or flattened copy.",
      },
      {
        title: "Rotation-aware local previews",
        body: "Every page row shows a small thumbnail rendered on-device, and Preview opens a larger reader dialog at the page's current rotation so orientation and order are easy to verify.",
      },
      {
        title: "Hard caps shown up front",
        body: "The workspace shows the twenty-file, 25 MB per-file, and 500 total-page limits as live counters so you can see when a set is close to a cap.",
      },
      {
        title: "Downloads straight to the device",
        body: "The built PDF is turned into a Blob and saved by the browser, so the new file is written locally without a server round trip.",
      },
    ],
    steps: [
      {
        title: "Open up to twenty PDFs",
        body: "Choose or drop .pdf files. Each file must be 25 MB or smaller, and the combined set must stay within 500 total pages or the open is refused.",
      },
      {
        title: "Move pages inside each file",
        body: "Use the up and down arrows on a page row to change its position within that file; the files themselves stay in the sequence you opened them.",
      },
      {
        title: "Rotate and delete pages",
        body: "Click rotate to add 90 degrees per click, reaching 90, 180, or 270, and use the trash button to drop pages that should not appear in the export.",
      },
      {
        title: "Preview a page before building",
        body: "Click any page thumbnail or press Preview to open the reader dialog on that page, then use the Previous and Next buttons or the Left and Right arrow keys (Up and Down also work) to step through pages in output order and verify rotated pages before building.",
      },
      {
        title: "Build and download one PDF",
        body: "Check the page count, order, and previews in the list, then press Build PDF. The rebuilt document is written with pdf-lib and downloaded with a generated file name.",
      },
    ],
    example: {
      input:
        "Two PDFs: the first has pages 201x401 and 202x402, and the second has pages 301x501, 302x502, and 303x503.",
      output:
        "One 5-page PDF whose page widths read 201, 202, 301, 302, 303 in that order.",
      explanation:
        "The merge test opens the first file then the second and copies every page in its displayed order. Reloading the output and reading each page width returns exactly 201, 202, 301, 302, 303, which proves the file order and page order were preserved.",
    },
    useCases: [
      {
        title: "Report packet assembly",
        body: "Combine a cover, body, and appendix into a single packet in the order the recipient expects, then download it once.",
        audience: "operations teams",
      },
      {
        title: "Outdated page removal",
        body: "Drop superseded or blank pages from a shared PDF and rebuild a clean copy before sending it to a client or a portal.",
        audience: "administrators",
      },
      {
        title: "Sideways scan repair",
        body: "Rotate landscape or upside-down pages into the correct orientation without installing a desktop PDF editor.",
        audience: "document handlers",
      },
    ],
    limitations: [
      "The toolkit works on whole pages only; it does not edit text, forms, annotations, or images inside a page.",
      "pdf-lib may not preserve form fields, interactive links, annotations, JavaScript, or attachments when pages are copied into the new PDF.",
      "Thumbnails and the reader dialog are rendered on-device with pdfjs at the current rotation; a preview helps you check orientation and order but does not let you edit page content.",
      "If pdfjs cannot render a page in this browser, the row shows Preview unavailable while reorder, rotate, delete, and build keep working.",
      "Merge accepts at most 20 files, each up to 25 MB, with 500 total pages; encrypted or password-protected PDFs are not opened.",
    ],
    faqs: [
      {
        question: "Does building the PDF upload my files?",
        answer:
          "No. The source PDFs and the rebuilt document are handled in this browser tab, and the download is created from a local Blob. No server receives the files during the build.",
      },
      {
        question: "Can I split a PDF into several files here?",
        answer:
          "Not directly. The tool builds one output PDF. To split a document, delete the pages you want to leave out of one copy, build it, then reopen the source and keep the other pages.",
      },
      {
        question: "How do page thumbnails and the reader preview work?",
        answer:
          "Each thumbnail is drawn on-device by pdfjs when its row scrolls into view, and clicking the thumbnail image, or pressing Preview, opens a larger fit-to-screen reader on that page. Inside the reader, the Left/Right or Up/Down arrow keys move to the previous or next page in output order. Both views follow the page's current combined rotation, and deleting or rotating a page updates its preview immediately.",
      },
      {
        question: "Will forms, links, or attachments be kept?",
        answer:
          "Possibly not. pdf-lib copies page content but may drop form fields, interactive links, annotations, JavaScript, and attachments. Check the downloaded file before relying on those features.",
      },
      {
        question: "What are the merge limits?",
        answer:
          "You can open up to 20 PDFs per working set, each at most 25 MB, and the combined page count must stay at or below 500. The live counters show the running totals.",
      },
      {
        question: "Which rotations can I apply?",
        answer:
          "Each rotate click adds 90 degrees to the page, so repeated clicks reach 90, 180, or 270. The applied angle is combined with any rotation already present in the source page, and the thumbnail and reader preview show that final angle.",
      },
    ],
  },
  "html-table-extractor": {
    primaryIntent:
      "extract every top-level HTML table with DOMParser only and export one chosen table as CSV, Markdown, or JSON entirely in the browser",
    introduction:
      "Paste an HTML document or open a saved .html file and the workspace parses it with DOMParser into an inert document, lists every top-level table in document order, and lets you export one table as CSV, Markdown, or JSON. Because the markup is never rendered, scripts cannot execute, remote images and stylesheets are never fetched, and nothing leaves this browser tab. A switch controls whether the first row is a header, colspan and rowspan cells expand into a rectangular grid with empty continuation slots, and caps of 2 MB, 2,000 rows, 100 columns, and 200,000 cells produce explicit truncation warnings instead of silent loss. Nested tables are not double-counted, a document with no table elements reports an explicit no-tables state, and the tool does not fetch URLs or sanitize HTML for display.",
    benefits: [
      {
        title: "DOMParser-only parsing boundary",
        body: "The input string is handed to DOMParser and never inserted into the page. Scripts stay inert, styles and images are not loaded, and no fetch or XHR call is made while tables are collected.",
      },
      {
        title: "One selected table, three export shapes",
        body: "A selector lists each top-level table with its kept row and column counts. The chosen table serializes to RFC 4180 CSV with CRLF endings, a padded Markdown pipe table, or pretty-printed JSON as objects or string arrays.",
      },
      {
        title: "Span expansion with visible heuristics",
        body: "colspan and rowspan attributes expand into a rectangular grid, filling continuation slots with empty strings and clamping oversized spans. Short rows are padded, wider rows widen the grid, and nested tables are excluded from the top-level list with a warning.",
      },
      {
        title: "Caps and warnings stated before extraction",
        body: "The workspace announces its 2 MB HTML input cap and the 2,000-row, 100-column, and 200,000-cell table caps before you extract, then reports exact true versus kept totals whenever truncation or span capping occurs.",
      },
    ],
    steps: [
      {
        title: "Paste markup or open a local HTML file",
        body: "Type or paste HTML into the monospace input area, or use Open file to read a local .html or .htm file up to 2 MB through the browser file reader; the source stays in page memory.",
      },
      {
        title: "Run the DOMParser extraction",
        body: "Press Extract tables to parse the document once. The tool waits for that action rather than re-parsing on every keystroke, which keeps large pasted documents responsive while you edit.",
      },
      {
        title: "Select the top-level table to export",
        body: "Choose from the table selector, which labels each entry such as Table 1 of 3 and shows kept rows x columns plus truncated badges when a cap cut the table down.",
      },
      {
        title: "Set the header switch and output format",
        body: "Keep First row is header on to treat row one as column names, or switch it off to keep every row as data; then pick CSV, Markdown, or JSON and the output reformats without reparsing.",
      },
      {
        title: "Check warnings and truncation counts",
        body: "Read the warnings panel for nested tables, expanded spans, padded or widened rows, and caps. Each truncation warning names the true totals against kept totals so a partial export is never mistaken for complete.",
      },
      {
        title: "Copy or download the formatted result",
        body: "Use Copy to put the selected format on the clipboard, or Download to save table-1.csv, table-1.md, or table-1.json built from a local Blob with the matching MIME type.",
      },
    ],
    example: {
      input:
        "<table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>98</td></tr></table>",
      output: "Name,Score\r\nAda,98",
      explanation:
        "CSV output with First row is header on. The engine test suite asserts this exact input and output: the header row becomes the first CSV record and the data row is the second, joined by CRLF line endings. Switching to Markdown yields a pipe table and JSON yields one object keyed by Name and Score.",
    },
    useCases: [
      {
        title: "Rescue data from saved HTML reports",
        body: "Pull pricing, invoice, or analytics tables out of archived HTML exports into spreadsheets without retyping rows or installing a scraping library.",
        audience: "data analysts and finance staff",
      },
      {
        title: "Turn documentation tables into Markdown",
        body: "Convert a reference matrix from vendor HTML into a pipe table with generated headers when the source omitted a header row, ready to commit to a README or wiki.",
        audience: "technical writers and maintainers",
      },
      {
        title: "Build fixtures from HTML snippets",
        body: "Extract a table from a test page as pretty-printed JSON objects to inspect column names or seed a parser test without running a browser automation stack.",
        audience: "software and QA engineers",
      },
    ],
    limitations: [
      "Only table, tr, th, and td markup is read; grids built from div elements, CSS layout, or canvas have no table structure to extract.",
      "Merged cells are flattened heuristically: colspan and rowspan become empty continuation slots, and spans above 1000 or past the last row are clamped with a warning.",
      "Caps stop at 2 MB of HTML and 200,000 total cells, with at most 2,000 rows or 100 columns kept per table; anything omitted is reported in warnings rather than exported.",
      "HTML is parsed with the browser's DOMParser as an inert document, so content generated later by JavaScript, network calls, or URL fetching is never present.",
      "Output keeps normalized cell text as strings only; numeric types, dates, formulas, and HTML formatting are not reconstructed from the source markup.",
    ],
    faqs: [
      {
        question: "Will scripts or event handlers inside the pasted HTML run while extracting tables?",
        answer:
          "No. DOMParser creates an inert document that is never attached to the page or rendered, so script tags, inline handlers, frames, and remote assets stay inactive; table cells only contribute plain text.",
      },
      {
        question: "What happens when the pasted document contains no table elements?",
        answer:
          "The tool reports an explicit no-tables state saying that no table elements were found. It does not return an empty success result, so you can distinguish a document without tables from a table that had zero rows.",
      },
      {
        question: "How are nested tables and merged cells handled during extraction?",
        answer:
          "A table inside another table is excluded from the top-level list and reported in a warning instead of being counted twice. colspan and rowspan cells expand into a rectangular grid with empty continuation cells, and oversized spans are clamped.",
      },
      {
        question: "Which output formats are available and how does the header toggle change them?",
        answer:
          "CSV follows RFC 4180 quoting with CRLF records, Markdown emits a pipe table, and JSON pretty-prints objects keyed by header names. With the header toggle off, Markdown uses Column 1..N headers and JSON returns arrays of strings.",
      },
      {
        question: "Does the extractor fetch linked pages or sanitize HTML for safe display?",
        answer:
          "Neither. It parses the supplied string only, never follows links or requests URLs, and never renders the markup, so there is no display pipeline to sanitize; the export is plain text derived from table cells.",
      },
      {
        question: "What are the size limits and what happens when a table exceeds them?",
        answer:
          "Input above 2 MB is rejected before parsing. Tables beyond 2,000 rows, 100 columns, or 200,000 cells keep the leading rows and columns, mark truncated badges, and warn with the true row, column, and cell totals.",
      },
    ],
  },
  "yaml-json": {
    primaryIntent:
      "translate configuration between YAML and JSON in the browser with explicit document selection, YAML 1.2 scalar rules, and named safety limits",
    introduction:
      "Convert configuration files between YAML and JSON without sending either format anywhere: parsing, conversion, and formatting all run in your browser. Paste text or open a local .yaml, .yml, or .json file, switch between YAML to JSON and JSON to YAML, then press Convert. The workspace returns two-space JSON or YAML written by the yaml package, reports syntax errors with a line, column, and byte range, and lists warnings when non-finite numbers become null. Multi-document YAML is never merged or guessed at: you pick the document explicitly, and input above 2 MB is rejected before parsing.",
    benefits: [
      {
        title: "One workspace for both conversion directions",
        body: "Switch the direction toggle between YAML to JSON and JSON to YAML while the monospace source and output panes stay side by side for quick comparison.",
      },
      {
        title: "Explicit picker for multi-document YAML streams",
        body: "When a stream contains two or more documents, the tool returns the count and waits for you to choose Document N of M instead of silently converting only the first one.",
      },
      {
        title: "YAML 1.2 core typing stated before you convert",
        body: "The interface notes that yes, no, on, and off stay strings, octal 0o17 becomes 15, timestamps stay strings, and merge keys are not applied by the core schema.",
      },
      {
        title: "Positioned errors and explicit safety limits",
        body: "Bad YAML or JSON returns a parse error with one-based line, column, and range when available, while the 2 MB input cap and a 100-alias expansion cap stop oversized or hostile input early.",
      },
    ],
    steps: [
      {
        title: "Pick the conversion direction tab",
        body: "Choose YAML to JSON or JSON to YAML so the input label, file picker, output extension, and download MIME type match the format you are working with.",
      },
      {
        title: "Paste text or open a local configuration file",
        body: "Type in the monospace input box or use Open file to read a local .yaml, .yml, or .json file; files above 2 MB are refused before any text is parsed.",
      },
      {
        title: "Press Convert and review errors or warnings",
        body: "Click Convert to parse in the browser. Syntax failures show the message with line and column, and successful YAML to JSON conversions list warnings such as non-finite numbers written as null.",
      },
      {
        title: "Choose a YAML document when several are present",
        body: "If the stream holds multiple documents, select one from the Document N of M picker; the converter re-runs for that index and adds a warning naming the selected document.",
      },
      {
        title: "Copy or download the converted output",
        body: "Inspect the read-only output pane, then use Copy or Download to save converted.json with application/json or converted.yaml with text/yaml depending on the active direction.",
      },
    ],
    example: {
      input: "service: toolhub\nports:\n  - 3211\nenabled: true\nlabel: yes\noctal: 0o17",
      output: "{\n  \"service\": \"toolhub\",\n  \"ports\": [\n    3211\n  ],\n  \"enabled\": true,\n  \"label\": \"yes\",\n  \"octal\": 15\n}",
      explanation:
        "The mapping becomes a JSON object with two-space indentation, the sequence becomes an array, and YAML 1.2 core typing keeps label as the string yes while reading 0o17 as octal 15 and enabled as a boolean.",
    },
    useCases: [
      {
        title: "Turning Compose or Kubernetes fragments into JSON",
        body: "Paste a deployment YAML fragment and copy the JSON object into an API request, test harness, or policy check without round-tripping through a server.",
        audience: "platform engineers",
      },
      {
        title: "Producing JSON fixtures from documented YAML samples",
        body: "Convert a YAML example from a README into a formatted JSON fixture so application tests and documentation can share one source of truth.",
        audience: "application developers",
      },
      {
        title: "Inspecting where a YAML stream splits documents",
        body: "Check the document count for a stream that uses triple-dash separators, then select each document in turn to see its exact JSON representation.",
        audience: "data and release engineers",
      },
    ],
    limitations: [
      "Input larger than 2 MB is rejected before parsing, so very large manifests must be split before conversion.",
      "Merge keys (<<) are not applied under the YAML 1.2 core schema used here; an alias value stays under a literal << key in the JSON output.",
      "YAML comments, tags, and original formatting are not preserved when converting to JSON and back.",
      "YAML 1.2 core typing keeps yes, no, on, and off as strings, so YAML 1.1 parsers may read converted output differently.",
      "Alias expansion is capped at 100 aliases; inputs that exceed the cap stop with an alias-limit error rather than producing partial output.",
    ],
    faqs: [
      {
        question: "How do I choose one document from a multi-document YAML stream?",
        answer:
          "The first conversion returns a multiple-documents state with the total count rather than picking the first document. A Document N of M select appears, and choosing an entry re-runs the conversion with that zero-based index and shows which document was converted.",
      },
      {
        question: "Why does an unquoted yes stay a string in the JSON output?",
        answer:
          "The parser uses the YAML 1.2 core schema, where only true and false resolve to booleans. Unquoted yes, no, on, and off remain strings, 0o17 is read as octal 15, and timestamp-like values such as 2024-01-02 stay strings.",
      },
      {
        question: "What happens to .inf, -.inf, and .nan values during YAML to JSON conversion?",
        answer:
          "JSON has no syntax for Infinity or NaN, so those numbers are written as null and the result includes a warning that names how many non-finite numbers were replaced. The replacement is reported rather than hidden, and finite numbers are untouched.",
      },
      {
        question: "Are anchors and aliases resolved, and is there an alias limit?",
        answer:
          "Anchors and aliases are resolved as the selected document is converted. Expansion is capped at 100 aliases by default, and input that exceeds the cap returns an alias-limit error instead of expanding repeatedly and exhausting the browser. Merge keys are not applied.",
      },
      {
        question: "Can I convert JSON that contains comments or trailing commas?",
        answer:
          "No. The JSON to YAML direction uses strict JSON parsing, so comments, trailing commas, and unquoted keys produce a parse error with a line, column, and range when available. Remove the non-standard syntax or start from YAML if you need comments.",
      },
      {
        question: "Does any part of my configuration leave the browser tab?",
        answer:
          "No. Parsing, conversion, formatting, and warnings run entirely in your browser with no network requests and no logging. The manifest declares on-device processing, nothing is sent to ToolHub or another provider, and converted text exists only in the page until you copy or download it.",
      },
    ],
  },
  "json-diff": {
    primaryIntent:
      "spot structural additions, removals, changed values, and type changes between two JSON documents without sending either payload off the machine",
    introduction:
      "Load an original and a modified JSON document and the diff engine walks both structures, ignoring the order of object keys while keeping array positions significant. Each finding appears under its JSONPath-style location, tagged added, removed, changed, or type-changed, with before and after values beside it. Counts for each category summarize the result, and a clean JSON report can be copied or downloaded. Parsing and comparison are local to the browser tab, with no upload path.",
    benefits: [
      {
        title: "Key order does not create false diffs",
        body: "Objects are matched by property name, so reordering keys in one version leaves the comparison equal while real additions, removals, or value edits still surface.",
      },
      {
        title: "Strict type distinction",
        body: "A numeric 1 and the string \"1\" are reported as type-changed rather than equal, and a key holding null is kept distinct from a missing key.",
      },
      {
        title: "Bounded comparison safeguards",
        body: "Each input is capped at 2 MB, output stops at 5,000 changes with a warning, and comparisons past nesting depth 200 collapse to one change per differing subtree.",
      },
      {
        title: "Portable JSON report",
        body: "Copy or download a structured report containing equal, counts, truncated, warnings, and the path-addressed change list for tickets or change reviews.",
      },
    ],
    steps: [
      {
        title: "Supply the baseline and updated payloads",
        body: "Paste JSON into the Original and Modified boxes, or open a .json file in either pane; both sides must parse as strict JSON before comparison starts.",
      },
      {
        title: "Run Compare on the two documents",
        body: "Press Compare to parse both sides and walk them; the engine checks the left side first, then the right, reporting empty, oversized, or malformed input by side.",
      },
      {
        title: "Read the per-kind summary badges",
        body: "Check Added, Removed, Changed, and Type changed counts, or the Identical badge when the documents match, along with any amber warnings.",
      },
      {
        title: "Inspect path-addressed change rows",
        body: "Review each row for its JSONPath, change kind, and before and after previews; non-identifier keys switch to bracket notation such as $[\"with space\"].",
      },
      {
        title: "Swap sides to invert the direction",
        body: "Press Swap to exchange Original and Modified and recompute the current diff so additions and removals read from the opposite perspective.",
      },
      {
        title: "Copy or download the diff report",
        body: "Use Copy report JSON or Download .json to take the structured result into a review ticket, changelog, or automated check.",
      },
    ],
    example: {
      input: "Original: {\"keep\": 1, \"gone\": true, \"change\": \"a\", \"type\": 1}\nModified: {\"keep\": 1, \"new\": [1], \"change\": \"b\", \"type\": \"1\"}",
      output: "$.gone removed: true -> (missing)\n$.change changed: \"a\" -> \"b\"\n$.type type-changed: 1 -> \"1\"\n$.new added: (missing) -> [1]",
      explanation:
        "The engine test 'reports added, removed, changed and type-changed values with exact paths' asserts this exact change order and values, plus counts of one added, one removed, one changed, one typeChanged, equal false, and no truncation.",
    },
    useCases: [
      {
        title: "Auditing staging versus production payloads",
        body: "Compare two captured API responses to enumerate only the fields that differ before approving a deploy or writing a migration note.",
        audience: "backend engineers",
      },
      {
        title: "Watching configuration drift",
        body: "Diff exported settings JSON from two environments to inventory changed flags, limits, or URLs without pasting secrets into a chat window.",
        audience: "platform and SRE teams",
      },
      {
        title: "Checking fixture edits",
        body: "Confirm a modified test fixture changed only at the intended JSON paths and value types before committing the update.",
        audience: "QA and test engineers",
      },
    ],
    limitations: [
      "Each side is limited to 2 MB of UTF-8 text, comparison output stops after 5,000 changes with a truncation warning, and nesting past 200 levels collapses to one change per differing subtree.",
      "Arrays compare index by index, so inserting an element can cascade into changes at every following position; the tool does not align or reorder arrays.",
      "Both inputs must be strict JSON; comments, trailing commas, and relaxed syntax produce a parse error naming the side, line, and column.",
      "The result is a read-only diff report: it does not merge documents, generate patches, or apply edits.",
      "Duplicate object keys are already collapsed by JSON.parse before comparison, so only the last occurrence of a repeated key is compared.",
    ],
    faqs: [
      {
        question: "Does the diff care if object keys arrive in a different order?",
        answer:
          "No. Objects are compared by member name, so two documents with identical keys and values but a different ordering are reported as equal, while actual member edits remain visible.",
      },
      {
        question: "How does the tool treat the number 1 versus the string \"1\"?",
        answer:
          "They are different JSON types, so the path is marked type-changed with the number on the before side and the string on the after side instead of being treated as a text match.",
      },
      {
        question: "What happens when a JSON key contains dots, spaces, or quotes?",
        answer:
          "Identifier-style keys use dot notation, and any other key switches to a quoted bracket segment, so paths such as $[\"a.b\"] or $[\"with space\"] remain unambiguous.",
      },
      {
        question: "Are partial results shown when one document fails to parse?",
        answer:
          "No. The engine validates the left input before the right one and returns a parse-error result naming the side, line, column, and message; no change list is produced for malformed input.",
      },
      {
        question: "Can I compare very large JSON exports here?",
        answer:
          "Each document must stay within the 2 MB UTF-8 cap. Larger exports need to be sliced or checked with a local command-line diff tool; the browser returns a too-large result before parsing.",
      },
    ],
  },  "jsonpath-tester": {
    primaryIntent:
      "probe nested JSON with JSONPath queries and inspect every match path and value using a safe expression evaluator on the device",
    introduction:
      "Evaluate JSONPath queries against a pasted or opened JSON document and see every hit with its canonical path and value. The expression runs through jsonpath-plus with eval set to safe, so filter and dynamic segments use an AST-driven subset of comparisons, boolean logic, member access, literals, and basic arithmetic rather than native JavaScript. Results are capped at 200 displayed matches while the true total is reported, and JSON input stops at 2 MB. All parsing and evaluation happen inside the browser tab.",
    benefits: [
      {
        title: "Safe filter expressions",
        body: "Filters such as [?(...)] and dynamic segments run through the safe evaluator subset, so comparisons and boolean logic work without native eval or Function on your text.",
      },
      {
        title: "Matches paired with exact paths",
        body: "Each result shows its value with a normalized path such as $['store']['book'][0]['author'], making it clear which node produced the hit.",
      },
      {
        title: "Honest match accounting",
        body: "When a query matches more than 200 nodes, the pane lists the first 200 and warns with the exact total so truncation is never silent.",
      },
      {
        title: "Syntax errors separated from empty results",
        body: "A malformed expression or broken JSON returns an error with position details, while a valid query with no hits returns success with zero matches.",
      },
    ],
    steps: [
      {
        title: "Paste or open the JSON to inspect",
        body: "Place a document in the JSON input box, use Open .json file, or press Load sample to start from the bookstore example.",
      },
      {
        title: "Enter a root-anchored JSONPath expression",
        body: "Type a path beginning with $ into the JSONPath expression field; dot and bracket properties, stars, recursive descent, slices, unions, and filters are available.",
      },
      {
        title: "Run Evaluate or press Enter",
        body: "Select Evaluate to parse the JSON and resolve the query through jsonpath-plus in safe mode; malformed syntax reports an invalid-expression error.",
      },
      {
        title: "Read result cards and path labels",
        body: "Each match card shows its path and pretty-printed value; the heading reports the full match count or how many of the total are displayed.",
      },
      {
        title: "Copy or download the results JSON",
        body: "Use Copy results JSON or Download .json to capture the expression, counts, warnings, and match array as a replayable artifact.",
      },
      {
        title: "Check the supported-syntax note for limits",
        body: "Review the on-page syntax summary for the safe evaluator subset, and remember unsupported constructs fail instead of partially evaluating.",
      },
    ],
    example: {
      input: "{\"store\":{\"book\":[{\"category\":\"reference\",\"author\":\"Nigel Rees\",\"title\":\"Sayings of the Century\",\"price\":8.95},{\"category\":\"fiction\",\"author\":\"Evelyn Waugh\",\"title\":\"Sword of Honour\",\"price\":12.99},{\"category\":\"fiction\",\"author\":\"Herman Melville\",\"title\":\"Moby Dick\",\"isbn\":\"0-553-21311-3\",\"price\":8.99},{\"category\":\"fiction\",\"author\":\"J. R. R. Tolkien\",\"title\":\"The Lord of the Rings\",\"isbn\":\"0-395-19395-8\",\"price\":22.99}],\"bicycle\":{\"color\":\"red\",\"price\":19.95}}}\nExpression: $.store.book[*].author",
      output: "$['store']['book'][0]['author'] = \"Nigel Rees\"\n$['store']['book'][1]['author'] = \"Evelyn Waugh\"\n$['store']['book'][2]['author'] = \"Herman Melville\"\n$['store']['book'][3]['author'] = \"J. R. R. Tolkien\"",
      explanation:
        "The engine test 'evaluates $.store.book[*].author with exact paths and values' asserts these four paths and values in order, with totalMatches 4, shownMatches 4, truncated false, and no warnings.",
    },
    useCases: [
      {
        title: "Prototype selectors before coding",
        body: "Try candidate JSONPath expressions against a real response and confirm the returned paths before embedding the query in an API integration or script.",
        audience: "backend and integration developers",
      },
      {
        title: "Extract fields from large fixtures",
        body: "Pull a precise list of titles, IDs, or flags from a JSON fixture and export the match JSON for a QA report or spreadsheet.",
        audience: "QA analysts",
      },
      {
        title: "Test recursive and filtered queries",
        body: "Experiment with recursive descent, wildcards, and comparison filters to understand exactly which nested nodes a selector includes.",
        audience: "data engineers",
      },
    ],
    limitations: [
      "JSON input is capped at 2 MB and results display at most 200 matches; the true total is still reported, so very large result sets require narrowing the selector to inspect further.",
      "Filter and dynamic expressions stay inside the jsonpath-plus safe evaluator subset; arbitrary JavaScript, constructor tricks, and constructs outside that grammar are rejected as invalid expressions.",
      "The query must start with $, and the pre-check rejects blank expressions, unbalanced brackets or parentheses, unterminated strings, and a trailing dot before evaluation.",
      "Documents parse with standard JSON.parse, so duplicate object keys collapse before querying and the evaluator has no access to raw JSON text.",
      "No remote document fetching occurs; the JSON must be pasted or opened from a local file.",
    ],
    faqs: [
      {
        question: "How do filters run without executing arbitrary JavaScript?",
        answer:
          "The tool calls jsonpath-plus with eval set to safe, routing filter text through an AST-based evaluator supporting comparisons, boolean operators, member access, literals, and simple arithmetic; constructor-based code attempts are rejected.",
      },
      {
        question: "What does a warning such as Showing first 200 of 250 matches mean?",
        answer:
          "The query produced more matches than the 200-row display cap, so only the first 200 are rendered while the result's totalMatches field keeps the full count. Refine the path to inspect the rest.",
      },
      {
        question: "Can a valid expression return zero results without being an error?",
        answer:
          "Yes. Zero matches is a success result with an empty matches array and totalMatches 0; syntax problems instead return invalid-expression and JSON problems report parse-error with line and column.",
      },
      {
        question: "Does the tester fetch remote JSON or call a backend?",
        answer:
          "No. JSON parsing and JSONPath evaluation happen in the page; you paste the document or load a local .json file, and the expression, matches, and warnings stay in browser memory.",
      },
      {
        question: "Which path syntax is available for properties and arrays?",
        answer:
          "Root $, dot and bracket properties, array indexes including negative ones, slices, wildcard star, unions, recursive descent, parent, property names, type selectors, and filter or dynamic segments within the safe subset are supported.",
      },
    ],
  },  "json-schema-mock": {
    primaryIntent:
      "build deterministic seeded mock JSON from a pasted schema for fixtures and prototypes, resolving local references and warning about unsupported keywords",
    introduction:
      "Feed a JSON Schema into the generator and receive a formatted mock document produced from a seeded pseudo-random stream, so the same schema and seed text reproduce the same output. The generator covers common keywords including object properties, required keys, arrays, enums, consts, numeric bounds, string formats, and composition, while warning about unsupported keywords and unenforced patterns. Schema text is limited to 512 KB, local $ref targets resolve inside the document, and remote references are never fetched. Generation runs entirely in the browser.",
    benefits: [
      {
        title: "Repeatable fixtures from a text seed",
        body: "Seeded output is identical for the same schema and non-blank seed string, so tests and documentation samples stay stable; changing the seed yields different values.",
      },
      {
        title: "Readable warnings for gaps",
        body: "The tool reports ignored keywords, unenforced patterns, a required property absent from properties, or a $ref that cannot resolve instead of pretending full compliance.",
      },
      {
        title: "Local references and composition",
        body: "Local $ref pointers, definitions or $defs, allOf merges, and first-variant oneOf or anyOf are handled without contacting any remote schema URL.",
      },
      {
        title: "Bounded generation inside the tab",
        body: "Schemas over 512 KB are rejected, recursion stops at repeated refs, and generation halts at 20 levels, 10,000 nodes, or 100 items per array with warnings.",
      },
    ],
    steps: [
      {
        title: "Paste the schema and choose a seed",
        body: "Place a JSON Schema object or boolean in the editor, set the Seed box, and leave Include optional properties on if optional members should appear.",
      },
      {
        title: "Select Generate to build the mock",
        body: "Press Generate; the engine parses strict JSON, resolves local references, and emits pretty-printed JSON with the resolved seed and node count displayed.",
      },
      {
        title: "Review warnings before using the fixture",
        body: "Check the Warnings list for ignored keywords, unenforced pattern constraints, capped lengths, unresolved refs, or required properties missing from properties.",
      },
      {
        title: "Tune bounds, formats, or seed inputs",
        body: "Adjust supported keywords such as minimum, maximum, minItems, maxItems, enum, const, or format to shape values, then regenerate with a new seed when variety is needed.",
      },
      {
        title: "Export the generated JSON",
        body: "Copy the mock or download mock.json for a test fixture, seed script, or documentation snippet.",
      },
    ],
    example: {
      input: "{\"type\": \"string\", \"enum\": [\"only-member\"]}",
      output: "\"only-member\"",
      explanation:
        "The engine test 'returns a single-member enum exactly' asserts that this schema generates the value \"only-member\"; the output pane prints that value as compact pretty JSON.",
    },
    useCases: [
      {
        title: "Fixtures without live services",
        body: "Generate payload shapes that follow a contract schema for handler tests, demos, or local development when no staging API is available.",
        audience: "application developers",
      },
      {
        title: "Sample bodies for documentation",
        body: "Produce deterministic request or response examples from a component schema and paste the JSON into a README or API reference.",
        audience: "technical writers",
      },
      {
        title: "Exercising edge constraints",
        body: "Run several seeds against minimum, maximum, enum, and array-size rules to inspect the range of values before writing validation tests.",
        audience: "QA engineers",
      },
    ],
    limitations: [
      "The generator covers a documented keyword subset and reports other keywords, such as not, if, patternProperties, contains, and prefixItems, as ignored warnings; it is not a JSON Schema validator.",
      "pattern is never enforced, so generated strings may not match a regular expression, and output can fail a separate validator on constraints the engine does not model.",
      "Only local $ref targets inside the pasted schema are resolved; remote URLs are not fetched, recursive refs stop with a warning, and unresolved refs generate null.",
      "Generation is capped at 512 KB of schema text, depth 20, 10,000 nodes, and 100 array items, after which remaining values become null with a warning; boolean schema false also yields null with a warning.",
      "Values are synthetic samples and may not satisfy external business rules, formats beyond email, date, date-time, uri, uuid, and ipv4, or custom vocabularies; validate before relying on them.",
    ],
    faqs: [
      {
        question: "What makes the generated mock JSON deterministic?",
        answer:
          "A seed string is hashed and fed into a small deterministic PRNG, so the same schema text and seed reproduce the same values; a blank seed falls back to the default seed toolhub-demo.",
      },
      {
        question: "Why did a warning say pattern is not enforced?",
        answer:
          "The engine does not compile or apply regular expressions, so it emits a warning and generates ordinary strings that may not match the pattern; check the output separately if pattern compliance matters.",
      },
      {
        question: "Can $ref point to an external schema URL?",
        answer:
          "No. Only JSON pointers beginning with # inside the pasted schema, such as #/definitions/User or #/$defs/Tag, resolve; external targets produce an unsupported warning and null.",
      },
      {
        question: "What do the depth, node, and array limits mean?",
        answer:
          "Schemas are capped at 512 KB with maximum depth 20, 10,000 generated nodes, and 100 items per array. Hitting a bound returns null for remaining values and adds a warning to the result.",
      },
      {
        question: "Is the mock output guaranteed to validate against the schema?",
        answer:
          "No guarantee. The generator models its supported subset only, warns about ignored keywords and unenforced patterns, and does not act as a validator; run a validator if conformance must be proven.",
      },
    ],
  },  "timezone-converter": {
    primaryIntent:
      "translate a wall-clock date and time across IANA zones and scan a shared working-hours window for overlap, all on the device",
    introduction:
      "Pick a base date, 24-hour time, and IANA zone, then list additional zones to see the same instant rendered as local date, local time, weekday, offset label, and day delta relative to the base. The converter uses the browser's Intl timezone database and applies deterministic daylight-saving rules, warning when the base time falls in a spring-forward gap or a fall-back overlap. A working-hours panel scans the chosen UTC day in 30- or 60-minute steps to show slots where every selected zone sits inside one shared local hour window. Calculations stay in the page.",
    benefits: [
      {
        title: "One instant across many zones",
        body: "Each compared zone gets a card with local date, local time, weekday, GMT-style offset, abbreviation when available, and a Today, Yesterday, or Tomorrow badge relative to the base zone.",
      },
      {
        title: "Deterministic daylight-saving handling",
        body: "Nonexistent spring-forward times shift forward by the gap length, ambiguous fall-back times choose the earlier occurrence, and the base conversion surfaces a warning when either case applies.",
      },
      {
        title: "Shared-window overlap scan",
        body: "Choose a start and end hour and a 30- or 60-minute step to list UTC slots where all compared zones fall inside the same local working-hours window.",
      },
      {
        title: "Fractional offsets handled",
        body: "Zones with 30- and 45-minute offsets, such as Asia/Kolkata and Asia/Kathmandu, render their exact GMT+05:30 or GMT+05:45 labels and local minutes.",
      },
    ],
    steps: [
      {
        title: "Set the base date, time, and zone",
        body: "Enter the date as YYYY-MM-DD, a 24-hour HH:mm time, and an IANA identifier in Base timezone, or use the Use UTC or Use local shortcuts.",
      },
      {
        title: "Add up to eight comparison zones",
        body: "Type a zone such as Asia/Tokyo into the add field, pick from the datalist, and press Add zone; up to eight additional unique zones can be compared.",
      },
      {
        title: "Inspect each converted zone card",
        body: "Review local date and time, weekday, GMT offset, and day-delta badge; the UTC instant shown above the cards anchors the whole conversion.",
      },
      {
        title: "Read any DST warnings for the base time",
        body: "If the base wall time is nonexistent or ambiguous, read the amber notice explaining the shift or earlier-occurrence choice before trusting the displayed instant.",
      },
      {
        title: "Define the shared working-hours window",
        body: "Set Window start and Window end as whole hours from 0 to 24 with start before end, then choose a 30- or 60-minute Slot step.",
      },
      {
        title: "Review overlap slots and copy what you need",
        body: "The overlap panel lists matching UTC slots with labels and ISO timestamps; use Copy on a card or slot to take the result into a scheduling note.",
      },
    ],
    example: {
      input: "Base date: 2026-01-15\nBase time: 12:00\nBase timezone: UTC\nCompared zones: America/New_York, Asia/Kolkata",
      output: "UTC: 2026-01-15 12:00 GMT+00:00\nAmerica/New_York: 2026-01-15 07:00 GMT-05:00\nAsia/Kolkata: 2026-01-15 17:30 GMT+05:30",
      explanation:
        "The engine tests 'formats local date and time for each zone' and 'reports exact offset minutes and GMT-style offset labels' assert these local dates, times, and GMT-style labels for the instant 2026-01-15T12:00:00Z.",
    },
    useCases: [
      {
        title: "Finding a meeting slot across regions",
        body: "Add the participants' IANA zones and scan 30- or 60-minute UTC slots inside the shared 09:00-17:00 local window to pick a time that works for everyone.",
        audience: "engineering managers and coordinators",
      },
      {
        title: "Checking deployment windows",
        body: "Convert a maintenance start time into each support region's local clock and day so on-call teams know when a release lands.",
        audience: "release and SRE teams",
      },
      {
        title: "Planning support handoffs",
        body: "Compare overlap slots for regional desks to see which UTC hours fall inside every team's working day before writing a coverage rota.",
        audience: "customer operations leads",
      },
      {
        title: "Interpreting DST edge times",
        body: "Check what happens to a scheduled local time in a zone on a daylight-saving transition day before sending calendar invites.",
        audience: "operations staff",
      },
    ],
    limitations: [
      "Offsets come from the browser's Intl timezone database, so historical or future rule changes depend on the runtime version and can differ between browsers or operating systems.",
      "The overlap scan uses one shared working-hours window for every selected zone, not per-zone windows, and tests only fixed 30- or 60-minute UTC slots across the chosen UTC day; it ignores holidays and on-call rules.",
      "Daylight-saving gaps shift a nonexistent base time forward by the gap length, and fall-back overlaps resolve to the earlier occurrence; warnings appear only for the base zone's wall time, not for every compared zone.",
      "Up to eight additional zones can be added beside the base zone, and the tool converts a single date and time rather than recurring events or calendar invitations.",
      "Input dates must be real YYYY-MM-DD calendar dates and times HH:mm; dates such as 2026-02-30 or unknown zone identifiers are rejected with an error.",
    ],
    faqs: [
      {
        question: "What happens when I enter a local time that does not exist because of spring forward?",
        answer:
          "The converter moves it forward by the length of the gap. For example, 02:30 on 2026-03-08 in America/New_York becomes 03:30 at GMT-04:00 and returns a nonexistent warning.",
      },
      {
        question: "Which occurrence is chosen for an ambiguous fall-back time?",
        answer:
          "The earlier occurrence before the clock change. 01:30 on 2026-11-01 in America/New_York resolves to 05:30 UTC at GMT-04:00 with an ambiguous warning, matching the engine test suite.",
      },
      {
        question: "How is the working-hours overlap computed?",
        answer:
          "The engine walks the selected UTC day from 00:00 in fixed 30- or 60-minute steps and keeps each slot where every compared zone's local clock is at or after the start hour and before the end hour; one window applies to all zones.",
      },
      {
        question: "Can each timezone have its own working hours?",
        answer:
          "No. One shared start and end hour applies to every selected zone, and the result is a list of UTC slots on the base date; per-zone schedules and holiday calendars are not modeled.",
      },
      {
        question: "How many zones can I compare at once?",
        answer:
          "The base zone plus up to eight additional unique zones. The base zone is always the first row, duplicate additions are rejected, and each additional zone appears once in the list and overlap scan.",
      },
      {
        question: "Is my schedule or timezone choice sent anywhere?",
        answer:
          "No. Conversion and overlap calculations run in the page with the Intl API; the date, time, zone identifiers, and window settings stay in browser memory and are not uploaded.",
      },
    ],
  },  "file-hash-verifier": {
    primaryIntent:
      "verify a local file's checksum by hashing it in-browser with Web Crypto SHA-256, SHA-512, or SHA-1 and comparing it against pasted hex",
    introduction:
      "Choose or drop a local file, enable SHA-256, SHA-512, or SHA-1, and compute its digest with the browser's Web Crypto API. Paste an expected checksum and the verifier normalizes case, whitespace, and optional sha256:, sha512:, sha1:, or 0x prefixes before reporting match, mismatch, invalid input, or empty expected value. The entire file is read into memory at once and capped at 100 MB, with no streaming path. File bytes and expected values remain on the device, and hashing requires a secure browser context where crypto.subtle exists.",
    benefits: [
      {
        title: "Whole-file digests computed locally",
        body: "Web Crypto hashes the selected bytes inside the tab, producing lowercase hex and optional Base64 for each enabled algorithm with no network request.",
      },
      {
        title: "Flexible checksum pasting",
        body: "Expected values are lowercased, trimmed, stripped of internal whitespace and common algorithm prefixes, then compared as plain hex, so copy-paste formatting rarely causes a false mismatch.",
      },
      {
        title: "Match checked across enabled algorithms",
        body: "A pasted checksum is compared with each computed digest, and the interface reports which algorithms matched or that no selected algorithm matched.",
      },
      {
        title: "Readable reports for audits",
        body: "Download a text or JSON report listing file name and size, hex and Base64 digests, normalized expected value, status, and matched algorithms.",
      },
    ],
    steps: [
      {
        title: "Pick or drop the file to check",
        body: "Use the file chooser or drag a file onto the drop zone. Any file type is accepted up to 100 MB; larger files are rejected before hashing starts.",
      },
      {
        title: "Choose one or more hash algorithms",
        body: "Leave SHA-256 and SHA-512 enabled, turn on SHA-1 for legacy checksums if needed, and ensure at least one switch remains active.",
      },
      {
        title: "Paste the expected checksum",
        body: "Enter a hex digest in Expected checksum, optionally with sha256:, sha512:, sha1:, or 0x prefix, uppercase letters, or spacing; invalid and empty values are flagged inline.",
      },
      {
        title: "Run Compute hashes and wait for the local read",
        body: "Press Compute hashes to read the file into memory and call crypto.subtle.digest for each selected algorithm; errors surface if the file cannot be read or Web Crypto is unavailable.",
      },
      {
        title: "Check verdict badges and copy digests",
        body: "Read Match or Mismatch per algorithm and the overall verification line, toggle Show Base64 if needed, and copy any hex or Base64 value.",
      },
      {
        title: "Download a verification report",
        body: "Save the .txt or .json report to attach to a release ticket or audit record; reports are generated from the results currently shown.",
      },
    ],
    example: {
      input: "File bytes: abc (UTF-8)\nAlgorithm: SHA-256\nExpected: SHA256: BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD",
      output: "actual: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\nexpectedNormalized: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\nstatus: match",
      explanation:
        "The engine test named hashes 'abc' with SHA-256, SHA-512, and SHA-1 in the requested order asserts this SHA-256 hex for abc, and the test named matches after normalizing case, spaces, and prefixes asserts status match with both normalized fields equal to that digest.",
    },
    useCases: [
      {
        title: "Checking downloaded installers",
        body: "Hash an installer or archive with SHA-256 and compare it with the vendor's published digest before running the binary on a workstation.",
        audience: "system administrators",
      },
      {
        title: "Confirming transferred documents",
        body: "Verify that a PDF or archive arrived intact by matching its digest with the value the sender recorded.",
        audience: "operations and support teams",
      },
      {
        title: "Validating release artifacts",
        body: "Recompute a build artifact's SHA-256 or SHA-512 digest and compare it with the checksum in a pipeline log before attaching it to a ticket.",
        audience: "release engineers",
      },
    ],
    limitations: [
      "Files are read entirely into memory and capped at 100 MB because Web Crypto's subtle.digest has no incremental API; streaming or multi-gigabyte artifacts cannot be hashed here.",
      "Only SHA-256, SHA-512, and SHA-1 are available, and hashing requires a secure context with crypto.subtle; MD5 and other checksum algorithms are not supported.",
      "Digest comparison uses ordinary string equality on non-secret checksums and is not constant-time; it is a local verification convenience, not a side-channel-hardened primitive.",
      "A match confirms only that the bytes match the pasted hex digest; it does not verify who published that checksum or whether the file is safe.",
      "Expected checksum normalization strips common prefixes and whitespace and requires pure hex; Base64 expected values and other digest encodings are rejected as invalid.",
    ],
    faqs: [
      {
        question: "Why is the file capped at 100 MB?",
        answer:
          "The whole file is read into browser memory in one ArrayBuffer because Web Crypto subtle.digest is not incremental. The 100 MB cap keeps memory bounded; larger files need a streaming desktop utility.",
      },
      {
        question: "Which prefix formats are accepted in the expected checksum field?",
        answer:
          "Leading sha256:, sha512:, sha1:, or 0x prefixes are stripped, whitespace is removed, and letters are lowercased. The remaining text must be hexadecimal, otherwise the value is marked invalid-expected.",
      },
      {
        question: "What is the difference between empty-expected and invalid-expected?",
        answer:
          "Blank input returns empty-expected and skips comparison. Non-blank text that does not normalize to hex, such as a prefix alone or non-hex letters, returns invalid-expected and asks for valid hexadecimal characters.",
      },
      {
        question: "Does a matching checksum prove a file is safe to run?",
        answer:
          "No. It proves the bytes match the digest you pasted. If the checksum came from an attacker or an unverified page, the match means nothing, so obtain digests from an official source.",
      },
      {
        question: "Why might hashing fail in my browser or embedded view?",
        answer:
          "Web Crypto's crypto.subtle is only exposed in secure contexts such as HTTPS or localhost. If subtle is missing the tool reports that Web Crypto is unavailable instead of falling back to a slower or unsafe implementation.",
      },
    ],
  },
"zip-inspector": {
    primaryIntent:
      "map a local ZIP archive in the browser - read entry sizes, dates, and flags, preview small text members, and save a single entry without transmitting the file",
    introduction:
      "Open a local ZIP archive up to 50 MB and the inspector lists each member with its path, uncompressed size, compressed size, modification timestamp, and folder flag. Pick a text-like entry to read a bounded browser-side preview or save that one file directly, while binary members and folders are labeled instead of rendered. The archive is read with JSZip loaded on demand inside the page, and the bytes stay on your device with no network request carrying them away. A 5 MB decompression safety check runs before any entry is read for preview.",
    benefits: [
      {
        title: "Entry table with archive metadata",
        body: "Every row shows the member path, directory flag, uncompressed size, compressed size, and modification date in archive order, making unusually large files or odd timestamps easy to spot.",
      },
      {
        title: "Guarded text preview",
        body: "Selecting a text-like file decompresses it only after a 5 MB safety check, then displays at most the first 256 KB and adds a warning when the output was truncated.",
      },
      {
        title: "One-file extraction with safe names",
        body: "Download entry saves only the selected member and reduces its name to a sanitized basename, so path traversal segments and control characters never reach the saved filename.",
      },
      {
        title: "Explicit binary and encryption handling",
        body: "Entries that look binary by extension, contain NUL bytes, or fail UTF-8 decoding are marked as binary, and password-protected archives are declined with an encrypted-archive message.",
      },
    ],
    steps: [
      {
        title: "Choose a local ZIP archive",
        body: "Pick a .zip file up to 50 MB with the file chooser or drop it onto the archive panel; a zero-byte selection is reported as empty input before any parsing starts.",
      },
      {
        title: "Read the entry table",
        body: "Scan the listing of files and folders with sizes and dates; the table shows at most 2,000 entries, and larger archives still open with a warning naming the true total and shown count.",
      },
      {
        title: "Select a text member to preview",
        body: "Click a file row to decompress and preview it; directory rows have no body, binary entries are flagged, and members over the 5 MB decompression safety limit are reported as too large to preview.",
      },
      {
        title: "Save the selected entry",
        body: "Press Download entry to save the chosen member locally under its sanitized basename; entries are not written to disk until you trigger this download yourself.",
      },
    ],
    example: {
      input:
        "A ZIP archive whose docs/readme.txt entry contains the 11 bytes \"Hello ZIP!\" followed by a newline, opened with readEntry",
      output:
        "status: \"text\"\ntext: \"Hello ZIP!\\n\"\nbyteLength: 11\ntruncated: false\nwarnings: []",
      explanation:
        "Asserted by the readEntry test \"returns exact text for a small text entry\": the docs/readme.txt entry decodes as UTF-8 text with byteLength 11, is not truncated, and returns an empty warnings array.",
    },
    useCases: [
      {
        title: "Vetting a release bundle before unpacking",
        body: "List the members of a build zip and compare uncompressed and compressed sizes to confirm the expected artifacts are present without extracting the whole bundle.",
        audience: "release and build engineers",
      },
      {
        title: "Pulling one document from a shared archive",
        body: "Find a single CSV or note inside a bundled ZIP and download only that entry for a spreadsheet or mail workflow.",
        audience: "operations and support staff",
      },
      {
        title: "Auditing archive structure and timestamps",
        body: "Check folder layout, compression ratios, and modification times when investigating what a supplied archive actually contains.",
        audience: "QA analysts",
      },
    ],
    limitations: [
      "The whole archive is read into browser memory, so files above 50 MB are rejected before inspection, and a single entry download is also capped at 50 MB.",
      "Only the first 2,000 entries are listed; larger archives still parse, but the table stops at the cap and a warning reports how many entries were omitted.",
      "Text previews show at most 256 KB, and entries whose declared or actual decompressed size exceeds the 5 MB safety limit are not previewed as text.",
      "Password-protected and encrypted archives are not supported and are reported as an encrypted ZIP error; damaged or non-ZIP bytes fail with an invalid-archive message.",
      "Binary detection is heuristic, relying on common file extensions, NUL bytes, and UTF-8 replacement ratios, so a text file mislabeled with a binary extension is still flagged as binary.",
    ],
    faqs: [
      {
        question: "Does the inspector send my ZIP archive to a server?",
        answer:
          "No. The browser reads the archive into page memory and loads JSZip on demand inside the engine to list entries and preview content; there is no network request that transmits the archive bytes.",
      },
      {
        question: "Why is a file inside my archive shown as binary instead of text?",
        answer:
          "The entry has a known binary extension, contains a NUL byte, or is not valid UTF-8 beyond a small replacement-character threshold. Binary entries are labeled and offered for download rather than rendered as garbled text.",
      },
      {
        question: "Why does an entry say it is too large to preview?",
        answer:
          "Previews enforce a 5 MB decompression safety limit before reading an entry and a 256 KB display cap. Entries above the safety limit are reported as too large, while larger text entries preview the first 256 KB with a truncation warning.",
      },
      {
        question: "Can the inspector open a password-protected ZIP file?",
        answer:
          "Encrypted archives are not supported. When JSZip reports encryption or a password requirement, the inspector returns an invalid-archive state with a message explaining that the archive is encrypted or password-protected.",
      },
      {
        question: "How is the download filename chosen for an entry?",
        answer:
          "The entry path is reduced to its final segment, control characters and embedded double-dot sequences are removed, and the result is trimmed. If nothing usable remains, the suggested filename falls back to entry.bin.",
      },
    ],
  },

"exif-viewer": {
    primaryIntent:
      "inspect JPEG EXIF tags and GPS coordinates in the browser, then export a copy with EXIF, XMP, IPTC, and comment segments removed while keeping the image stream",
    introduction:
      "Load a local JPEG up to 50 MB and the viewer parses its EXIF block in the browser, reporting camera make and model, software, capture dates, orientation, pixel dimensions, and whether GPS coordinates are present. When GPS tags exist it raises a privacy warning with any decodable latitude and longitude and advises removing metadata before sharing the image. The same screen writes a metadata-stripped copy by dropping EXIF, XMP, IPTC/Photoshop, and comment segments while copying the scan data verbatim, with no pixel re-encoding. exifr is imported on demand inside the engine and the photo stays on your device.",
    benefits: [
      {
        title: "Camera and capture details in one report",
        body: "The metadata panel surfaces Make, Model, Software, capture timestamps, orientation, and image dimensions, ordering common fields first and counting how many tags were found.",
      },
      {
        title: "GPS privacy warning before sharing",
        body: "When GPS keys are present the viewer shows a warning with latitude and longitude to six decimal places when decodable, plus a reminder to strip metadata before sharing the photo.",
      },
      {
        title: "Container-level stripping, pixels untouched",
        body: "The cleaner removes APP1 EXIF (including GPS), APP1 XMP, APP13 IPTC/Photoshop, and COM segments, keeps APP0 JFIF and APP2 ICC profiles, and copies SOS to EOI scan bytes byte for byte.",
      },
      {
        title: "Bounded metadata and honest states",
        body: "Metadata output is capped at 100 keys and 500-character strings, while empty, non-JPEG, oversized, and malformed JPEG inputs each produce a distinct message instead of a blank screen.",
      },
    ],
    steps: [
      {
        title: "Choose a JPEG up to 50 MB",
        body: "Select or drop a .jpg or .jpeg file; empty files are rejected as invalid, files over 50 MB show the size-limit state, and PNG, WebP, or HEIC inputs are refused as not JPEG.",
      },
      {
        title: "Read the parsed EXIF tags",
        body: "Review the metadata list for camera fields, dates, orientation, and dimensions; a JPEG with no readable EXIF shows a no-metadata notice and a warning that no EXIF was found.",
      },
      {
        title: "Check the GPS privacy notice",
        body: "If GPS metadata is present, the panel displays a warning with the decoded coordinates when available, or notes that GPS tags exist without decodable coordinates.",
      },
      {
        title: "Download the cleaned copy",
        body: "Press Remove metadata & download to save a copy named with a -clean.jpg suffix; the summary lists originally removed segments, bytes kept, and the before and after sizes.",
      },
    ],
    example: {
      input:
        "A JPEG fixture containing EXIF (APP1), XMP (APP1), IPTC/Photoshop (APP13), and COM segments plus APP0 JFIF, APP2 ICC, DQT, SOF0, SOS, entropy data, and EOI, passed to stripMetadata",
      output:
        "removed: [\"EXIF (APP1)\", \"XMP (APP1)\", \"IPTC/Photoshop (APP13)\", \"Comment (COM)\"]\nremoved markers: [0xe1, 0xe1, 0xed, 0xfe]\nkeptSegments: [\"APP0 (JFIF)\", \"APP2 (ICC profile)\", \"DQT\", \"SOF0\", \"SOS\"]",
      explanation:
        "Asserted by the stripMetadata test \"removes EXIF, XMP, APP13, and COM while keeping JFIF, ICC, and scan data\": the four metadata segments are listed with their markers, the JFIF, ICC, DQT, SOF0, and SOS segments remain, and the SOS to EOI scan bytes match the input exactly.",
    },
    useCases: [
      {
        title: "Scrubbing photos before public posting",
        body: "Check a JPEG for camera details and GPS tags, then save a stripped copy before uploading it to a site or sending it to a client.",
        audience: "content and marketing teams",
      },
      {
        title: "Verifying how a supplied photo was captured",
        body: "Read Make, Model, Software, and capture timestamps from a JPEG supplied by a source to corroborate when and on what device it was recorded.",
        audience: "journalists and picture editors",
      },
      {
        title: "Removing bulky metadata segments",
        body: "Strip EXIF thumbnails, maker notes, comments, and XMP blocks from JPEGs to trim bytes while leaving compressed image data intact.",
        audience: "web publishers",
      },
    ],
    limitations: [
      "JPEG only: PNG, WebP, HEIC, and RAW files are refused, and inputs larger than 50 MB are rejected before parsing.",
      "Stripping removes EXIF, XMP, IPTC/Photoshop, and comment segments only; APP0 JFIF, APP2 ICC profiles, and unrecognized segments are preserved, so unusual custom APP segments may remain.",
      "Pixels are never re-encoded, so dimensions and image quality are unchanged; if no removable metadata segment exists the output bytes are identical to the input.",
      "The metadata report is bounded to 100 keys, 500-character strings, 50 array items, 40 object keys, and 3 nesting levels, and binary tags are omitted with a warning; ICC, IPTC, XMP, and JFIF are not parsed into the report even though some are stripped on export.",
      "The JPEG parser walks markers up to SOS and checks for an EOI marker without decoding entropy-coded scan data, so truncated or malformed structures are reported as invalid JPEG.",
    ],
    faqs: [
      {
        question: "Does removing metadata change the picture quality?",
        answer:
          "No pixel re-encoding occurs. The cleaner deletes the matching metadata segments from the JPEG container and copies the scan data from SOS through EOI byte for byte, so the compressed image and its dimensions stay as they were.",
      },
      {
        question: "Why does the viewer reject my PNG, WebP, or HEIC file?",
        answer:
          "The parser targets JPEG marker segments and only .jpg or .jpeg inputs are handled. Other formats store metadata in different containers, so they return a not-JPEG state instead of being partially processed.",
      },
      {
        question: "What exactly does the GPS warning show?",
        answer:
          "It reports that GPS metadata is present and lists latitude and longitude to six decimals when the EXIF coordinates decode, or states that GPS tags exist without decodable coordinates. No map is drawn and coordinates are not sent to a service.",
      },
      {
        question: "What happens when a JPEG has no EXIF at all?",
        answer:
          "The report shows an empty metadata object with the warning that no EXIF metadata was found, then still lets you download a cleaned copy; if there are no removable segments that copy is byte-identical to the original.",
      },
      {
        question: "Is my photo uploaded while the tool reads or strips it?",
        answer:
          "The JPEG bytes are read into browser memory, exifr is imported on demand inside the page to parse metadata, and the cleaned output is assembled there. No network request sends the file or its metadata off the device.",
      },
    ],
  },

"image-converter": {
    primaryIntent:
      "re-encode batches of local PNG, JPEG, and WebP pictures to a chosen format with proportional resize bounds and a quality setting, entirely in the browser",
    introduction:
      "Queue up to 10 local PNG, JPEG, or WebP images, each 25 MB or smaller, and convert them in one batch to PNG, JPEG, or WebP. Optional maximum width and maximum height form a bounding box that keeps the original proportions, accepting an optional scale percentage in the engine, and dimensions never upscale unless explicitly allowed or exceed 8,192 pixels on a side. A quality slider applies to JPEG and WebP while PNG stays lossless. Decoding, resizing, and encoding use browser canvas APIs, and re-encoding drops EXIF metadata, so source images and outputs stay on your device.",
    benefits: [
      {
        title: "Batch validation with per-file messages",
        body: "The queue accepts at most 10 files of 25 MB each, rejects empty or unsupported extensions case-insensitively, and reports every offending file in order before conversion starts.",
      },
      {
        title: "Proportional resize math",
        body: "Maximum width, maximum height, and optional scale percentage combine by taking the tightest factor, round each side, clamp to at least 1 pixel, and cap dimensions at 8,192 pixels.",
      },
      {
        title: "Format-aware encoding controls",
        body: "PNG ignores the quality slider as a lossless format, JPEG fills transparent areas with white, and WebP uses the quality value only if the browser canvas encoder can produce image/webp.",
      },
      {
        title: "Deterministic output names and savings",
        body: "Output names replace unsafe characters, strip directories, and append -compressed for JPEG or -web for WebP; the results list shows before and after dimensions, bytes, and rounded percent savings.",
      },
    ],
    steps: [
      {
        title: "Queue source images",
        body: "Choose or drop up to 10 PNG, JPEG, or WebP files; each must be 25 MB or smaller and non-empty, and validation messages list every rejected item in file order.",
      },
      {
        title: "Select the output format and quality",
        body: "Pick PNG, JPEG, or WebP and adjust the quality slider from 0.5 to 1.0 when encoding JPEG or WebP; PNG disables and ignores the slider, and JPEG output gets a white background.",
      },
      {
        title: "Set optional resize bounds",
        body: "Enter a maximum width or maximum height up to 8,192 pixels; with the aspect lock on both limits form a bounding box, and with it off only the maximum width applies, with aspect ratio always preserved.",
      },
      {
        title: "Convert the batch",
        body: "Press Convert images and follow the progress counter; each file reports decoded before and after dimensions, output size, savings, or a specific decode, encode, or unsupported-WebP error.",
      },
      {
        title: "Download the outputs",
        body: "Save one converted file from its row or press Download all to trigger each ready download in sequence from page memory.",
      },
    ],
    example: {
      input: "computeTargetSize(1600, 900, { maxWidth: 800 })",
      output: "{ width: 800, height: 450 }",
      explanation:
        "Asserted by the computeTargetSize test \"downscales by max width only and preserves aspect ratio\": the 800 / 1600 factor scales both sides, height becomes 450, and the requested maximum width is respected.",
    },
    useCases: [
      {
        title: "Standardizing catalog images to a width cap",
        body: "Convert a batch of product PNGs or JPEGs to WebP or JPEG at a consistent maximum width so category pages load lighter files.",
        audience: "store owners and merchandisers",
      },
      {
        title: "Compressing screenshots for documentation",
        body: "Shrink large PNG captures to JPEG or WebP with an optional maximum dimension before attaching them to tickets, wikis, or handoff notes.",
        audience: "support and technical writers",
      },
      {
        title: "Normalizing mixed image folders",
        body: "Re-encode a folder of mixed PNG and JPEG assets into one output format and dimension cap before importing into a CMS.",
        audience: "content editors and web publishers",
      },
    ],
    limitations: [
      "Each batch is limited to 10 images and 25 MB per input file; larger collections or oversized files must be split before adding them to the queue.",
      "Inputs and outputs are limited to PNG, JPEG, and WebP; animated GIF, SVG, HEIC, and other formats are rejected by extension before any decoding attempt.",
      "Resizing always preserves aspect ratio: the aspect lock determines whether maximum height participates, with the tighter bound winning, and values above 8,192 pixels are clamped or scaled down.",
      "The interface does not upscale smaller images; even though the engine supports an allowUpscale flag, the on-screen bounds only downscale or leave dimensions unchanged.",
      "PNG output ignores the quality setting; JPEG flattens transparency onto a white fill; WebP conversion fails with a webp-unsupported message when the browser canvas encoder cannot produce image/webp.",
      "Re-encoding through canvas removes EXIF metadata, including orientation, and the image is turned upright during decoding according to EXIF orientation; actual compression results vary by browser and operating system.",
      "The Node test suite covers only the pure validation, resize, quality, and naming helpers, not browser canvas encoding, so real encode output must be checked in a browser.",
    ],
    faqs: [
      {
        question: "How many images fit in one batch and how big can each be?",
        answer:
          "A queue accepts up to 10 files and each file may be 25 MB at most. Selecting an eleventh file or an oversized item shows a validation error and leaves the previous queue unchanged.",
      },
      {
        question: "Does resizing keep the original proportions?",
        answer:
          "Yes, dimensions are always scaled by one shared factor computed from the tightest of maximum width, maximum height, and optional scale percent. Smaller images are not enlarged, and sides above 8,192 pixels are reduced.",
      },
      {
        question: "Why does the quality slider do nothing when PNG is selected?",
        answer:
          "PNG is a lossless format, so the encoder ignores a quality argument. The control is disabled for PNG output and the quality value applies only to JPEG and WebP encoding.",
      },
      {
        question: "What happens to transparent pixels when converting to JPEG?",
        answer:
          "The canvas is filled with white before the image is drawn, so transparent regions become white instead of black or undefined. Choose PNG or WebP output when transparency needs to be retained.",
      },
      {
        question: "Does conversion preserve EXIF metadata?",
        answer:
          "No. Drawing onto a canvas and re-encoding produces new image data without the original EXIF block, which drops camera details and GPS tags as well as EXIF orientation, though the image is oriented upright while being decoded.",
      },
      {
        question: "Why did WebP conversion fail in my browser?",
        answer:
          "WebP output relies on the browser canvas toBlob encoder. If encoding returns no blob or a different MIME type than image/webp, that row fails with a message stating the browser cannot encode WebP.",
      },
    ],
  },

  "curl-builder": {
    primaryIntent:
      "turn an HTTP request recipe into copy-ready cURL, fetch, Python requests, and HTTPie text without sending anything",
    introduction:
      "Describe an HTTP call once by choosing a method, entering a URL, adding header rows, picking an auth mode, and optionally supplying a body. The builder turns that recipe into four plain-text snippets at the same time: a cURL command, a JavaScript fetch call, a Python requests snippet, and an HTTPie command. Requests use the http or https scheme only, headers are checked for token-safe names and CR/LF injection, JSON bodies are parsed before generation, and default Content-Type headers are added only when you have not supplied one. All generation happens on the device in browser memory; the tool never dispatches the request or transmits any field, so snippets that contain tokens or passwords should still be handled carefully.",
    benefits: [
      {
        title: "Four targets from one request",
        body: "The same method, URL, headers, auth, and body are rendered as cURL, JavaScript fetch, Python requests, and HTTPie side by side, so documentation and terminal repros stay in sync.",
      },
      {
        title: "Validation before output",
        body: "The engine rejects empty or non-http URLs, length overruns, invalid header names, line breaks in header or credential values, and malformed JSON with a line and column where derivable.",
      },
      {
        title: "Auth represented per target",
        body: "Bearer tokens become Authorization headers; basic credentials use -u for cURL, an auth tuple for Python requests, --auth for HTTPie, and a precomputed Base64 Authorization header in the fetch snippet.",
      },
      {
        title: "Shell-safe quoting",
        body: "cURL and HTTPie arguments are single-quoted with embedded single quotes rewritten as '\\'' sequences, while fetch and Python string literals use JSON string escaping for quotes and newlines.",
      },
      {
        title: "Local text only",
        body: "No network API is called while snippets are built, so requests are never executed and URLs, headers, tokens, passwords, and bodies stay in the browser tab.",
      },
    ],
    steps: [
      {
        title: "Enter the method and URL",
        body: "Choose GET, POST, PUT, PATCH, DELETE, HEAD, or OPTIONS and enter a URL up to 2,048 characters; a scheme-less host gets https:// prepended, and only http:// and https:// are accepted.",
      },
      {
        title: "Fill in headers",
        body: "Add name and value rows up to 50 headers; empty rows are skipped, values are trimmed, duplicate names are kept in order, and header names must use token characters with no CR/LF in values.",
      },
      {
        title: "Pick an authentication mode",
        body: "Choose None, Basic auth, or Bearer token; basic requires a non-empty username with an optional password, bearer requires a non-empty token, and neither may contain line breaks.",
      },
      {
        title: "Set an optional body and redirects",
        body: "Select JSON, plain text, or urlencoded form body text up to 200 KB, toggle Follow redirects to add curl -L and HTTPie --follow, and rely on a default Content-Type only when no Content-Type header exists.",
      },
      {
        title: "Copy or download a snippet",
        body: "Switch between the cURL, fetch, Python, and HTTPie tabs, then copy the generated text or download it as .sh, .js, .py, or .http for use outside the page.",
      },
    ],
    example: {
      input:
        "Method: POST\nURL: https://api.example.com/v1/items\nHeaders: Accept: application/json; X-Trace: abc\nAuth: Bearer tok_123\nBody (JSON): {\"name\":\"Widget\"}",
      output:
        "curl -X POST 'https://api.example.com/v1/items' \\\n  -H 'Accept: application/json' \\\n  -H 'X-Trace: abc' \\\n  -H 'Authorization: Bearer tok_123' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{\"name\":\"Widget\"}'",
      explanation:
        "With POST, two headers, a bearer token, and a JSON body, the cURL snippet matches the engine test assertion exactly: Content-Type is appended once because the input has no Content-Type header, and option lines continue with a backslash and two-space indent. The other tabs show the same request as a fetch options object, a Python requests call, and an HTTPie command.",
    },
    useCases: [
      {
        title: "API documentation samples",
        body: "Produce matching shell, JavaScript, Python, and HTTPie examples for the same endpoint without hand-editing headers or quoting in each language.",
        audience: "API writers and developer advocates",
      },
      {
        title: "Reproduce a failing call",
        body: "Translate the method, headers, auth, and payload from an API console into a cURL command that can be pasted into a terminal for debugging.",
        audience: "backend and integration developers",
      },
      {
        title: "Draft webhook payloads",
        body: "Stub out a webhook delivery request with realistic headers and a JSON body before sending it through a separate runner or signing workflow.",
        audience: "integrations engineers and QA analysts",
      },
    ],
    limitations: [
      "Duplicate header names are preserved by validation, but fetch and Python output emit them as object or dictionary keys, so repeated names collapse to the last value in those snippets.",
      "The fetch snippet has no redirect option and therefore follows redirects by default in a browser; cURL uses -L, HTTPie uses --follow, and Python requests emits allow_redirects=False only when the toggle is off.",
      "Basic auth in the fetch snippet is emitted as a precomputed Base64 Authorization header rather than a credential API, so the encoded value is visible in the generated text.",
      "The builder produces text only: it never sends the request, resolves DNS, follows redirects itself, or checks server responses.",
      "Body support covers JSON, plain text, and urlencoded form strings only; binary uploads, multipart file parts, client certificates, and protocol-specific options are not modeled.",
      "Generated snippets can contain secrets such as tokens, passwords, and auth headers, so review them before sharing or committing them; the tool keeps them in browser memory only.",
    ],
    faqs: [
      {
        question: "Does the builder send the HTTP request or contact the URL?",
        answer:
          "No. Snippet generation is pure text work in the browser. The engine calls no network APIs, and the output must be copied or downloaded and run yourself.",
      },
      {
        question: "What URL formats and limits does validation enforce?",
        answer:
          "Enter an http:// or https:// URL up to 2,048 characters; a bare host such as example.com becomes https://example.com/. Control characters, missing hostnames, and non-http schemes such as ftp:// are rejected.",
      },
      {
        question: "How are headers validated and what happens to duplicates?",
        answer:
          "Header names must use HTTP token characters, values cannot contain CR or LF, and blank rows are dropped. Up to 50 headers are kept in order, including duplicate names, though fetch and Python object output collapses repeated names.",
      },
      {
        question: "What content types are added to a request body?",
        answer:
          "JSON bodies default to application/json, plain text to text/plain; charset=utf-8, and form bodies to application/x-www-form-urlencoded. A default is appended only when no Content-Type header is already present, regardless of its capitalization.",
      },
      {
        question: "How does basic and bearer authentication appear in each snippet?",
        answer:
          "Basic auth uses -u in cURL, --auth in HTTPie, an auth tuple in Python requests, and a Base64 Authorization header in fetch. Bearer auth becomes an Authorization: Bearer header in every target.",
      },
      {
        question: "What happens when the JSON body is malformed?",
        answer:
          "JSON bodies are parsed before snippets are produced. A parse failure returns an invalid-json error with a line and column when it can be derived, for example line 4, column 1 for a dangling line in a pretty-printed object.",
      },
    ],
  },
  "sql-formatter": {
    primaryIntent:
      "reformat pasted SQL queries on demand with a dialect, keyword casing, and indentation while the query stays in the browser",
    introduction:
      "Paste or type SQL and ask the engine to format it with the dialect, keyword style, indentation, and query spacing you choose. The formatter supports eight dialect ids - standard SQL, PostgreSQL, MySQL, SQLite, Transact-SQL, PL/SQL, BigQuery, and Snowflake - and can uppercase, lowercase, or preserve keyword casing. The sql-formatter library is imported dynamically in the browser only when formatting runs, so the query text is not uploaded. Formatting rewrites layout and keyword case; it does not execute SQL, check table names, or validate semantics, and the lenient parser may accept malformed statements that your database would reject.",
    benefits: [
      {
        title: "Eight named dialect parsers",
        body: "Choose sql, postgresql, mysql, sqlite, transactsql, plsql, bigquery, or snowflake so quoting, operators, and clause syntax match the engine you use.",
      },
      {
        title: "Keyword case control",
        body: "Set keywordCase to upper, lower, or preserve; lower turns SELECT into select, preserve keeps the mixed casing you typed, and identifiers and string literals keep their spelling.",
      },
      {
        title: "Indent and statement spacing",
        body: "Pick two spaces, four spaces, or tabs for nesting and choose one or two blank lines between separate statements; the defaults are two spaces and one line.",
      },
      {
        title: "On-demand local library load",
        body: "The sql-formatter package is loaded with a dynamic import only when formatting is requested and runs on the device, keeping query text out of network requests.",
      },
      {
        title: "Clear result states",
        body: "The engine returns explicit statuses: success with resolved options, empty-input, too-large with byte counts, invalid-option with a message, or format-error carrying the parser message.",
      },
    ],
    steps: [
      {
        title: "Provide a SQL statement",
        body: "Type or paste SQL up to 256 KB of UTF-8 bytes; empty or whitespace-only input returns empty-input, and oversized text returns too-large with the measured byte length.",
      },
      {
        title: "Select one of eight dialects",
        body: "Pick sql, postgresql, mysql, sqlite, transactsql, plsql, bigquery, or snowflake; an unrecognized dialect id returns invalid-option listing the supported choices.",
      },
      {
        title: "Choose keyword casing",
        body: "Set keywordCase to upper, lower, or preserve; values are case-sensitive option strings, so UPPER is rejected with invalid-option rather than being coerced.",
      },
      {
        title: "Set indentation and statement spacing",
        body: "Choose indent 2, 4, or tab and linesBetweenQueries 1 or 2; defaults are two spaces and one blank line, and unsupported values return invalid-option.",
      },
      {
        title: "Format and inspect the result",
        body: "Run formatting and read the returned status; success includes the formatted text and resolved options, while a library parse failure returns format-error with the parser message.",
      },
    ],
    example: {
      input: "select id, name from users where id = 1 order by name;",
      output:
        "SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  id = 1\nORDER BY\n  name;",
      explanation:
        "With default options (dialect sql, keywordCase upper, indent 2, linesBetweenQueries 1), each clause moves to its own line and the select list and clause bodies indent by two spaces. This exact string is asserted by the formatSql defaults test for the base query.",
    },
    useCases: [
      {
        title: "Reviewing generated SQL",
        body: "Reformat a long single-line query copied from an ORM log or bug report so joins and predicates can be read without retyping it.",
        audience: "backend engineers and data analysts",
      },
      {
        title: "Standardizing migration snippets",
        body: "Apply a fixed keyword case and indent to SQL pasted into a migration or runbook review, then carry the result into your migration tool.",
        audience: "database administrators and technical writers",
      },
      {
        title: "Reading warehouse and vendor SQL",
        body: "Switch to bigquery, snowflake, or another dialect to format queries that use engine-specific operators and quoting rules.",
        audience: "database developers and reviewers",
      },
    ],
    limitations: [
      "The formatter does not execute SQL or validate semantics; it rewrites whitespace and keyword case without checking table names, permissions, column types, or query plans.",
      "The sql-formatter parser is lenient in places, so malformed or incomplete SQL may still be accepted and formatted even though the database would reject it; an unterminated string such as select 'unterminated returns format-error with a Parse error message.",
      "Input is capped at 256 KB of UTF-8 bytes; larger queries return too-large and must be split before formatting.",
      "Only eight dialect ids are accepted: sql, postgresql, mysql, sqlite, transactsql, plsql, bigquery, and snowflake; proprietary extensions outside those parsers may fail or format oddly.",
      "Option values are strict and case-sensitive: keywordCase accepts only upper, lower, or preserve, indent accepts only 2, 4, or tab, and linesBetweenQueries accepts only 1 or 2.",
      "Formatting runs after a dynamic import of the sql-formatter package; if that module fails to load or throws, the engine returns format-error and produces no formatted text.",
    ],
    faqs: [
      {
        question: "Is the SQL query uploaded anywhere when I format it?",
        answer:
          "No. The sql-formatter package is imported dynamically in the browser and formatting runs on the device, so the query text is not sent to ToolHub or another service.",
      },
      {
        question: "Which dialects and options are supported?",
        answer:
          "The engine accepts sql, postgresql, mysql, sqlite, transactsql, plsql, bigquery, and snowflake; keywordCase upper, lower, or preserve; indent 2, 4, or tab; and linesBetweenQueries 1 or 2.",
      },
      {
        question: "Why did formatting return format-error for my query?",
        answer:
          "The library threw while parsing or formatting the text, for example on an unterminated string literal, or the formatter module could not be loaded. The returned message carries the parser detail, such as Parse error.",
      },
      {
        question: "Does a successful format mean the SQL is valid for my database?",
        answer:
          "No. Formatting only changes layout and keyword casing. It does not execute the statement or verify semantics, and the parser may accept malformed SQL, so test the query against your database before relying on it.",
      },
      {
        question: "Why did an option value get rejected with invalid-option?",
        answer:
          "Option strings are matched exactly and are case-sensitive: keywordCase must be lower-case upper, lower, or preserve, indent must be 2, 4, or tab, and linesBetweenQueries must be 1 or 2; an unknown dialect id also triggers invalid-option.",
      },
      {
        question: "What happens when the input is empty or larger than 256 KB?",
        answer:
          "Empty or whitespace-only input returns the empty-input status without calling the library. Text above 256 KB of UTF-8 bytes returns too-large with the measured byteLength and the maxBytes limit.",
      },
    ],
  },} as const satisfies Partial<Record<ToolSlug, ToolGuide>>;


