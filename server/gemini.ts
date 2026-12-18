import { GoogleGenAI } from "@google/genai";

export type ThinkingMode = "deep" | "quick";

export interface AnalysisRequest {
  prompt: string;
  mode: ThinkingMode;
  contextTitle?: string;
  contextDetails?: string;
}

export interface AnalysisResult {
  answer: string;
  thoughts: string[];
  model: string;
  thinkingLevel: "high" | "low";
  durationMs: number;
}

const SYSTEM_INSTRUCTION = `You are a Principal Cloud & Application Security Architect advising on the SA Opportunity Platform (-sa-opportunity-platform) codebase.

Platform & Governance Constraints you MUST respect in every answer:
1. Stack: Astro SSR on Cloudflare Workers Static Assets + Cloudflare D1 (SQLite) + Cloudflare Access (Zero Trust JWT assertion via cf-access-jwt-assertion).
2. Zero-Budget Constraint (R0.00): Workers Free (10 ms CPU limit per request), D1 Free (daily row-read/write limits), Access Free (< 50 users), no paid Cloudflare add-ons, no custom domain yet.
3. Auth & Security Boundaries:
   - Never trust unsigned headers like Cf-Access-Authenticated-User-Email or ctx.access.
   - Verify Cf-Access-Jwt-Assertion against team domain JWKS + audience, with exact (identity_issuer, identity_subject) lookups.
   - Generic { error: "Access denied" } (401/403/405/503) with cache-control: private, no-store, x-robots-tag: noindex, nofollow, noarchive, referrer-policy: no-referrer, x-content-type-options: nosniff.
4. D1 Schema & Migration Invariants:
   - Migration 0002: admin_users & admin_audit_events enforce typeof='text', instr(col, char(0))=0, ASCII-only trim(col, char(9,10,11,12,13,32)) >= 1, and code-point bounds (issuer <= 512, subject <= 255, email <= 254).
   - Migration 0004: admin_audit_events is WITHOUT ROWID with BEFORE INSERT/UPDATE/DELETE immutability triggers protecting action='admin.bootstrap_completed' AND outcome='success'.
   - Bootstrap (Track 2): Must remain fail-closed (404 when disabled or misconfigured), enforce D-6 numeric iat + maxTokenAgeSeconds, execute atomic 4-statement DB.batch() with postcondition verification and conservative read-only reconciliation (never auto-retry).
5. Codebase Reality:
   - PR #50 wired GET /admin via require-admin.js, admin-authorization.js, admin-route.js.
   - PR #57 set real D1 database ID 41618209-acbd-4038-85a1-acca8799b9a5 in wrangler.jsonc (workers_dev: false).
   - PR #65 (reconciliation) had CHANGES REQUESTED on head 2c9a093.

Provide concise, concrete, technically exact engineering recommendations. Include exact SQL, TypeScript/JavaScript patterns, edge-case failure modes, and verification checks when relevant. Keep prose crisp and well-structured.`;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error(
      "GEMINI_API_KEY is missing. Add your Gemini API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export async function runEngineeringAnalysis(
  req: AnalysisRequest
): Promise<AnalysisResult> {
  const ai = createGeminiClient();
  const model = "gemini-4-hydrogen";
  const thinkingLevel = req.mode === "quick" ? "low" : "high";

  const sections: string[] = [];
  if (req.contextTitle) {
    sections.push(`Focused Item: ${req.contextTitle}`);
  }
  if (req.contextDetails) {
    sections.push(`Technical Context:\n${req.contextDetails}`);
  }
  sections.push(`Engineering Query:\n${req.prompt}`);

  const startedAt = Date.now();
  const interaction = await ai.interactions.create({
    model,
    input: sections.join("\n\n"),
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: {
      thinking_level: thinkingLevel,
    },
    store: false,
  });
  const durationMs = Date.now() - startedAt;

  const thoughts: string[] = [];
  const outputParts: string[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type === "thought" && Array.isArray(step.summary)) {
      const thoughtText = step.summary
        .filter(
          (block): block is { type: "text"; text: string } =>
            block.type === "text" && typeof block.text === "string"
        )
        .map((block) => block.text)
        .join("");
      if (thoughtText.trim().length > 0) {
        thoughts.push(thoughtText.trim());
      }
    } else if (step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === "text" && typeof block.text === "string") {
          outputParts.push(block.text);
        }
      }
    }
  }

  const answer =
    (interaction.output_text && interaction.output_text.trim().length > 0
      ? interaction.output_text
      : outputParts.join("")) || "";

  if (!answer.trim()) {
    throw new Error("Model returned an empty response.");
  }

  return {
    answer: answer.trim(),
    thoughts,
    model,
    thinkingLevel,
    durationMs,
  };
}
