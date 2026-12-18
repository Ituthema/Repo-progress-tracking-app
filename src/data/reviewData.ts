export type Severity = "Medium" | "Low" | "Info";
export type FindingCategory =
  | "Security & Auth"
  | "Database & D1"
  | "App & Supply Chain"
  | "Tests & CI"
  | "Docs Drift";

export type FindingResolution = "Open" | "In Review" | "Resolved";

export interface ReviewFinding {
  id: string;
  title: string;
  severity: Severity;
  category: FindingCategory;
  files: string[];
  summary: string;
  details: string;
  recommendation: string;
  targetTrack: string;
  defaultPrompt: string;
}

export interface RoadmapTask {
  id: string;
  track: string;
  taskCode: string;
  title: string;
  scope: "Local / CI" | "Docs Only" | "Owner Gate" | "Live Ops";
  files: string[];
  summary: string;
  checklist: string[];
  acceptanceCriteria: string;
  defaultPrompt: string;
}

export interface OwnerGateItem {
  id: string;
  code: string;
  title: string;
  description: string;
  blockingTarget: string;
}

export interface BootstrapStepSpec {
  stepNumber: number;
  title: string;
  failureResponse: string;
  requirement: string;
}

export const REVIEW_FINDINGS: ReviewFinding[] = [
  {
    id: "AUTH-01",
    title: "Subject, issuer, and email validation mismatch against D1 schema",
    severity: "Medium",
    category: "Security & Auth",
    files: [
      "src/lib/auth/cloudflare-access-jwt.js",
      "src/lib/auth/admin-authorization.js",
      "migrations/0002_admin_users_and_audit_events.sql",
    ],
    summary:
      "JWT claim checks use UTF-16 length before trimming and JS .trim(), whereas D1 0002 checks code points, rejects NUL bytes, and trims ASCII whitespace only.",
    details:
      "Migration 0002 enforces identity_issuer <= 512, identity_subject <= 255, and email <= 254 in SQLite Unicode code points, zero NUL bytes (char(0)), and at least one non-ASCII-whitespace character. verifyCloudflareAccessRequest checks email.length > 254 in UTF-16 before trimming, leaves sub unbounded, and does not reject lone surrogates or embedded NUL.",
    recommendation:
      "Extract a shared D1-compatible text validator (src/lib/auth/identity-claims.js) enforcing String.prototype.isWellFormed(), Array.from(value).length code-point bounds, no NUL bytes, and ASCII-only whitespace detection before any DB write.",
    targetTrack: "Track 1 · Task 1A",
    defaultPrompt:
      "Design the exact TypeScript/JS implementation for src/lib/auth/identity-claims.js so that it matches SQLite D1 migration 0002 CHECK constraints (code-point lengths, NUL rejection, ASCII-only trim, and well-formed UTF-16) without altering raw issuer or subject strings. Include edge-case unit tests.",
  },
  {
    id: "AUTH-02",
    title: "iat claim presence and maximum token age remain unimplemented in shared verifier",
    severity: "Medium",
    category: "Security & Auth",
    files: ["src/lib/auth/cloudflare-access-jwt.js"],
    summary:
      "verifyCloudflareAccessRequest returns issuedAt as number | null and accepts tokens without iat or with arbitrarily old iat as long as exp is valid.",
    details:
      "Acceptable for general GET /admin entry, but leaves ADR-0002 D-6 unimplemented until the bootstrap handler enforces numeric finite iat, <= 5s future skew, and the Owner-approved maxTokenAgeSeconds.",
    recommendation:
      "Enforce D-6 freshness strictly inside the dedicated bootstrap handler on verified claims rather than loosening or coupling GET /admin session lifetimes.",
    targetTrack: "Track 2 · Bootstrap",
    defaultPrompt:
      "Draft the exact D-6 token freshness validator for the bootstrap endpoint, covering finite numeric iat, <= 5s future skew, inclusive maxTokenAgeSeconds boundary, and fail-closed 401/403 behavior without leaking clock or claim diagnostics.",
  },
  {
    id: "AUTH-03",
    title: "Non-GET requests to /admin fall through without admin security headers",
    severity: "Low",
    category: "Security & Auth",
    files: ["src/pages/admin/index.ts", "src/lib/auth/admin-route.js"],
    summary:
      "Only GET is exported on /admin, so POST, PUT, DELETE, PATCH, and OPTIONS receive Astro's default 404 without no-store or noindex headers.",
    details:
      "RESPONSE_HEADERS enforces cache-control: private, no-store, x-robots-tag: noindex, nofollow, noarchive, referrer-policy: no-referrer, and x-content-type-options: nosniff only on GET responses.",
    recommendation:
      "Export an ALL fallback handler on src/pages/admin/index.ts returning 405 with Allow: GET, generic { error: 'Access denied' }, and full RESPONSE_HEADERS.",
    targetTrack: "Track 1 · Task 1A",
    defaultPrompt:
      "Show how to add an ALL method fallback in src/pages/admin/index.ts and src/lib/auth/admin-route.js that returns 405 with Allow: GET and preserves all security headers, plus smoke test assertions in scripts/admin-worker-smoke.js.",
  },
  {
    id: "AUTH-04",
    title: "requireAdminPermission discards resolved admin.id and admin.role",
    severity: "Info",
    category: "Security & Auth",
    files: ["src/lib/auth/require-admin.js"],
    summary:
      "Returns { ok: true } cleanly for GET /admin, but upcoming audit-attributed endpoints need actor_admin_id and role without running a second D1 query.",
    details:
      "authorizeAdminPermission already resolves { id, role }, which requireAdminPermission intentionally strips so GET /admin cannot accidentally leak internal identifiers.",
    recommendation:
      "Keep requireAdminPermission narrow for read-only entry and add an actor-aware authorizeAdminRequest helper for Track 3 audit-attributed routes.",
    targetTrack: "Track 3 · Admin Layer",
    defaultPrompt:
      "Propose a clean separation between requireAdminPermission (for GET /admin) and authorizeAdminRequest (returning { ok: true, admin: { id, role }, identity } for audit-attributed mutations) while keeping internal identifiers out of HTTP error responses.",
  },
  {
    id: "AUTH-05",
    title: "Production JWKS fetch path (getRemoteKeySet) is unexercised in local/CI tests",
    severity: "Low",
    category: "Security & Auth",
    files: [
      "src/lib/auth/cloudflare-access-jwt.js",
      "tests/cloudflare-access-jwt.test.js",
      "scripts/admin-worker-smoke.js",
    ],
    summary:
      "Unit tests inject { keySet } and worker smoke tests only send missing config (503) and missing header (401).",
    details:
      "createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)) URL construction and remote fetch error redaction remain untested prior to staging.",
    recommendation:
      "Add malformed-JWT smoke coverage locally and validate real JWKS retrieval and rotation in the ADR-0001 staging gate.",
    targetTrack: "Track 1 · Task 1A & Track 4",
    defaultPrompt:
      "How can we safely test normaliseTeamDomain edge cases, error redaction, and malformed JWT rejection locally in Node tests while keeping options.keySet strictly isolated from production routes?",
  },
  {
    id: "DB-01",
    title: "listPublishedOpportunities lacks null/type validation and triggers TEMP B-TREE sort",
    severity: "Medium",
    category: "Database & D1",
    files: [
      "src/lib/opportunities/repository.js",
      "migrations/0001_initial_opportunities.sql",
    ],
    summary:
      "Passing null throws a TypeError, non-string filters hit D1 bind directly, and ORDER BY closing_date IS NULL, closing_date ASC, published_at DESC cannot use a single index.",
    details:
      "filters = {} only defaults undefined. Also, SQLite must scan matching published rows and run a temporary B-tree sort, increasing D1 row-read consumption and threatening the 10 ms Workers Free CPU limit at scale. Repository tests currently mock D1 instead of running against local D1.",
    recommendation:
      "Validate filters strictly (allowlisted categories, trimmed strings, safe null/object guard), add real local-D1 tests across all 9 statuses, and benchmark EXPLAIN QUERY PLAN before Stage 6.",
    targetTrack: "Track 1 · Task 1B",
    defaultPrompt:
      "Analyze the SQLite query plan for listPublishedOpportunities in src/lib/opportunities/repository.js against 0001_initial_opportunities.sql. Suggest an index or split-query strategy (dated vs undated rows) that eliminates TEMP B-TREE sorting within the 10 ms Workers Free CPU budget.",
  },
  {
    id: "DB-02",
    title: "Timestamp format mismatch between migration 0001 and migration 0002",
    severity: "Low",
    category: "Database & D1",
    files: [
      "migrations/0001_initial_opportunities.sql",
      "migrations/0002_admin_users_and_audit_events.sql",
    ],
    summary:
      "0001 defaults to SQLite CURRENT_TIMESTAMP (space separator, no Z) while 0002 uses ISO-8601 UTC with milliseconds and trailing Z.",
    details:
      "Because 'T' sorts after ' ' in ASCII, cross-table string comparisons between opportunities and admin_audit_events require normalization.",
    recommendation:
      "Standardize new editorial/audit timestamps on ISO-8601 millisecond UTC (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) and normalize in Stage 5/6 exports.",
    targetTrack: "Track 3 · Stage 5 Bridge",
    defaultPrompt:
      "What are the safest backward-compatible ways to reconcile SQLite CURRENT_TIMESTAMP rows in opportunities (0001) with ISO-8601 UTC timestamps in 0002 during Stage 5 editorial migrations without breaking existing D1 data?",
  },
  {
    id: "OPS-01",
    title: "No committed package-lock.json and CI disables dependency auditing",
    severity: "Medium",
    category: "App & Supply Chain",
    files: ["package.json", ".github/workflows/ci.yml"],
    summary:
      "Direct dependencies are exact-pinned, but without a lockfile CI (npm install --no-audit --no-fund) allows transitive drift in jose, astro, and wrangler.",
    details:
      "This leaves transitive supply-chain updates unpinned and un-audited, conflicting with docs/ADMIN_THREAT_MODEL.md.",
    recommendation:
      "Generate and commit package-lock.json on Node 22.23.4, switch CI to npm ci, and run a scheduled or PR-level vulnerability check.",
    targetTrack: "Track 1 · Task 1C",
    defaultPrompt:
      "Outline a minimal, clean GitHub Actions CI diff to switch from npm install --no-audit --no-fund to npm ci with high-severity audit checks while keeping CI fast and deterministic.",
  },
  {
    id: "OPS-02",
    title: "health.ts logs raw exception objects and lacks route test coverage",
    severity: "Low",
    category: "App & Supply Chain",
    files: ["src/pages/health.ts"],
    summary:
      "console.error logs raw error objects on probe failure, every request runs SELECT 1 against D1 without caching/rate-limiting, and /health is untested.",
    details:
      "Unlike require-admin.js (which logs fixed '[admin-gate] unavailable'), health.ts passes the full error object to console.error.",
    recommendation:
      "Extract a testable health-route helper, log a fixed redacted marker, and cover / and /health in unit and smoke checks.",
    targetTrack: "Track 1 · Task 1B",
    defaultPrompt:
      "Draft a testable src/lib/health/health-route.js module mirroring src/lib/auth/admin-route.js so /health can be unit-tested with failing D1 bindings and emits redacted logs.",
  },
  {
    id: "OPS-03",
    title: "tsconfig.json does not type-check .js auth and repository modules",
    severity: "Low",
    category: "App & Supply Chain",
    files: ["tsconfig.json", "src/lib/auth/*.js", "src/lib/opportunities/repository.js"],
    summary:
      "astro/tsconfigs/strict omits checkJs: true, so JSDoc contracts in core .js security and DB modules are not validated by npm run check.",
    details:
      "Type drift inside JSDoc-annotated .js helpers can pass astro check silently.",
    recommendation:
      "Enable checkJs: true in tsconfig.json in Task 1C and resolve any surfaced JSDoc or @types/node mismatches.",
    targetTrack: "Track 1 · Task 1C",
    defaultPrompt:
      "Identify potential type errors that enabling checkJs: true in tsconfig.json might surface across src/lib/auth/*.js and src/lib/opportunities/repository.js, and how to fix them cleanly.",
  },
  {
    id: "TEST-01",
    title: "Hardcoded ports in access-runtime.test.js and missing SIGKILL timeout in smoke script",
    severity: "Low",
    category: "Tests & CI",
    files: ["tests/access-runtime.test.js", "scripts/admin-worker-smoke.js"],
    summary:
      "access-runtime.test.js binds fixed ports 8791–8793 via npx; admin-worker-smoke.js lacks a SIGKILL fallback timeout if wrangler dev hangs.",
    details:
      "Fixed ports cause EADDRINUSE collisions in parallel or shared environments, while an unguarded SIGTERM wait can hang CI.",
    recommendation:
      "Adopt reservePort() + process.execPath local Astro invocation in access-runtime.test.js and add a 3s SIGKILL fallback in stopWorker.",
    targetTrack: "Track 1 · Task 1C",
    defaultPrompt:
      "Provide a clean implementation of reservePort() and guarded stopWorker() with a 3-second SIGKILL timeout for tests/access-runtime.test.js and scripts/admin-worker-smoke.js.",
  },
  {
    id: "TEST-02",
    title: "Missing index and FK re-assertions after 0001–0003 to 0004 upgrade",
    severity: "Low",
    category: "Tests & CI",
    files: ["tests/bootstrap-guard.test.js"],
    summary:
      "Upgrade test checks row preservation and WITHOUT ROWID, but does not re-assert recreated audit indexes or RESTRICT foreign keys.",
    details:
      "Tracked as STAGE4B-ROWID-UPGRADE-ASSERTIONS in the task register.",
    recommendation:
      "Add PRAGMA index_list, PRAGMA index_info, and PRAGMA foreign_key_list assertions post-0004 in tests/bootstrap-guard.test.js.",
    targetTrack: "Track 1 · Task 1C",
    defaultPrompt:
      "Write exact SQLite PRAGMA index_list, PRAGMA index_info, and PRAGMA foreign_key_list assertions for tests/bootstrap-guard.test.js after applying migration 0004.",
  },
  {
    id: "DOC-01",
    title: "Documentation drift across specs, threat model, roadmap, and task register",
    severity: "Low",
    category: "Docs Drift",
    files: [
      "docs/security/STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md",
      "docs/ADMIN_THREAT_MODEL.md",
      "docs/ARCHITECTURE.md",
      "docs/ROADMAP.md",
      "docs/STAGE_4_SECURE_ADMIN_PLAN.md",
      "docs/development/TASK-REGISTER.md",
    ],
    summary:
      "Several docs still state no admin routes exist or that wrangler.jsonc holds a placeholder D1 ID, predating PR #50, PR #57, and PR #65 review state.",
    details:
      "TASK-REGISTER.md also lists COORD-PR62-PR64-POSTMERGE-RECONCILIATION as Review required despite CHANGES REQUESTED on PR #65.",
    recommendation:
      "Close PR #65 first, settle PR44-G-2 scope, then land a clean Docs Reconciliation PR aligning every status marker with main.",
    targetTrack: "Track 4 · Docs Sync",
    defaultPrompt:
      "Draft a checklist of every exact section across docs/security/STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md, docs/ADMIN_THREAT_MODEL.md, docs/ARCHITECTURE.md, and docs/ROADMAP.md that must be updated to reconcile PR #50, PR #57, and PR #65.",
  },
];

