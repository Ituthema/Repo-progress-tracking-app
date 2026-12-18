import React, { useState } from "react";
import {
  BrainCircuit,
  CheckSquare,
  Square,
  ArrowRight,
  GitBranch,
} from "lucide-react";
import {
  ROADMAP_TASKS,
  REVIEW_FINDINGS,
  OWNER_GATES,
  type FindingResolution,
  type RoadmapTask,
} from "../data/reviewData.ts";

interface OverviewViewProps {
  findingStatuses: Record<string, FindingResolution>;
  completedChecklistItems: Record<string, boolean>;
  completedGates: Record<string, boolean>;
  onToggleChecklistItem: (taskId: string, idx: number) => void;
  onAnalyzeTask: (task: RoadmapTask) => void;
  onNavigateTab: (tab: "overview" | "findings" | "analyzer" | "gates") => void;
}

const SCOPE_STYLES: Record<RoadmapTask["scope"], string> = {
  "Local / CI": "text-slate-700",
  "Docs Only": "text-amber-700",
  "Owner Gate": "text-amber-700",
  "Live Ops": "text-red-700",
};

export function OverviewView({
  findingStatuses,
  completedChecklistItems,
  completedGates,
  onToggleChecklistItem,
  onAnalyzeTask,
  onNavigateTab,
}: OverviewViewProps) {
  const [trackFilter, setTrackFilter] = useState<string>("All");

  const openFindingsCount = REVIEW_FINDINGS.filter(
    (f) => (findingStatuses[f.id] ?? "Open") !== "Resolved"
  ).length;
  const mediumOpenCount = REVIEW_FINDINGS.filter(
    (f) =>
      f.severity === "Medium" &&
      (findingStatuses[f.id] ?? "Open") !== "Resolved"
  ).length;
  const pendingGatesCount = OWNER_GATES.filter(
    (g) => !completedGates[g.id]
  ).length;

  const totalChecklistCount = ROADMAP_TASKS.reduce(
    (acc, task) => acc + task.checklist.length,
    0
  );
  const doneChecklistCount = ROADMAP_TASKS.reduce(
    (acc, task) =>
      acc +
      task.checklist.filter(
        (_, idx) => completedChecklistItems[`${task.id}:${idx}`]
      ).length,
    0
  );

  const trackFilters = [
    "All",
    "Track 0",
    "Track 1",
    "Track 2",
    "Track 3",
    "Track 4",
  ];

  const visibleTasks =
    trackFilter === "All"
      ? ROADMAP_TASKS
      : ROADMAP_TASKS.filter((t) => t.track.startsWith(trackFilter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Execution Roadmap &amp; Engineering Summary
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Stage-gated plan for{" "}
            <span className="font-mono text-xs text-slate-800">
              Ituthema/-sa-opportunity-platform
            </span>{" "}
            under Cloudflare Free-tier (R0.00) and fail-closed security gates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab("findings")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          Inspect all {REVIEW_FINDINGS.length} review findings
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Open Review Findings
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {openFindingsCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              of {REVIEW_FINDINGS.length} total
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Medium Severity Open
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {mediumOpenCount}
            </span>
            <span className="text-xs text-slate-500">
              auth, D1, supply-chain
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Owner Gates Pending
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {pendingGatesCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              of {OWNER_GATES.length} Track 0 gates
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Task Checklist Progress
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {doneChecklistCount}/{totalChecklistCount}
            </span>
            <span className="text-xs text-slate-500">steps verified</span>
          </div>
        </div>
      </div>

      {/* Track segmented filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
          {trackFilters.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => setTrackFilter(label)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                trackFilter === label
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          Showing {visibleTasks.length} execution{" "}
          {visibleTasks.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {/* Execution tasks */}
      <div className="space-y-4">
        {visibleTasks.map((task) => {
          const checkedCount = task.checklist.filter(
            (_, idx) => completedChecklistItems[`${task.id}:${idx}`]
          ).length;

          return (
            <div
              key={task.id}
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {task.track}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium ${SCOPE_STYLES[task.scope]}`}>
                      {task.scope}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <GitBranch className="h-3 w-3" />
                      {task.taskCode}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                    {task.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {task.summary}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {checkedCount}/{task.checklist.length} done
                  </span>
                  <button
                    type="button"
                    onClick={() => onAnalyzeTask(task)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <BrainCircuit className="h-3.5 w-3.5 text-slate-700" />
                    Deep Analyze
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-2 lg:col-span-7">
                  {task.checklist.map((item, idx) => {
                    const checked = Boolean(
                      completedChecklistItems[`${task.id}:${idx}`]
                    );
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onToggleChecklistItem(task.id, idx)}
                        className="flex w-full items-start gap-2.5 rounded-md py-1 text-left transition-colors hover:bg-slate-50"
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span
                          className={`text-xs leading-relaxed ${
                            checked
                              ? "text-slate-400 line-through"
                              : "text-slate-700"
                          }`}
                        >
                          {item}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 border-t border-slate-100 pt-3 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      Target Files
                    </div>
                    <div className="mt-1 font-mono text-xs leading-relaxed text-slate-700">
                      {task.files.join(" · ")}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      Acceptance Criteria
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {task.acceptanceCriteria}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
