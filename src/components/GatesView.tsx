import React from "react";
import {
  BrainCircuit,
  CheckSquare,
  Square,
  Lock,
  ShieldCheck,
} from "lucide-react";
import {
  BOOTSTRAP_PIPELINE_STEPS,
  OWNER_GATES,
} from "../data/reviewData.ts";

interface GatesViewProps {
  completedGates: Record<string, boolean>;
  gateNotes: Record<string, string>;
  onToggleGate: (id: string) => void;
  onUpdateGateNote: (id: string, note: string) => void;
  onAuditBootstrapPipeline: () => void;
}

export function GatesView({
  completedGates,
  gateNotes,
  onToggleGate,
  onUpdateGateNote,
  onAuditBootstrapPipeline,
}: GatesViewProps) {
  const resolvedCount = OWNER_GATES.filter((g) => completedGates[g.id]).length;

  return (
    <div className="space-y-8">
      {/* Track 0 Owner Decision Gates */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Track 0 Owner Decision Gates
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Explicit Owner sign-offs required before assigning Track 2
              bootstrap implementation, Track 3 separation of duties, or Track 4
              deployments.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
            {resolvedCount} / {OWNER_GATES.length} approved
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {OWNER_GATES.map((gate) => {
            const approved = Boolean(completedGates[gate.id]);
            return (
              <div
                key={gate.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleGate(gate.id)}
                      className="flex items-start gap-2.5 text-left"
                    >
                      {approved ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            {gate.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              approved
                                ? "font-medium text-emerald-700"
                                : "font-medium text-amber-700"
                            }
                          >
                            {approved ? "Approved" : "Pending"}
                          </span>
                        </div>
                        <h2 className="mt-1 text-sm font-semibold text-slate-900">
                          {gate.title}
                        </h2>
                      </div>
                    </button>
                  </div>

                  <p className="mt-2 pl-6.5 text-xs leading-relaxed text-slate-600">
                    {gate.description}
                  </p>
                </div>

                <div className="mt-3 pl-6.5 space-y-2">
                  <div className="text-[11px] font-medium text-slate-500">
                    {gate.blockingTarget}
                  </div>
                  <input
                    type="text"
                    value={gateNotes[gate.id] ?? ""}
                    onChange={(e) => onUpdateGateNote(gate.id, e.target.value)}
                    placeholder="Record decision value or approval ref (e.g. 300s)..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Track 2 11-Step Fail-Closed Pipeline */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Lock className="h-3.5 w-3.5" />
              <span>STAGE4B_BOOTSTRAP_ENDPOINT_SPEC.md</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
              11-Step Fail-Closed Bootstrap Verification Pipeline
            </h2>
          </div>

          <button
            type="button"
            onClick={onAuditBootstrapPipeline}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            Audit Pipeline with High Thinking
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-4 py-2.5 w-16">Step</th>
                <th className="px-4 py-2.5 w-64">Gate / Operation</th>
                <th className="px-4 py-2.5">Fail-Closed Requirement</th>
                <th className="px-4 py-2.5 w-56">Failure / Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {BOOTSTRAP_PIPELINE_STEPS.map((step) => (
                <tr key={step.stepNumber} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-500 tabular-nums align-top">
                    {String(step.stepNumber).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 align-top">
                    {step.title}
                  </td>
                  <td className="px-4 py-3 leading-relaxed text-slate-600 align-top">
                    {step.requirement}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-700 align-top">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      {step.failureResponse}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
