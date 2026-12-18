import { useEffect, useState } from "react";
import {
  BrainCircuit,
  ClipboardCheck,
  LayoutList,
  Lock,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  OWNER_GATES,
  REVIEW_FINDINGS,
  ROADMAP_TASKS,
  type FindingResolution,
  type ReviewFinding,
  type RoadmapTask,
} from "./data/reviewData.ts";
import { OverviewView } from "./components/OverviewView.tsx";
import { FindingsView } from "./components/FindingsView.tsx";
import {
  DeepAnalyzerView,
  type SavedAnalysis,
} from "./components/DeepAnalyzerView.tsx";
import { GatesView } from "./components/GatesView.tsx";

type TabId = "overview" | "findings" | "analyzer" | "gates";

interface PersistedState {
  findingStatuses: Record<string, FindingResolution>;
  completedChecklistItems: Record<string, boolean>;
  completedGates: Record<string, boolean>;
  gateNotes: Record<string, string>;
  analysisHistory: SavedAnalysis[];
}

const STORAGE_KEY = "saop_review_workbench_v1";

const DEFAULT_STATE: PersistedState = {
  findingStatuses: {},
  completedChecklistItems: {},
  completedGates: {},
  gateNotes: {},
  analysisHistory: [],
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      findingStatuses:
        parsed.findingStatuses && typeof parsed.findingStatuses === "object"
          ? parsed.findingStatuses
          : {},
      completedChecklistItems:
        parsed.completedChecklistItems &&
        typeof parsed.completedChecklistItems === "object"
          ? parsed.completedChecklistItems
          : {},
      completedGates:
        parsed.completedGates && typeof parsed.completedGates === "object"
          ? parsed.completedGates
          : {},
      gateNotes:
        parsed.gateNotes && typeof parsed.gateNotes === "object"
          ? parsed.gateNotes
          : {},
      analysisHistory: Array.isArray(parsed.analysisHistory)
        ? parsed.analysisHistory.slice(0, 20)
        : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [state, setState] = useState<PersistedState>(loadInitialState);

  const [analyzerSeed, setAnalyzerSeed] = useState<{
    prompt: string;
    contextTitle: string;
    contextDetails: string;
    mode: "deep" | "quick";
    runKey: number;
  }>({
    prompt: "",
    contextTitle: "",
    contextDetails: "",
    mode: "deep",
    runKey: 0,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const resolvedFindingsCount = REVIEW_FINDINGS.filter(
    (f) => state.findingStatuses[f.id] === "Resolved"
  ).length;
  const approvedGatesCount = OWNER_GATES.filter(
    (g) => state.completedGates[g.id]
  ).length;
  const totalChecklists = ROADMAP_TASKS.reduce(
    (acc, t) => acc + t.checklist.length,
    0
  );
  const completedChecklists = ROADMAP_TASKS.reduce(
    (acc, t) =>
      acc +
      t.checklist.filter(
        (_, idx) => state.completedChecklistItems[`${t.id}:${idx}`]
      ).length,
    0
  );

  const handleAnalyzeFinding = (finding: ReviewFinding) => {
    setAnalyzerSeed((prev) => ({
      prompt: finding.defaultPrompt,
      contextTitle: `${finding.id} · ${finding.title}`,
      contextDetails: `Severity: ${finding.severity} | Category: ${finding.category}\nFiles: ${finding.files.join(", ")}\nSummary: ${finding.summary}\nDetails: ${finding.details}\nRecommendation: ${finding.recommendation}`,
      mode: "deep",
      runKey: prev.runKey + 1,
    }));
    setActiveTab("analyzer");
  };

  const handleAnalyzeTask = (task: RoadmapTask) => {
    setAnalyzerSeed((prev) => ({
      prompt: task.defaultPrompt,
      contextTitle: `${task.taskCode} · ${task.title}`,
      contextDetails: `Track: ${task.track} | Scope: ${task.scope}\nFiles: ${task.files.join(", ")}\nSummary: ${task.summary}\nAcceptance Criteria: ${task.acceptanceCriteria}`,
      mode: "deep",
      runKey: prev.runKey + 1,
    }));
    setActiveTab("analyzer");
  };

  const handleAuditBootstrapPipeline = () => {
    setAnalyzerSeed((prev) => ({
      prompt:
        "Audit the 11-step fail-closed bootstrap pipeline against D1 SQLite trigger invariants (0004 WITHOUT ROWID), D-6 iat freshness, and Step 11 reconciliation. Highlight any subtle bypass or race vectors.",
      contextTitle: "STAGE4B_BOOTSTRAP_ENDPOINT_SPEC · 11-Step Pipeline",
      contextDetails:
        "Covers Steps 1-11: fail-closed 404 config gate, empty JSON {} body <= 256B, Origin + Sec-Fetch-Site + custom header, Access JWT without keySet injection, D-6 iat bounds, exact allowlist, preflight EXISTS check, 4-statement DB.batch(), strict postconditions, and conservative read-only reconciliation.",
      mode: "deep",
      runKey: prev.runKey + 1,
    }));
    setActiveTab("analyzer");
  };

  const handleResetProgress = () => {
    setState(DEFAULT_STATE);
  };

  const navItems: Array<{ id: TabId; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "findings", label: "Findings" },
    { id: "analyzer", label: "Deep Analysis" },
    { id: "gates", label: "Bootstrap Gates" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className="text-left text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            SA Opportunity Platform
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                    active
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("analyzer")}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              Ask Deep Analyzer
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-6 py-6 lg:flex-row">
        {/* Left Sidebar */}
        <aside className="w-full shrink-0 space-y-5 lg:w-64">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="px-2 pb-2 text-xs font-semibold text-slate-500">
              Workspace Views
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTab === "overview"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <LayoutList className="h-3.5 w-3.5" />
                  Overview &amp; Roadmap
                </span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {completedChecklists}/{totalChecklists}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("findings")}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTab === "findings"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Review Findings
                </span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {resolvedFindingsCount}/{REVIEW_FINDINGS.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("analyzer")}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTab === "analyzer"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <BrainCircuit className="h-3.5 w-3.5" />
                  Deep Analysis
                </span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {state.analysisHistory.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("gates")}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTab === "gates"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <Lock className="h-3.5 w-3.5" />
                  Bootstrap &amp; Gates
                </span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {approvedGatesCount}/{OWNER_GATES.length}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ClipboardCheck className="h-3.5 w-3.5 text-slate-600" />
              <span>Repository Baseline</span>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Runtime</dt>
                <dd className="font-mono text-slate-800">Workers + D1</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">CPU Budget</dt>
                <dd className="font-mono text-slate-800 tabular-nums">10 ms</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">D1 Schema</dt>
                <dd className="font-mono text-slate-800">0001–0004</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Active PR</dt>
                <dd className="font-mono text-amber-700 tabular-nums">
                  #65 Review
                </dd>
              </div>
            </dl>
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={handleResetProgress}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Local Checklists
              </button>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1">
          {activeTab === "overview" ? (
            <OverviewView
              findingStatuses={state.findingStatuses}
              completedChecklistItems={state.completedChecklistItems}
              completedGates={state.completedGates}
              onToggleChecklistItem={(taskId, idx) => {
                const key = `${taskId}:${idx}`;
                setState((prev) => ({
                  ...prev,
                  completedChecklistItems: {
                    ...prev.completedChecklistItems,
                    [key]: !prev.completedChecklistItems[key],
                  },
                }));
              }}
              onAnalyzeTask={handleAnalyzeTask}
              onNavigateTab={setActiveTab}
            />
          ) : null}

          {activeTab === "findings" ? (
            <FindingsView
              findingStatuses={state.findingStatuses}
              onChangeStatus={(id, status) => {
                setState((prev) => ({
                  ...prev,
                  findingStatuses: {
                    ...prev.findingStatuses,
                    [id]: status,
                  },
                }));
              }}
              onAnalyzeFinding={handleAnalyzeFinding}
            />
          ) : null}

          {activeTab === "analyzer" ? (
            <DeepAnalyzerView
              initialPrompt={analyzerSeed.prompt}
              initialContextTitle={analyzerSeed.contextTitle}
              initialContextDetails={analyzerSeed.contextDetails}
              initialMode={analyzerSeed.mode}
              autoRunKey={analyzerSeed.runKey}
              history={state.analysisHistory}
              onSaveAnalysis={(entry) => {
                setState((prev) => ({
                  ...prev,
                  analysisHistory: [entry, ...prev.analysisHistory].slice(0, 20),
                }));
              }}
              onDeleteAnalysis={(id) => {
                setState((prev) => ({
                  ...prev,
                  analysisHistory: prev.analysisHistory.filter(
                    (item) => item.id !== id
                  ),
                }));
              }}
            />
          ) : null}

          {activeTab === "gates" ? (
            <GatesView
              completedGates={state.completedGates}
              gateNotes={state.gateNotes}
              onToggleGate={(id) => {
                setState((prev) => ({
                  ...prev,
                  completedGates: {
                    ...prev.completedGates,
                    [id]: !prev.completedGates[id],
                  },
                }));
              }}
              onUpdateGateNote={(id, note) => {
                setState((prev) => ({
                  ...prev,
                  gateNotes: {
                    ...prev.gateNotes,
                    [id]: note,
                  },
                }));
              }}
              onAuditBootstrapPipeline={handleAuditBootstrapPipeline}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}
