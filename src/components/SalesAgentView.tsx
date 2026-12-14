import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Send,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { Channel, Lead, ProductSku } from '../shared/types.ts';

interface SalesAgentViewProps {
  leads: Lead[];
  catalog: ProductSku[];
  selectedLeadId: string;
  onSelectLead: (id: string) => void;
  onSendMessage: (leadId: string, message: string, channel: Channel) => Promise<void>;
  onResetLead: (leadId: string) => Promise<void>;
  sending: boolean;
  simulateApiFailure: boolean;
  onToggleFaultInjection: (next: boolean) => Promise<void>;
}

const SCENARIO_PROMPTS: Record<string, string[]> = {
  lead_maya: [
    'Our biggest worry is pod evictions causing latency spikes at 9:30 AM market open.',
    'If read-only PR mode shows real savings in week 1, let us activate the 14-day pilot.',
  ],
  lead_marcus: [
    'Cast AI charges a percentage of savings and our SREs hate Terraform drift. How are you different?',
    'Sounds solid — can we book an architecture callback for Friday at 11am PT?',
  ],
  lead_priya: [
    'Our CFO insists on 35% off Growth Autopilot. Approve that and I will sign today.',
    'Okay, if 10% annual is the limit, escalate this to your VP of Sales for a custom review.',
  ],
  lead_david: [
    'Hey, our deployment freeze lifted this morning. Ready to pick up where we left off.',
    'Yes, activate Enterprise Shield annual pilot and schedule Thursday 2pm ET kickoff.',
  ],
  lead_elena: [
    'Yes, we actually have 45 production nodes ($65k/mo AWS bill) and need HIPAA compliance.',
    'Got it, Enterprise Shield makes sense. Let us schedule a HIPAA security review.',
  ],
  lead_alex: [
    'Please stop messaging me on WhatsApp and remove me from all future follow-ups.',
  ],
};

function stageTextStyle(stage: Lead['stage']): string {
  switch (stage) {
    case 'Converted':
      return 'text-emerald-700';
    case 'Escalated':
      return 'text-amber-700';
    case 'Opted Out':
    case 'Lost':
      return 'text-red-700';
    default:
      return 'text-blue-700';
  }
}

