import { CalendarClock, Send, ShieldBan, UserCheck } from 'lucide-react';
import type { FollowUpPlan, Lead } from '../shared/types.ts';

interface FollowUpsViewProps {
  followUps: FollowUpPlan[];
  leads: Lead[];
  onRunPlanner: () => Promise<void>;
  onExecuteFollowUp: (id: string) => Promise<void>;
  onOpenLead: (leadId: string) => void;
  planning: boolean;
  executingId: string | null;
}

export function FollowUpsView({
  followUps,
  leads,
  onRunPlanner,
  onExecuteFollowUp,
  onOpenLead,
  planning,
  executingId,
}: FollowUpsViewProps) {
  const optedOutCount = leads.filter((l) => l.consentOptOut).length;
  const pendingCount = followUps.filter((f) => f.status === 'Pending').length;
  const escalatedCount = followUps.filter((f) => f.status === 'Escalated').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Autonomous Follow-Up Decision Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Determines who needs outreach, optimal channel and timing, context carried forward,
            stop-pursuing boundaries, and opt-out consent locks.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunPlanner}
          disabled={planning}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <CalendarClock className="h-4 w-4" />
          {planning ? 'Analyzing Leads with Gemini...' : 'Run Autonomous Planner'}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Pending Follow-Ups</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {pendingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Human AE Escalations</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {escalatedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Opt-Out Blocked</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {optedOutCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Planned Actions</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {followUps.length}
          </div>
        </div>
      </div>

      {/* Follow-up Cards */}
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
        {followUps.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No follow-up recommendations generated yet. Click Run Autonomous Planner above.
          </div>
        ) : (
          followUps.map((fu) => {
            const isBlocked = fu.status === 'Blocked - Opt Out' || fu.decision === 'Stop Pursuing';
            const isSent = fu.status === 'Sent';
            const isEscalated = fu.status === 'Escalated';

            return (
              <div key={fu.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <button
                        type="button"
                        onClick={() => onOpenLead(fu.leadId)}
                        className="font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                      >
                        {fu.leadName}
                      </button>
                      <span className="text-slate-500">· {fu.company}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`font-medium ${
                          isBlocked
                            ? 'text-red-700'
                            : isEscalated
                            ? 'text-amber-700'
                            : isSent
                            ? 'text-emerald-700'
                            : 'text-blue-700'
                        }`}
                      >
                        {fu.decision} ({fu.status})
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Channel: {fu.recommendedChannel}</span>
                      <span aria-hidden="true">·</span>
                      <span>Timing: {fu.timingWindow}</span>
                      <span aria-hidden="true">·</span>
                      <span>Priority: {fu.priority}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isBlocked ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                        <ShieldBan className="h-4 w-4" />
                        Outreach Stopped
                      </span>
                    ) : isSent ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <UserCheck className="h-4 w-4" />
                        Dispatched to Thread
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onExecuteFollowUp(fu.id)}
                        disabled={executingId === fu.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {executingId === fu.id ? 'Sending...' : 'Dispatch Follow-Up'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      Context Carried Forward & Rationale
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {fu.contextCarriedForward}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{fu.rationale}</p>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      Prepared Outreach Message
                    </div>
                    <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
                      {fu.draftMessage}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
