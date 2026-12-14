import { Download, FileBarChart2 } from 'lucide-react';
import type { DailyReport, EvalTurnLog, Lead, ProductSku } from '../shared/types.ts';

interface ReportingBiViewProps {
  reports: DailyReport[];
  leads: Lead[];
  evalLogs: EvalTurnLog[];
  catalog: ProductSku[];
  onGenerateReport: () => Promise<void>;
  generating: boolean;
}

export function ReportingBiView({
  reports,
  leads,
  evalLogs,
  catalog,
  onGenerateReport,
  generating,
}: ReportingBiViewProps) {
  const latestReport = reports[0];

  // Live computed funnel totals so charts update instantly on every chat turn
  const totalLeads = leads.length;
  const qualifiedCount = leads.filter((l) => l.qualification.bantScore >= 60).length;
  const scheduledOrConverted = leads.filter((l) =>
    ['Callback Scheduled', 'Converted'].includes(l.stage)
  ).length;
  const convertedCount = leads.filter((l) => l.stage === 'Converted').length;
  const escalatedCount = leads.filter((l) => l.stage === 'Escalated' || l.escalatedToHuman).length;
  const optedOutCount = leads.filter((l) => l.consentOptOut || l.stage === 'Opted Out').length;

  const pipelineArr = leads
    .filter((l) => !l.consentOptOut && l.stage !== 'Lost')
    .reduce((acc, l) => acc + l.estimatedArrUsd, 0);
  const closedArr = leads
    .filter((l) => l.stage === 'Converted')
    .reduce((acc, l) => acc + l.estimatedArrUsd, 0);

  const totalTurns = evalLogs.length;
  const avgGroundedness =
    totalTurns > 0
      ? (evalLogs.reduce((s, e) => s + e.groundednessScore, 0) / totalTurns).toFixed(1)
      : '100.0';
  const totalCost = evalLogs.reduce((s, e) => s + e.costUsd, 0);
  const costPerTurn = totalTurns > 0 ? totalCost / totalTurns : 0;

  const demandData = catalog.map((sku) => ({
    name: sku.name,
    interested: leads.filter((l) => l.recommendedSkuId === sku.id).length,
    converted: leads.filter((l) => l.recommendedSkuId === sku.id && l.stage === 'Converted').length,
  }));

  const exportMarkdownReport = () => {
    if (!latestReport) return;
    const md = `# StrataScale Automated Daily Sales Management Report
Generated: ${new Date(latestReport.generatedAt).toLocaleString()}
Period: ${latestReport.periodLabel}

## Executive Summary
${latestReport.executiveSummary}

## Sales Funnel & Revenue
- Total Leads: ${totalLeads}
- Qualified (BANT >= 60): ${qualifiedCount}
- Converted Pilots: ${convertedCount} (${((convertedCount / Math.max(1, totalLeads)) * 100).toFixed(1)}%)
- Escalated to Human AE: ${escalatedCount}
- Opted Out: ${optedOutCount}
- Active Pipeline ARR: $${pipelineArr.toLocaleString()}
- Closed ARR: $${closedArr.toLocaleString()}

## AI Agent Economics & Quality
- Evaluated Turns: ${totalTurns}
- Avg Groundedness: ${avgGroundedness}%
- Total AI Inference Cost: $${totalCost.toFixed(5)}
- Avg Cost / Turn: $${costPerTurn.toFixed(5)}

## Patterns Identified
${latestReport.patternsIdentified.map((p) => `- ${p}`).join('\n')}

## Problems Highlighted
${latestReport.problemsHighlighted.map((p) => `- ${p}`).join('\n')}

## Recommended Actions
${latestReport.recommendedActions.map((a) => `- ${a}`).join('\n')}
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stratascale-daily-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const funnelStages = [
    { label: 'Ingested Leads', count: totalLeads, color: '#1e293b' },
    { label: 'Qualified (BANT ≥ 60)', count: qualifiedCount, color: '#2563eb' },
    { label: 'Demo / Pilot Active', count: scheduledOrConverted, color: '#0284c7' },
    { label: 'Converted (Closed)', count: convertedCount, color: '#16a34a' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Automated Business Intelligence & Daily Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Synthesizes customer conversations into funnel metrics, product demand, lost-deal
            drivers, AI unit economics, and management action plans.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportMarkdownReport}
            disabled={!latestReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Report (.md)
          </button>
          <button
            type="button"
            onClick={onGenerateReport}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            <FileBarChart2 className="h-4 w-4" />
            {generating ? 'Synthesizing Report...' : 'Generate Live Report'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Active Pipeline ARR</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            ${pipelineArr.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Closed ARR</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            ${closedArr.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Conversion Rate</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {totalLeads > 0 ? ((convertedCount / totalLeads) * 100).toFixed(1) : '0.0'}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Avg Groundedness</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {avgGroundedness}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">AI Cost / Interaction</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            ${costPerTurn.toFixed(5)}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Funnel SVG Visualization */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Live Conversion Funnel</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Escalated: {escalatedCount} · Opted Out: {optedOutCount}
          </p>
          <div className="mt-4 space-y-3">
            {funnelStages.map((stage) => {
              const pct = totalLeads > 0 ? Math.round((stage.count / totalLeads) * 100) : 0;
              return (
                <div key={stage.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{stage.label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {stage.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-md bg-slate-100">
                    <div
                      className="h-full rounded-md transition-all"
                      style={{
                        width: `${Math.max(pct, stage.count > 0 ? 6 : 0)}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Product-Level Demand */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Product-Level Demand</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Qualified pipeline demand vs closed conversions by SKU
          </p>
          <div className="mt-4 space-y-3">
            {demandData.map((row) => {
              const widthPct = totalLeads > 0 ? Math.round((row.interested / totalLeads) * 100) : 0;
              return (
                <div key={row.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{row.name}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {row.interested} interested · {row.converted} converted
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-md bg-slate-100">
                    <div
                      className="h-full rounded-md bg-blue-600 transition-all"
                      style={{ width: `${Math.max(widthPct, row.interested > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lost Sales & Non-Conversion Reasons */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Lost Sales & Non-Conversion Reasons
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tracks closed-lost deals and opt-out exits so product and pricing teams can address root causes
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-600">
            {leads.filter((l) => l.stage === 'Lost' || l.stage === 'Opted Out').length} non-converted
          </span>
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {leads.filter((l) => l.stage === 'Lost' || l.stage === 'Opted Out').length === 0 ? (
            <p className="text-xs text-slate-500">No lost or opted-out leads in this period.</p>
          ) : (
            leads
              .filter((l) => l.stage === 'Lost' || l.stage === 'Opted Out')
              .map((l) => (
                <div key={l.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{l.name}</span>{' '}
                    <span className="text-slate-500">· {l.company}</span>
                    <p className="mt-0.5 text-slate-700">{l.contextSummary}</p>
                  </div>
                  <span className="shrink-0 font-medium text-red-700">{l.disposition}</span>
                </div>
              ))
          )}
        </div>
      </div>

      {/* Synthesized Executive Management Report */}
      {latestReport && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {latestReport.periodLabel}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Synthesized {new Date(latestReport.generatedAt).toLocaleString()}
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              AI Spend: ${latestReport.aiMetrics.totalAiCostUsd.toFixed(5)} · Avg Latency:{' '}
              {latestReport.aiMetrics.avgLatencyMs}ms
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-800">{latestReport.executiveSummary}</p>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Patterns Identified
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {latestReport.patternsIdentified.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                Problems & Bottlenecks
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {latestReport.problemsHighlighted.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Recommended Actions
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {latestReport.recommendedActions.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Objections Table */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Customer Objections & Non-Conversion Drivers
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Objection Category</th>
                    <th className="py-2 pr-4 font-medium text-right">Occurrences</th>
                    <th className="py-2 font-medium">Recommended Counter-Play</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestReport.topObjections.map((obj, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{obj.category}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700">
                        {obj.count}
                      </td>
                      <td className="py-2.5 text-slate-600">{obj.winRateNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Per-Lead Automated Disposition Summary Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Lead-Level Dispositions & Interaction Summaries
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Lead / Account</th>
                <th className="px-4 py-3 font-semibold">Disposition</th>
                <th className="px-4 py-3 font-semibold text-right">BANT</th>
                <th className="px-4 py-3 font-semibold text-right">Est. ARR</th>
                <th className="px-4 py-3 font-semibold">Interaction Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((l) => (
                <tr key={l.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{l.name}</div>
                    <div className="text-slate-500">{l.company}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-800">{l.disposition}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                    {l.qualification.bantScore}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                    ${l.estimatedArrUsd.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-md">{l.contextSummary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
