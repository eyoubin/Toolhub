# ToolHub — Precision Workbench

ToolHub is a Next.js 16 application containing focused workspaces for email, network, content, and developer operations. The public catalog is local-first and explicitly distinguishes on-device processing, ToolHub server lookups, and external-provider requests.

## Requirements

- Node.js 20.9 or newer
- npm
- A deployment that supports the runtime capabilities used by enabled tools:
  - Node DNS APIs
  - outbound HTTPS
  - TCP sockets for the Port Checker
  - local browser process access only if the beta Sender Score integration remains enabled

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3211`. The development port is fixed in `package.json`.

## Verification

```bash
npm run lint
npx tsc --noEmit -p tsconfig.json
npm test
npm run build
```

## Architecture

- `src/tools/*/manifest.ts` — public metadata only; no tool runtime imports
- `src/tools/index.ts` — lightweight catalog used by pages, search, SEO, sitemap, and privacy disclosures
- `src/tools/runtime.tsx` — explicit client-side dynamic imports, one per tool
- `src/tools/server.ts` — server-only API handler registry
- `src/lib/registry.ts` — typed catalog taxonomy and processing disclosures
- `src/app/tools/[slug]` — statically generated tool routes
- `src/app/collections/[slug]` — curated workflow collection routes

A new tool requires a catalog descriptor, an explicit runtime loader entry, and—only when needed—a server handler. Registry tests validate slug, runtime, processing, related-tool, and SEO integrity.

## Data handling

ToolHub does not claim that every tool is browser-only.

- **On-device** tools process input in the browser.
- **Server lookup** tools send the disclosed target to ToolHub's server.
- **External provider** tools additionally send the disclosed data to named providers.

Every tool descriptor defines data sent, providers, application retention, and whether provider policy controls downstream retention. The same metadata renders the tool badge, disclosure panel, and `/privacy` matrix.

Do not log request bodies, pasted content, JWTs, email lists, target domains/IPs, or generated output. Current API guards provide bounded single-process protection; public multi-instance deployment still requires trusted edge/distributed rate limiting.

## Environment

Canonical deployment metadata uses `SITE_URL` (or `NEXT_PUBLIC_SITE_URL`). Copy `.env.example` to `.env.local` for local/production builds:

```bash
SITE_URL=https://your-public-domain.example
```

Development falls back to `http://localhost:3211`. A production build intentionally fails without a valid public HTTPS origin so localhost canonicals and a localhost sitemap cannot ship. The configured value must be the canonical host serving the application; preview deployments should stay noindex.

Provider-backed tools may require deployment-specific secrets. Keep secrets out of source control and supply them through the deployment platform. Missing required configuration should produce an unavailable state rather than operator instructions to public users.

## Deployment notes

- In-memory caches are process-local and not durable across serverless instances.
- Network tools need controlled outbound egress and authorization/rate policies.
- The HTML preview blocks scripts, forms, frames, connections, and remote assets by default.
- Review provider terms and production access before enabling unofficial or browser-automated integrations.
- Submit `/sitemap.xml` only on the canonical production host; preview deployments should remain noindex.

## Public routes

- `/` — product overview
- `/tools` — complete directory
- `/collections/[slug]` — four curated workflow hubs
- `/tools/[slug]` — individual workspaces
- `/privacy`, `/acceptable-use`, `/accessibility`, `/about` — trust surfaces

Tool input/result permutations are deliberately not indexable PSEO pages.

## Adding a tool

Scaffold the file skeleton with `npm run gen:tool <slug>` (refuses existing slugs, never overwrites), then complete the checklist:

| Step | Where | Notes |
| --- | --- | --- |
| Descriptor | `src/tools/<slug>/manifest.ts` | Fill every TODO; `satisfies ToolDescriptor` keeps the shape honest |
| Slug | `src/lib/registry.ts` | Add to `TOOL_SLUGS` |
| Runtime | `src/tools/runtime.tsx` | Explicit `dynamic()` loader entry, keyed by slug |
| Catalog | `src/tools/index.ts` | Export the manifest into `tools` |
| Handler | `src/tools/<slug>/server/` | Only when processing is not on-device |
| Guide | `src/content/tool-guides/<collection>.ts` | `Record<ToolSlug, ToolGuide>` fails to compile until the entry exists |
| Tests | `src/tools/<slug>/tests/` | Engine tests plus the catalog gate in `src/tools/tests/catalog-gate.spec.ts` |

Counts and collection membership are derived from the catalog � never update count literals. If the tool persists presets in localStorage, declare the optional `storage` field on the manifest (scope `browser-local`, honest label and detail) so `/privacy` stays generated from metadata.
