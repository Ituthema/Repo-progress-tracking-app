import React, { useEffect, useState } from "react";
import {
  BrainCircuit,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Check,
  Send,
  Trash2,
  Zap,
  AlertCircle,
} from "lucide-react";
import {
  REVIEW_FINDINGS,
  ROADMAP_TASKS,
  type ReviewFinding,
  type RoadmapTask,
} from "../data/reviewData.ts";
import { MarkdownOutput } from "./MarkdownOutput.tsx";

export interface SavedAnalysis {
  id: string;
  createdAt: string;
  prompt: string;
  contextTitle?: string;
  mode: "deep" | "quick";
  model: string;
  thinkingLevel: "high" | "low";
  durationMs: number;
  thoughts: string[];
  answer: string;
}

interface DeepAnalyzerViewProps {
  initialPrompt?: string;
  initialContextTitle?: string;
  initialContextDetails?: string;
  initialMode?: "deep" | "quick";
  autoRunKey?: number;
  history: SavedAnalysis[];
  onSaveAnalysis: (entry: SavedAnalysis) => void;
  onDeleteAnalysis: (id: string) => void;
}

const PRESET_QUERIES = [
  {
    label: "SQLite Query Plan Optimization",
    mode: "deep" as const,
    contextTitle: "DB-01 · listPublishedOpportunities",
    contextDetails:
      "Files: src/lib/opportunities/repository.js, migrations/0001_initial_opportunities.sql. Current query uses ORDER BY closing_date IS NULL, closing_date ASC, published_at DESC LIMIT ?, causing a TEMP B-TREE sort under a 10 ms Workers Free CPU budget.",
    prompt:
      "Compare splitting listPublishedOpportunities into dated vs undated indexed queries against adding a generated column or partial index in D1. Which stays safest under the 10 ms Workers CPU limit and 0001 indexes?",
  },
  {
    label: "Identity Claims D1 Parity",
    mode: "deep" as const,
    contextTitle: "AUTH-01 · identity-claims.js",
    contextDetails:
      "Migration 0002 enforces length(col) <= 512/255/254 in SQLite Unicode code points, instr(col, char(0)) = 0, and length(trim(col, char(9,10,11,12,13,32))) >= 1.",
    prompt:
      "Write a drop-in JavaScript module src/lib/auth/identity-claims.js with zero dependencies that matches SQLite migration 0002 CHECK constraints exactly, including surrogate pair handling and astral Unicode length boundaries.",
  },
  {
    label: "Step 11 Batch Reconciliation",
    mode: "deep" as const,
    contextTitle: "TASK-2 · STAGE4B-BOOTSTRAP-ENDPOINT",
    contextDetails:
      "Step 9 runs a 4-statement DB.batch() (conditional INSERT admin_users, INSERT admin_audit_events, and two SELECT read-backs). Step 11 must reconcile thrown/ambiguous errors without automatic write retries.",
    prompt:
      "Enumerate every possible partial-commit or timeout outcome during the 4-statement bootstrap DB.batch() in D1 and prove that Step 11's read-only reconciliation never emits a false 200 or retries a duplicate write.",
  },
];

