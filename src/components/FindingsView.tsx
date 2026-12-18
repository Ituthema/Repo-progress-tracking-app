import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  REVIEW_FINDINGS,
  type FindingCategory,
  type FindingResolution,
  type ReviewFinding,
  type Severity,
} from "../data/reviewData.ts";

interface FindingsViewProps {
  findingStatuses: Record<string, FindingResolution>;
  onChangeStatus: (id: string, status: FindingResolution) => void;
  onAnalyzeFinding: (finding: ReviewFinding) => void;
}

const CATEGORIES: Array<"All" | FindingCategory> = [
  "All",
  "Security & Auth",
  "Database & D1",
  "App & Supply Chain",
  "Tests & CI",
  "Docs Drift",
];

const SEVERITIES: Array<"All" | Severity> = ["All", "Medium", "Low", "Info"];

function SeverityLabel({ severity }: { severity: Severity }) {
  if (severity === "Medium") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Medium
      </span>
    );
  }
  if (severity === "Low") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        Low
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
      <Info className="h-3.5 w-3.5 shrink-0" />
      Info
    </span>
  );
}

export function FindingsView({
  findingStatuses,
  onChangeStatus,
  onAnalyzeFinding,
}: FindingsViewProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All" | FindingCategory>("All");
  const [severity, setSeverity] = useState<"All" | Severity>("All");
  const [expandedId, setExpandedId] = useState<string | null>("AUTH-01");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return REVIEW_FINDINGS.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (severity !== "All" && item.severity !== severity) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.files.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [search, category, severity]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Codebase Review Findings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Static inspection results across authentication, Cloudflare D1
            migrations, repository queries, test suites, and documentation.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {filtered.length} of {REVIEW_FINDINGS.length} shown
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, file path, or keyword..."
            className="w-full rounded-md border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
            {SEVERITIES.map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverity(sev)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  severity === sev
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Findings Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No findings match the current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("All");
                setSeverity("All");
              }}
              className="mt-3 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((finding) => {
              const isExpanded = expandedId === finding.id;
              const status = findingStatuses[finding.id] ?? "Open";

              return (
                <div key={finding.id} className="transition-colors">
                  <div className="flex flex-col gap-2 px-4 py-3 hover:bg-slate-50/70 md:flex-row md:items-center md:justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : finding.id)
                      }
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left md:items-center"
                    >
                      {isExpanded ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 md:mt-0" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 md:mt-0" />
                      )}
                      <span className="w-16 shrink-0 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {finding.id}
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">
                        {finding.title}
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-4 pl-6 md:pl-0 shrink-0">
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {finding.category}
                      </span>
                      <SeverityLabel severity={finding.severity} />
                      <select
                        aria-label={`Resolution status for ${finding.id}`}
                        value={status}
                        onChange={(e) =>
                          onChangeStatus(
                            finding.id,
                            e.target.value as FindingResolution
                          )
                        }
                        className={`rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium focus:border-slate-400 focus:outline-none ${
                          status === "Resolved"
                            ? "text-emerald-700"
                            : status === "In Review"
                              ? "text-amber-700"
                              : "text-slate-700"
                        }`}
                      >
                        <option value="Open">Open</option>
                        <option value="In Review">In Review</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="space-y-3 lg:col-span-8">
                          <div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              Summary &amp; Impact
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-slate-700">
                              {finding.details}
                            </p>
                          </div>
                          <div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              Recommended Fix
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-slate-800">
                              {finding.recommendation}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-3 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                          <div className="space-y-2.5">
                            <div>
                              <div className="text-[11px] font-semibold text-slate-500">
                                Affected Files
                              </div>
                              <div className="mt-1 space-y-0.5 font-mono text-xs text-slate-700">
                                {finding.files.map((file) => (
                                  <div key={file} className="break-all">
                                    {file}
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] font-semibold text-slate-500">
                                Target Roadmap Track
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-800">
                                {status === "Resolved" ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                ) : null}
                                <span>{finding.targetTrack}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onAnalyzeFinding(finding)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                          >
                            <BrainCircuit className="h-3.5 w-3.5" />
                            Analyze with High Thinking
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