export const ROADMAP_TASKS: RoadmapTask[] = [
  {
    id: "TASK-0-PR65",
    track: "Track 0 · Prerequisites",
    taskCode: "COORD-PR62-PR64-POSTMERGE-RECONCILIATION",
    title: "Resolve PR #65 review findings & merge reconciliation",
    scope: "Docs Only",
    files: ["docs/development/TASK-REGISTER.md", "docs/development/HANDOVER-LOG.md"],
    summary:
      "Address the 3 blocking findings from comment #7789146724 on head 2c9a093aff0f2d2e121a0ee7a119acb3f635ee24 and sync TASK-REGISTER.md.",
    checklist: [
      "Fix all 3 blocking items on PR #65",
      "Update TASK-REGISTER.md status from stale Review required",
      "Pass CI and obtain fresh exact-head independent review before merge",
    ],
    acceptanceCriteria:
      "PR #65 merged cleanly to main with matching TASK-REGISTER and HANDOVER-LOG state.",
    defaultPrompt:
      "What verification checks should be run after merging PR #65 to ensure TASK-REGISTER.md, HANDOVER-LOG.md, and open Track 1/2 branches have zero merge-base drift?",
  },
  {
    id: "TASK-1A",
    track: "Track 1 · Local/CI Hardening",
    taskCode: "STAGE4B-AUTH-VALIDATION-AND-ADMIN-METHOD-HARDENING",
    title: "Auth claim validation & /admin non-GET method safety",
    scope: "Local / CI",
    files: [
      "src/lib/auth/identity-claims.js",
      "src/lib/auth/cloudflare-access-jwt.js",
      "src/lib/auth/admin-route.js",
      "src/pages/admin/index.ts",
      "scripts/admin-worker-smoke.js",
    ],
    summary:
      "Unify D1-compatible Unicode/NUL/ASCII-whitespace validation in identity-claims.js and return 405 + security headers on non-GET /admin requests.",
    checklist: [
      "Create shared validator with isWellFormed(), code-point count <= 512/255/254, no NUL, ASCII whitespace test",
      "Export ALL fallback returning 405 Allow: GET + RESPONSE_HEADERS on /admin",
      "Add malformed JWT and POST /admin checks + 3s SIGKILL fallback in admin-worker-smoke.js",
    ],
    acceptanceCriteria:
      "npm run validate passes; 255-code-point astral subjects pass and 256 fail; non-GET /admin emits no-store and noindex headers.",
    defaultPrompt:
      "Review Task 1A (identity-claims.js + /admin ALL fallback) for subtle edge cases in Cloudflare Workers runtime, including case-insensitive HTTP methods, HEAD requests, and UTF-16 surrogate pairs.",
  },
  {
    id: "TASK-1B",
    track: "Track 1 · Local/CI Hardening",
    taskCode: "PHASE1-REPOSITORY-AND-HEALTH-HARDENING",
    title: "Public repository validation, /health redaction & local-D1 tests",
    scope: "Local / CI",
    files: [
      "src/lib/opportunities/repository.js",
      "src/pages/health.ts",
      "tests/opportunity-repository.test.js",
    ],
    summary:
      "Guard listPublishedOpportunities against null/non-string inputs, short-circuit invalid categories, add local-D1 tests across all 9 statuses, and redact /health logs.",
    checklist: [
      "Validate filters object, category allowlist, and trimmed province string",
      "Run getPlatformProxy local-D1 tests asserting only published rows surface",
      "Capture EXPLAIN QUERY PLAN baseline for closing_date sorting",
      "Extract testable health handler with fixed redacted error log",
    ],
    acceptanceCriteria:
      "Null or invalid filters never trigger D1 errors; invalid categories consume 0 D1 reads; /health emits zero raw exception text.",
    defaultPrompt:
      "Design the complete getPlatformProxy local-D1 test suite for src/lib/opportunities/repository.js covering all 9 opportunity statuses, limit clamping (1..50), category allowlist short-circuiting, and EXPLAIN QUERY PLAN assertions.",
  },
  {
    id: "TASK-1C",
    track: "Track 1 · Local/CI Hardening",
    taskCode: "DEV-CI-TEST-ISOLATION-AND-LOCKFILE",
    title: "Ephemeral test ports, 0004 upgrade PRAGMAs, checkJs & lockfile",
    scope: "Local / CI",
    files: [
      "tests/access-runtime.test.js",
      "tests/bootstrap-guard.test.js",
      "tsconfig.json",
      "package-lock.json",
      ".github/workflows/ci.yml",
    ],
    summary:
      "Eliminate hardcoded ports 8791–8793, finish STAGE4B-ROWID-UPGRADE-ASSERTIONS, test checkJs: true, and commit package-lock.json for npm ci.",
    checklist: [
      "Use reservePort() and process.execPath local Astro CLI in access-runtime.test.js",
      "Assert 0004 recreated indexes and RESTRICT FKs via PRAGMA in bootstrap-guard.test.js",
      "Enable checkJs: true in tsconfig.json and verify npm run check",
      "Commit package-lock.json and switch CI to npm ci + vulnerability check",
    ],
    acceptanceCriteria:
      "Zero port collisions across test runs; 0004 upgrade assertions pass; npm run validate succeeds cleanly under npm ci.",
    defaultPrompt:
      "What risks should we check when generating package-lock.json and enabling checkJs: true in tsconfig.json alongside Astro strict mode?",
  },
  {
    id: "TASK-2",
    track: "Track 2 · Bootstrap Endpoint",
    taskCode: "STAGE4B-BOOTSTRAP-ENDPOINT",
    title: "Fail-closed POST /admin/bootstrap with atomic 4-statement DB.batch()",
    scope: "Local / CI",
    files: [
      "src/lib/auth/bootstrap.js",
      "src/pages/admin/bootstrap.ts",
      "src/env.d.ts",
      "tests/bootstrap-endpoint.test.js",
    ],
    summary:
      "Implement the 11-step fail-closed first-owner bootstrap endpoint matching STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md once D-6 max age is Owner-approved.",
    checklist: [
      "Gate behind BOOTSTRAP_ENABLED === 'true' + all required env vars (404 zero D1 reads otherwise)",
      "Enforce POST, application/json <= 256B empty object {}, Origin + Sec-Fetch-Site + custom header",
      "Verify Access JWT without keySet injection + D-6 iat & maxTokenAgeSeconds + exact allowlist",
      "Execute 4-statement DB.batch() + strict postconditions + read-only reconciliation (no auto-retry)",
    ],
    acceptanceCriteria:
      "Passes 20-way local-D1 concurrency race, existing non-owner/disabled-owner refusal, astral 255/256 bounds, and all reconciliation branches.",
    defaultPrompt:
      "Walk through the failure modes in Step 10 & Step 11 of STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md when DB.batch() throws an ambiguous network/D1 timeout error. Verify how the read-only reconciliation prevents duplicate owners or split audit states.",
  },
  {
    id: "TASK-3",
    track: "Track 3 · Admin Application Layer",
    taskCode: "STAGE4B-ADMIN-APPLICATION-LAYER",
    title: "Actor-aware authz, CSRF middleware, audit ledger & account lifecycle",
    scope: "Local / CI",
    files: [
      "src/lib/auth/require-admin.js",
      "src/lib/audit/repository.js",
      "src/pages/api/admin/*",
    ],
    summary:
      "Add actor-attributed authorization, shared CSRF/CSP wrapper, append-only audit batch builders, and Owner-only admin account provisioning.",
    checklist: [
      "Expose authorizeAdminRequest returning { ok: true, admin: { id, role }, identity }",
      "Centralize Origin + Sec-Fetch-Site + synchronizer/header CSRF checks for mutations",
      "Build composable append-only admin_audit_events statement builders for DB.batch()",
      "Provision new accounts disabled by default; update admin_users.updated_at explicitly",
    ],
    acceptanceCriteria:
      "Every state-changing admin action writes an atomic audit event in the same D1 batch and enforces Owner separation-of-duties rules.",
    defaultPrompt:
      "Design the composable DB.batch() audit ledger pattern and separation-of-duties enforcement for Owner-managed admin provisioning and Stage 5 opportunity publishing.",
  },
  {
    id: "TASK-4A",
    track: "Track 4 · Docs Reconciliation",
    taskCode: "STAGE4B-BOOTSTRAP-SPEC-ACCEPTANCE-STATUS-RECONCILIATION",
    title: "Reconcile design specs, threat model, and roadmap with main",
    scope: "Docs Only",
    files: [
      "docs/security/STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md",
      "docs/ADMIN_THREAT_MODEL.md",
      "docs/ARCHITECTURE.md",
      "docs/ROADMAP.md",
      "docs/STAGE_4_SECURE_ADMIN_PLAN.md",
    ],
    summary:
      "Remove stale assertions that no admin route exists or that wrangler.jsonc database_id is a placeholder, and align PR44-G-2 acceptance metadata.",
    checklist: [
      "Update STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md status line, Section 2 bullet 6, and Section 10 item 13",
      "Align ADMIN_THREAT_MODEL, ARCHITECTURE, ROADMAP, and STAGE_4_SECURE_ADMIN_PLAN with PR #50 and PR #57",
      "Refresh AI_AGENT_COORDINATION.md Section 11 baseline snapshot",
    ],
    acceptanceCriteria:
      "Zero contradictory statements about /admin route existence or D1 database_id across docs/.",
    defaultPrompt:
      "Summarize the exact consistency invariants to verify across all docs/ files after reconciling PR #50, PR #57, and PR44-G-2.",
  },
  {
    id: "TASK-4B",
    track: "Track 4 · Live Ops Gates",
    taskCode: "PRE-LIVE-CLOUDFLARE-AND-STAGING-GATES",
    title: "Remote D1 Wrangler list, Free-tier audit, ADR-0001 staging & bootstrap run",
    scope: "Live Ops",
    files: ["wrangler.jsonc"],
    summary:
      "Execute Owner-approved live operational checks: remote D1 migration verification, Access Free-tier confirmation, staging JWT/CPU proof, and single-shot bootstrap + route removal.",
    checklist: [
      "Run read-only: wrangler d1 migrations list careeropportunities --remote (0 pending)",
      "Verify Workers Free, D1 Free, Access Free (<50 users), and IdP/session settings in dashboard",
      "Finalize D-7 Owner Recovery Runbook in private vault outside GitHub",
      "Prove real Cf-Access-Jwt-Assertion, JWKS rotation, and <10ms CPU in Access-protected staging",
      "Run single POST bootstrap, verify GET /admin Owner lookup, disable flags, and merge removal PR",
    ],
    acceptanceCriteria:
      "All remote migrations verified, staging CPU < 10 ms proven, Owner bootstrapped, and temporary bootstrap route removed per ADR-0002 D-4.",
    defaultPrompt:
      "Provide a strict step-by-step live operator checklist and rollback/abort triggers for the ADR-0001 staging proof and controlled first-owner bootstrap execution.",
  },
];