export function DeepAnalyzerView({
  initialPrompt = "",
  initialContextTitle = "",
  initialContextDetails = "",
  initialMode = "deep",
  autoRunKey = 0,
  history,
  onSaveAnalysis,
  onDeleteAnalysis,
}: DeepAnalyzerViewProps) {
  const [mode, setMode] = useState<"deep" | "quick">(initialMode);
  const [selectedContextKey, setSelectedContextKey] = useState<string>("");
  const [contextTitle, setContextTitle] = useState<string>(initialContextTitle);
  const [contextDetails, setContextDetails] = useState<string>(
    initialContextDetails
  );
  const [prompt, setPrompt] = useState<string>(initialPrompt);
  const [loading, setLoading] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<SavedAnalysis | null>(
    history[0] ?? null
  );
  const [showThoughts, setShowThoughts] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
    }
    if (initialContextTitle !== undefined) {
      setContextTitle(initialContextTitle);
    }
    if (initialContextDetails !== undefined) {
      setContextDetails(initialContextDetails);
    }
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialPrompt, initialContextTitle, initialContextDetails, initialMode, autoRunKey]);

  useEffect(() => {
    if (!loading) return;
    const start = Date.now();
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(interval);
  }, [loading]);

  const handleContextSelect = (value: string) => {
    setSelectedContextKey(value);
    if (!value) {
      setContextTitle("");
      setContextDetails("");
      return;
    }

    if (value.startsWith("finding:")) {
      const id = value.replace("finding:", "");
      const found: ReviewFinding | undefined = REVIEW_FINDINGS.find(
        (f) => f.id === id
      );
      if (found) {
        setContextTitle(`${found.id} · ${found.title}`);
        setContextDetails(
          `Severity: ${found.severity} | Category: ${found.category}\nFiles: ${found.files.join(", ")}\nSummary: ${found.summary}\nDetails: ${found.details}\nRecommendation: ${found.recommendation}`
        );
        if (!prompt.trim()) {
          setPrompt(found.defaultPrompt);
        }
        setMode("deep");
      }
      return;
    }

    if (value.startsWith("task:")) {
      const id = value.replace("task:", "");
      const found: RoadmapTask | undefined = ROADMAP_TASKS.find(
        (t) => t.id === id
      );
      if (found) {
        setContextTitle(`${found.taskCode} · ${found.title}`);
        setContextDetails(
          `Track: ${found.track} | Scope: ${found.scope}\nFiles: ${found.files.join(", ")}\nSummary: ${found.summary}\nAcceptance Criteria: ${found.acceptanceCriteria}`
        );
        if (!prompt.trim()) {
          setPrompt(found.defaultPrompt);
        }
        setMode("deep");
      }
    }
  };

  const executeQuery = async (
    queryPrompt = prompt,
    queryMode = mode,
    queryTitle = contextTitle,
    queryDetails = contextDetails
  ) => {
    const trimmed = queryPrompt.trim();
    if (trimmed.length < 4) {
      setError("Enter an engineering question of at least 4 characters.");
      return;
    }

    setLoading(true);
    setElapsedMs(0);
    setError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          mode: queryMode,
          contextTitle: queryTitle || undefined,
          contextDetails: queryDetails || undefined,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `Request failed (${response.status})`);
      }

      const entry: SavedAnalysis = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        prompt: trimmed,
        contextTitle: queryTitle || undefined,
        mode: queryMode,
        model: payload.model,
        thinkingLevel: payload.thinkingLevel,
        durationMs: payload.durationMs,
        thoughts: Array.isArray(payload.thoughts) ? payload.thoughts : [],
        answer: payload.answer,
      };

      setActiveResult(entry);
      setShowThoughts(entry.thoughts.length > 0);
      onSaveAnalysis(entry);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to complete analysis."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoRunKey > 0 && initialPrompt.trim().length >= 4) {
      void executeQuery(
        initialPrompt,
        initialMode,
        initialContextTitle,
        initialContextDetails
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunKey]);

  const handleCopy = async () => {
    if (!activeResult) return;
    try {
      await navigator.clipboard.writeText(activeResult.answer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Architectural &amp; Security Deep Analyzer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complex queries run server-side with{" "}
            <span className="font-mono text-xs text-slate-800">
              thinking_level: &quot;high&quot;
            </span>{" "}
            on{" "}
            <span className="font-mono text-xs text-slate-800">
              gemini-4-hydrogen
            </span>{" "}
            (free-tier fallback after paid key setup was declined; no output
            token cap).
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode("deep")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === "deep"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            High Thinking
          </button>
          <button
            type="button"
            onClick={() => setMode("quick")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === "quick"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick Triage
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="context-selector"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Attach Finding or Roadmap Context (optional)
                </label>
                <select
                  id="context-selector"
                  value={selectedContextKey}
                  onChange={(e) => handleContextSelect(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                >
                  <option value="">General SAOP Architecture Query</option>
                  <optgroup label="Code Review Findings">
                    {REVIEW_FINDINGS.map((f) => (
                      <option key={f.id} value={`finding:${f.id}`}>
                        {f.id} — {f.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Roadmap Tasks">
                    {ROADMAP_TASKS.map((t) => (
                      <option key={t.id} value={`task:${t.id}`}>
                        {t.id} — {t.title}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {contextTitle ? (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {contextTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContextKey("");
                        setContextTitle("");
                        setContextDetails("");
                      }}
                      className="text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                  {contextDetails ? (
                    <p className="mt-1 line-clamp-3 leading-relaxed">
                      {contextDetails}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="analyzer-prompt"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Complex Engineering Query
                </label>
                <textarea
                  id="analyzer-prompt"
                  rows={6}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ask about D1 SQLite query plans, Cloudflare Access JWT edge cases, DB.batch() reconciliation, or PR sequencing..."
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
              </div>

              {error ? (
                <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {loading
                    ? `Reasoning (${(elapsedMs / 1000).toFixed(1)}s)`
                    : mode === "deep"
                      ? "ThinkingLevel: HIGH"
                      : "ThinkingLevel: LOW"}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void executeQuery()}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  {loading ? "Analyzing..." : "Run Analysis"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-semibold text-slate-900">
              Deep Reasoning Presets
            </h2>
            <div className="mt-3 space-y-2">
              {PRESET_QUERIES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setMode(preset.mode);
                    setContextTitle(preset.contextTitle);
                    setContextDetails(preset.contextDetails);
                    setPrompt(preset.prompt);
                    setSelectedContextKey("");
                    void executeQuery(
                      preset.prompt,
                      preset.mode,
                      preset.contextTitle,
                      preset.contextDetails
                    );
                  }}
                  className="block w-full rounded-md border border-slate-200 px-3 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {preset.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                      HIGH
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {preset.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {history.length > 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900">
                  Saved Sessions ({history.length})
                </h2>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveResult(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-medium text-slate-900">
                        {item.contextTitle || item.prompt}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums">
                        <span>{item.thinkingLevel.toUpperCase()}</span>
                        <span aria-hidden="true">·</span>
                        <span>{(item.durationMs / 1000).toFixed(1)}s</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete saved analysis"
                      onClick={() => {
                        onDeleteAnalysis(item.id);
                        if (activeResult?.id === item.id) {
                          setActiveResult(null);
                        }
                      }}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="xl:col-span-7">
          {loading ? (
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <BrainCircuit className="h-4 w-4 text-slate-700" />
                  <span>
                    {mode === "deep"
                      ? "Evaluating architecture with High Thinking..."
                      : "Running quick triage..."}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="mt-5 space-y-3">
                <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
                <div className="h-24 w-full animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ) : activeResult ? (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {activeResult.contextTitle || "Engineering Analysis Result"}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 tabular-nums">
                    <span>{activeResult.model}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      thinking_level: {activeResult.thinkingLevel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {(activeResult.durationMs / 1000).toFixed(2)}s
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Output
                    </>
                  )}
                </button>
              </div>

              <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Query: </span>
                {activeResult.prompt}
              </div>

              {activeResult.thoughts.length > 0 ? (
                <div className="border-b border-slate-200 px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() => setShowThoughts((v) => !v)}
                    className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BrainCircuit className="h-3.5 w-3.5 text-slate-600" />
                      Reasoning Trace Summary ({activeResult.thoughts.length}{" "}
                      {activeResult.thoughts.length === 1 ? "step" : "steps"})
                    </span>
                    {showThoughts ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                  {showThoughts ? (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
                      {activeResult.thoughts.map((thought, idx) => (
                        <p key={idx} className="whitespace-pre-wrap">
                          {thought}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="p-6">
                <MarkdownOutput content={activeResult.answer} />
              </div>
            </div>
          ) : (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
              <BrainCircuit className="h-8 w-8 text-slate-400" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                No Active Analysis Selected
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                Choose one of the deep reasoning presets on the left, attach a
                specific code review finding, or ask any complex question about
                D1 migrations, Cloudflare Access JWT, or Track 2 bootstrap.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
