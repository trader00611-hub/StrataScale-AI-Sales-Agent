import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarClock,
  Menu,
  MessageSquare,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { CatalogPolicyView } from './components/CatalogPolicyView.tsx';
import { EvalArchitectureView } from './components/EvalArchitectureView.tsx';
import { FollowUpsView } from './components/FollowUpsView.tsx';
import { LeadIngestModal } from './components/LeadIngestModal.tsx';
import { ReportingBiView } from './components/ReportingBiView.tsx';
import { SalesAgentView } from './components/SalesAgentView.tsx';
import type {
  AppBootstrap,
  Channel,
  EvalSuiteResult,
  ProductSku,
  SystemConfig,
} from './shared/types.ts';

type NavTab = 'agent' | 'followups' | 'catalog' | 'reports' | 'eval';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof MessageSquare }> = [
  { id: 'agent', label: 'Sales Agent', icon: MessageSquare },
  { id: 'followups', label: 'Follow-Ups', icon: CalendarClock },
  { id: 'catalog', label: 'Catalog & Policy', icon: BookOpen },
  { id: 'reports', label: 'BI Reports', icon: BarChart3 },
  { id: 'eval', label: 'Eval & Architecture', icon: Activity },
];

export default function App() {
  const [data, setData] = useState<AppBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('agent');
  const [selectedLeadId, setSelectedLeadId] = useState<string>('lead_maya');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [ingestOpen, setIngestOpen] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [planningFollowUps, setPlanningFollowUps] = useState(false);
  const [executingFollowUpId, setExecutingFollowUpId] = useState<string | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const fetchBootstrap = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load application state');
      const json = (await res.json()) as AppBootstrap;
      setData(json);
      if (json.leads.length > 0 && !json.leads.some((l) => l.id === selectedLeadId)) {
        setSelectedLeadId(json.leads[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBootstrap();
  }, []);

  const handleIngestLead = async (payload: {
    name: string;
    role: string;
    company: string;
    email: string;
    preferredChannel: Channel;
    monthlyCloudSpendUsd: number | null;
    clusterCount: number | null;
    initialMessage: string;
    autoRespond: boolean;
  }) => {
    setIngesting(true);
    setError(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to ingest lead');
      setData(json.bootstrap);
      setSelectedLeadId(json.lead.id);
      setActiveTab('agent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lead ingestion error');
    } finally {
      setIngesting(false);
    }
  };

  const handleSendMessage = async (leadId: string, message: string, channel: Channel) => {
    setSendingMessage(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${leadId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, channel }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send message');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message error');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleResetLead = async (leadId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/leads/${leadId}/reset`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to reset lead');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset lead');
    }
  };

  const handleUpdateSku = async (id: string, patch: Partial<ProductSku>) => {
    setError(null);
    try {
      const res = await fetch(`/api/catalog/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update SKU');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catalog update failed');
    }
  };

  const handleAddSku = async (payload: {
    name: string;
    targetSegment: string;
    monthlyPriceUsd: number;
    maxAuthorizedDiscountPct: number;
    sla: string;
  }) => {
    setError(null);
    try {
      const res = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add SKU');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add SKU failed');
    }
  };

  const handleRunPlanner = async () => {
    setPlanningFollowUps(true);
    setError(null);
    try {
      const res = await fetch('/api/followups/plan', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Follow-up planning failed');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Follow-up planning error');
    } finally {
      setPlanningFollowUps(false);
    }
  };

  const handleExecuteFollowUp = async (id: string) => {
    setExecutingFollowUpId(id);
    setError(null);
    try {
      const res = await fetch(`/api/followups/${id}/execute`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Follow-up execution failed');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Follow-up execution error');
    } finally {
      setExecutingFollowUpId(null);
    }
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    setError(null);
    try {
      const res = await fetch('/api/reports/generate', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Report synthesis failed');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report generation error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleUpdateConfig = async (patch: Partial<SystemConfig>) => {
    setError(null);
    try {
      const res = await fetch('/api/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Config update failed');
      setData(json.bootstrap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Config error');
    }
  };

  const handleRunEvalSuite = async (): Promise<EvalSuiteResult> => {
    setError(null);
    const res = await fetch('/api/eval/run-suite', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      const msg = json.error || 'Evaluation suite failed';
      setError(msg);
      throw new Error(msg);
    }
    return json.result as EvalSuiteResult;
  };

  const handleResetAllDemo = async () => {
    setError(null);
    try {
      const res = await fetch('/api/demo/reset-all', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Reset failed');
      setData(json.bootstrap);
      setSelectedLeadId('lead_maya');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  const activeLead = data?.leads.find((l) => l.id === selectedLeadId);
  const activeTabLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Workspace';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-5">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              aria-hidden="true"
            >
              <polygon points="5,5 21,5 19,8.5 3,8.5" fill="#2563EB" />
              <polygon points="4,10.5 20,10.5 18,14 2,14" fill="#0F172A" />
              <polygon points="3,16 19,16 17,19.5 1,19.5" fill="#0F172A" />
            </svg>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              StrataScale
            </span>
          </div>

          <nav className="space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleResetAllDemo}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Dataset
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col justify-between bg-white p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="font-display text-base font-bold text-slate-900">StrataScale</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-3 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium ${
                        isActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => {
                void handleResetAllDemo();
                setMobileNavOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Dataset
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 truncate text-xs text-slate-500">
              <span className="font-medium text-slate-900">Revenue Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700">{activeTabLabel}</span>
              {activeTab === 'agent' && activeLead && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-medium text-slate-900">{activeLead.name}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIngestOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Ingest Lead
          </button>
        </header>

        {error && (
          <div className="flex items-center justify-between gap-4 border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs text-red-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-medium underline hover:text-red-950 whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6">
          {loading || !data ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-3" />
              <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-6" />
              <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-3" />
            </div>
          ) : (
            <>
              {activeTab === 'agent' && (
                <SalesAgentView
                  leads={data.leads}
                  catalog={data.catalog}
                  selectedLeadId={selectedLeadId}
                  onSelectLead={setSelectedLeadId}
                  onSendMessage={handleSendMessage}
                  onResetLead={handleResetLead}
                  sending={sendingMessage}
                  simulateApiFailure={data.config.simulateApiFailure}
                  onToggleFaultInjection={(next) => handleUpdateConfig({ simulateApiFailure: next })}
                />
              )}
              {activeTab === 'followups' && (
                <FollowUpsView
                  followUps={data.followUps}
                  leads={data.leads}
                  onRunPlanner={handleRunPlanner}
                  onExecuteFollowUp={handleExecuteFollowUp}
                  onOpenLead={(leadId) => {
                    setSelectedLeadId(leadId);
                    setActiveTab('agent');
                  }}
                  planning={planningFollowUps}
                  executingId={executingFollowUpId}
                />
              )}
              {activeTab === 'catalog' && (
                <CatalogPolicyView
                  catalog={data.catalog}
                  competitors={data.competitors}
                  onUpdateSku={handleUpdateSku}
                  onAddSku={handleAddSku}
                />
              )}
              {activeTab === 'reports' && (
                <ReportingBiView
                  reports={data.reports}
                  leads={data.leads}
                  evalLogs={data.evalLogs}
                  catalog={data.catalog}
                  onGenerateReport={handleGenerateReport}
                  generating={generatingReport}
                />
              )}
              {activeTab === 'eval' && (
                <EvalArchitectureView
                  evalLogs={data.evalLogs}
                  incidents={data.incidents}
                  config={data.config}
                  onUpdateConfig={handleUpdateConfig}
                  onRunEvalSuite={handleRunEvalSuite}
                  onOpenLead={(leadId) => {
                    setSelectedLeadId(leadId);
                    setActiveTab('agent');
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}
            </>
          )}
        </main>
      </div>

      <LeadIngestModal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        onSubmit={handleIngestLead}
        submitting={ingesting}
      />
    </div>
  );
}