export const OWNER_GATES: OwnerGateItem[] = [
  {
    id: "GATE-D6",
    code: "D-6",
    title: "Approve exact bootstrap maxTokenAgeSeconds",
    description:
      "Inspect Cloudflare Access application & global session lifetime in the dashboard, verify re-auth behavior, and lock an integer maxTokenAgeSeconds for bootstrap.",
    blockingTarget: "Unblocks Track 2 (STAGE4B-BOOTSTRAP-ENDPOINT)",
  },
  {
    id: "GATE-D7-R1",
    code: "D-7 · R-1",
    title: "Confirm Cloudflare Access IdP & recovery model",
    description:
      "Record the exact Access Identity Provider and reconcile how its recovery flow avoids relying solely on email-inbox control as Owner proof.",
    blockingTarget: "Unblocks private Owner Recovery Runbook",
  },
  {
    id: "GATE-D7-R2",
    code: "D-7 · R-2",
    title: "Define authorised read-only Tier 1 D1 verification",
    description:
      "Specify the read-only verification command/method to confirm existing Owner mapping and audit state prior to any recovery step.",
    blockingTarget: "Unblocks private Owner Recovery Runbook",
  },
  {
    id: "GATE-SOD",
    code: "SoD Policy",
    title: "Confirm single-Owner separation-of-duties exception",
    description:
      "Confirm whether self-approval is permitted strictly while active owner + reviewer count == 1 with an explicit override audit event.",
    blockingTarget: "Unblocks Track 3 & Stage 5 editorial publishing",
  },
  {
    id: "GATE-PR44-G2",
    code: "PR44-G-2",
    title: "Confirm spec reconciliation scope",
    description:
      "Decide whether STAGE4B-BOOTSTRAP-SPEC-ACCEPTANCE-STATUS-RECONCILIATION updates only status/Section 10.13 or also reconciles Section 10.1–10.12 and Section 11.",
    blockingTarget: "Unblocks Track 4 Docs Reconciliation PR",
  },
  {
    id: "GATE-HOSTING",
    code: "Hosting & Visibility",
    title: "Confirm workers.dev plan & GitHub repo visibility",
    description:
      "Confirm staging/production *.workers.dev strategy (reconciling workers_dev: false in wrangler.jsonc) and resolve public vs private GitHub visibility.",
    blockingTarget: "Unblocks Track 4 Staging & Deployment",
  },
];