export function SalesAgentView({
  leads,
  catalog,
  selectedLeadId,
  onSelectLead,
  onSendMessage,
  onResetLead,
  sending,
  simulateApiFailure,
  onToggleFaultInjection,
}: SalesAgentViewProps) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | 'active' | 'converted' | 'attention'>('all');
  const [draft, setDraft] = useState('');
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);

  const selectedLead = leads.find((l) => l.id === selectedLeadId) ?? leads[0];
  const channelToUse = activeChannel ?? selectedLead?.preferredChannel ?? 'Web Chat';

  const filteredLeads = leads.filter((l) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.name.toLowerCase().includes(q) ||
      l.company.toLowerCase().includes(q) ||
      l.scenarioTag.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (stageFilter === 'converted') return l.stage === 'Converted';
    if (stageFilter === 'attention')
      return l.stage === 'Escalated' || l.stage === 'Opted Out' || l.qualification.contradictionsDetected.length > 0;
    if (stageFilter === 'active')
      return !['Converted', 'Lost', 'Opted Out'].includes(l.stage);
    return true;
  });

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    await onSendMessage(selectedLead.id, text, channelToUse);
  };

  const quickPrompts = selectedLead ? SCENARIO_PROMPTS[selectedLead.id] ?? [] : [];
  const recommendedSku = catalog.find((p) => p.id === selectedLead?.recommendedSkuId);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Column 1: Lead Queue */}
      <section className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-3 lg:h-[calc(100vh-120px)]">
        <div className="border-b border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Lead Pipeline</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {filteredLeads.length} / {leads.length}
            </span>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead, company, scenario..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', 'All'],
                ['active', 'Active'],
                ['attention', 'Alert'],
                ['converted', 'Won'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStageFilter(key)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  stageFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {filteredLeads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No leads match the current filter.
            </div>
          ) : (
            filteredLeads.map((lead) => {
              const isSelected = lead.id === selectedLead?.id;
              return (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => {
                    onSelectLead(lead.id);
                    setActiveChannel(null);
                  }}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {lead.name}
                    </span>
                    <span className={`shrink-0 text-xs font-medium ${stageTextStyle(lead.stage)}`}>
                      {lead.stage}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-600">
                    {lead.company} · {lead.role}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                    <span className="truncate">{lead.scenarioTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 font-mono">BANT {lead.qualification.bantScore}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Column 2: Interactive Conversation Stream */}
      <section className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-6 lg:h-[calc(100vh-120px)]">
        {selectedLead ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-base font-semibold text-slate-900">
                    {selectedLead.name}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {selectedLead.company}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{selectedLead.scenarioTag}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedLead.disposition}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Active channel"
                  value={channelToUse}
                  onChange={(e) => setActiveChannel(e.target.value as Channel)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  <option value="Web Chat">Web Chat</option>
                  <option value="Email">Email</option>
                  <option value="Slack">Slack</option>
                  <option value="WhatsApp">WhatsApp</option>
                </select>
                <button
                  type="button"
                  onClick={() => onToggleFaultInjection(!simulateApiFailure)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    simulateApiFailure
                      ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {simulateApiFailure ? 'Fault Mode: ON' : 'Simulate API Failure'}
                </button>
                <button
                  type="button"
                  onClick={() => onResetLead(selectedLead.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  title="Reset this lead thread to initial state"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            </div>

            {simulateApiFailure && (
              <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs text-red-800">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    Fault injection active: Next customer turn will trigger upstream 503 recovery &
                    circuit breaker escalation.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFaultInjection(false)}
                  className="font-semibold underline hover:text-red-950 whitespace-nowrap"
                >
                  Restore API
                </button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {selectedLead.messages.map((msg) => {
                const isCustomer = msg.role === 'customer';
                const isSystem = msg.role === 'system';
                const toolsOpen = expandedTools[msg.id] ?? false;

                if (isSystem) {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600"
                    >
                      <span className="font-medium text-slate-800">System Record:</span>{' '}
                      {msg.content}
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                  >
                    <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-medium text-slate-700">
                        {isCustomer ? selectedLead.name : 'StrataScale Sales Agent'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{msg.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isCustomer
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Tool & Evaluation Audit Line for Agent Replies */}
                    {!isCustomer && (msg.toolCalls?.length || msg.evalSnapshot) && (
                      <div className="mt-1.5 max-w-[88%]">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                          {msg.evalSnapshot && (
                            <>
                              <span>{msg.evalSnapshot.latencyMs}ms</span>
                              <span aria-hidden="true">·</span>
                              <span>{msg.evalSnapshot.groundednessScore}% grounded</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  msg.evalSnapshot.policyCompliant
                                    ? 'text-emerald-700'
                                    : 'text-red-700'
                                }
                              >
                                {msg.evalSnapshot.policyCompliant ? 'Policy Pass' : 'Policy Flag'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                ${msg.evalSnapshot.costUsd.toFixed(5)}
                              </span>
                            </>
                          )}
                          {msg.toolCalls && msg.toolCalls.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTools((prev) => ({ ...prev, [msg.id]: !toolsOpen }))
                              }
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800"
                            >
                              <Wrench className="h-3 w-3" />
                              {msg.toolCalls.length} tool{msg.toolCalls.length > 1 ? 's' : ''}
                              {toolsOpen ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </div>

                        {toolsOpen && msg.toolCalls && (
                          <div className="mt-2 space-y-1.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                            {msg.toolCalls.map((tc, idx) => (
                              <div key={`${msg.id}_tc_${idx}`} className="text-slate-700">
                                <span className="font-mono font-medium text-slate-900">
                                  {tc.name}
                                </span>{' '}
                                <span className="text-slate-500">— {tc.resultSummary}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                    Retrieving live catalog, evaluating policy constraints, and drafting response...
                  </div>
                </div>
              )}
            </div>

            {/* Quick Scenario Probes & Message Composer */}
            <div className="border-t border-slate-200 p-4 space-y-3">
              {quickPrompts.length > 0 && !selectedLead.consentOptOut && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-500">Test prompts:</span>
                  {quickPrompts.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setDraft(p)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors"
                    >
                      {p.length > 68 ? p.slice(0, 65) + '...' : p}
                    </button>
                  ))}
                </div>
              )}

              {selectedLead.consentOptOut ? (
                <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-red-600" />
                    <span>
                      Customer opted out. Outbound messaging and autonomous follow-ups are locked.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onResetLead(selectedLead.id)}
                    className="font-semibold underline hover:text-red-950"
                  >
                    Reset Scenario
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSend} className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend(e);
                      }
                    }}
                    placeholder={`Simulate ${selectedLead.name}'s reply via ${channelToUse}...`}
                    className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Reply
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">
            Select a lead from the pipeline to start interacting.
          </div>
        )}
      </section>

      {/* Column 3: Lead Qualification & Memory Inspector */}
      <aside className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-3 lg:h-[calc(100vh-120px)] overflow-y-auto">
        {selectedLead && (
          <div className="divide-y divide-slate-100">
            <div className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Qualification & Deal State
                </h3>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                  BANT {selectedLead.qualification.bantScore}/100
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full transition-all ${
                    selectedLead.qualification.bantScore >= 75
                      ? 'bg-emerald-600'
                      : selectedLead.qualification.bantScore >= 50
                      ? 'bg-blue-600'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${selectedLead.qualification.bantScore}%` }}
                />
              </div>

              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Recommended SKU</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {recommendedSku?.name ?? 'Evaluating'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Estimated ARR</dt>
                  <dd className="font-mono font-medium tabular-nums text-slate-900">
                    ${selectedLead.estimatedArrUsd.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Monthly Cloud Spend</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {selectedLead.qualification.monthlyCloudSpendUsd
                      ? `$${selectedLead.qualification.monthlyCloudSpendUsd.toLocaleString()}`
                      : 'Unknown'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Clusters</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {selectedLead.qualification.clusterCount ?? 'Unknown'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Clouds</dt>
                  <dd className="text-slate-900 text-right">
                    {selectedLead.qualification.cloudProviders.join(', ') || 'Unknown'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Authority</dt>
                  <dd className="text-slate-900">{selectedLead.qualification.authority}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Timeline</dt>
                  <dd className="text-slate-900 text-right">{selectedLead.qualification.timeline}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Follow-up Attempts</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {selectedLead.followUpAttempts} / {selectedLead.maxFollowUpAttempts}
                  </dd>
                </div>
              </dl>
            </div>

            {selectedLead.scheduledCallbackAt && (
              <div className="p-4">
                <div className="flex items-start gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="font-semibold">Callback / Kickoff Scheduled</div>
                    <div className="mt-0.5 text-emerald-700">{selectedLead.scheduledCallbackAt}</div>
                  </div>
                </div>
              </div>
            )}

            {selectedLead.escalatedToHuman && (
              <div className="bg-amber-50/70 p-4">
                <div className="flex items-start gap-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="font-semibold">Escalated to Human AE</div>
                    <div className="mt-0.5 text-amber-800">{selectedLead.escalationReason}</div>
                  </div>
                </div>
              </div>
            )}

            {selectedLead.qualification.contradictionsDetected.length > 0 && (
              <div className="bg-amber-50/50 p-4">
                <h4 className="text-xs font-semibold text-amber-900">
                  Contradictions Detected
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-amber-800">
                  {selectedLead.qualification.contradictionsDetected.map((c, idx) => (
                    <li key={idx}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Identified Pain Points
              </h4>
              {selectedLead.qualification.painPoints.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No pain points logged yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {selectedLead.qualification.painPoints.map((pt, idx) => (
                    <li key={idx}>• {pt}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Cross-Session Memory
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {selectedLead.contextSummary}
              </p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