export const BOOTSTRAP_PIPELINE_STEPS: BootstrapStepSpec[] = [
  {
    stepNumber: 1,
    title: "Feature & Required Config Presence Gate",
    failureResponse: "404 { error: 'Not found' } · 0 D1 reads",
    requirement:
      "Require BOOTSTRAP_ENABLED === 'true' plus non-empty ACCESS_TEAM_DOMAIN, ACCESS_AUDIENCE, BOOTSTRAP_ALLOWED_ISSUER, BOOTSTRAP_ALLOWED_SUBJECT, APP_ORIGIN, and DB.",
  },
  {
    stepNumber: 2,
    title: "Method & Empty JSON Body Shape Gate",
    failureResponse: "405 Allow: POST / 400 / 415",
    requirement:
      "Allow POST only; require application/json, body <= 256 bytes, and strictly empty plain object {} (reject any role, status, email, issuer, subject, or id).",
  },
  {
    stepNumber: 3,
    title: "Origin & CSRF Request Gate",
    failureResponse: "403 { error: 'Access denied' }",
    requirement:
      "Require exact Origin === canonical(APP_ORIGIN), Sec-Fetch-Site === 'same-origin' if present, and custom confirmation header.",
  },
  {
    stepNumber: 4,
    title: "Config Consistency Gate",
    failureResponse: "404 { error: 'Not found' } · 0 D1 reads",
    requirement:
      "Verify BOOTSTRAP_ALLOWED_ISSUER === normaliseTeamDomain(ACCESS_TEAM_DOMAIN) and BOOTSTRAP_ALLOWED_SUBJECT passes 0002 text constraints.",
  },
  {
    stepNumber: 5,
    title: "Access JWT Verification & D-6 iat Freshness",
    failureResponse: "401 / 403 { error: 'Access denied' }",
    requirement:
      "Call verifyCloudflareAccessRequest without options.keySet; require finite numeric iat, iat <= now + 5s, and (now - iat) <= maxTokenAgeSeconds.",
  },
  {
    stepNumber: 6,
    title: "DB-Compatible Claim Bounds Validation",
    failureResponse: "403 { error: 'Access denied' }",
    requirement:
      "Validate issuer, subject, and email via identity-claims.js (well-formed UTF-16, zero NUL bytes, non-ASCII-whitespace, code-point limits).",
  },
  {
    stepNumber: 7,
    title: "Exact Allowlist Identity Match",
    failureResponse: "403 { error: 'Access denied' }",
    requirement:
      "Require strict byte-for-byte equality on both identity.issuer === BOOTSTRAP_ALLOWED_ISSUER and identity.subject === BOOTSTRAP_ALLOWED_SUBJECT.",
  },
  {
    stepNumber: 8,
    title: "Preflight Existing-State Check",
    failureResponse: "403 { error: 'Access denied' } · 0 D1 writes",
    requirement:
      "Single read checking EXISTS(admin_users) OR EXISTS(admin_audit_events WHERE action='admin.bootstrap_completed' AND outcome='success').",
  },
  {
    stepNumber: 9,
    title: "Atomic 4-Statement DB.batch() Execution",
    failureResponse: "Proceed to Step 11 on error",
    requirement:
      "Conditional INSERT admin_users (role='owner', status='active'), INSERT admin_audit_events, and trailing SELECT read-backs for both rows.",
  },
  {
    stepNumber: 10,
    title: "Strict Postcondition Verification",
    failureResponse: "503 generic indeterminate",
    requirement:
      "Confirm changes === 1 on both inserts and exact field-by-field match of read-back rows including unmodified identity_subject.",
  },
  {
    stepNumber: 11,
    title: "Conservative Read-Only Reconciliation",
    failureResponse: "200 if both committed / 503 indeterminate (never retry)",
    requirement:
      "On thrown DB.batch(), run read-only lookup by (adminId, eventId, issuer, subject), wait tested delay once if absent, and never auto-retry writes.",
  },
];
