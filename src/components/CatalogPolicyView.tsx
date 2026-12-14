import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import type { CompetitorCard, ProductSku } from '../shared/types.ts';

interface CatalogPolicyViewProps {
  catalog: ProductSku[];
  competitors: CompetitorCard[];
  onUpdateSku: (id: string, patch: Partial<ProductSku>) => Promise<void>;
  onAddSku: (payload: {
    name: string;
    targetSegment: string;
    monthlyPriceUsd: number;
    maxAuthorizedDiscountPct: number;
    sla: string;
  }) => Promise<void>;
}

export function CatalogPolicyView({
  catalog,
  competitors,
  onUpdateSku,
  onAddSku,
}: CatalogPolicyViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMonthly, setEditMonthly] = useState('');
  const [editAnnual, setEditAnnual] = useState('');
  const [editMaxDiscount, setEditMaxDiscount] = useState('');
  const [editSla, setEditSla] = useState('');
  const [saving, setSaving] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSegment, setNewSegment] = useState('');
  const [newPrice, setNewPrice] = useState('2400');
  const [newDiscount, setNewDiscount] = useState('12');
  const [newSla, setNewSla] = useState('99.95% uptime · 2-hour Slack SLA');

  const startEdit = (sku: ProductSku) => {
    setEditingId(sku.id);
    setEditMonthly(String(sku.monthlyPriceUsd));
    setEditAnnual(String(sku.annualMonthlyPriceUsd));
    setEditMaxDiscount(String(sku.maxAuthorizedDiscountPct));
    setEditSla(sku.sla);
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      await onUpdateSku(id, {
        monthlyPriceUsd: Number(editMonthly),
        annualMonthlyPriceUsd: Number(editAnnual),
        maxAuthorizedDiscountPct: Number(editMaxDiscount),
        sla: editSla,
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPrice) return;
    setSaving(true);
    try {
      await onAddSku({
        name: newName.trim(),
        targetSegment: newSegment.trim() || 'Custom FinOps tier',
        monthlyPriceUsd: Number(newPrice),
        maxAuthorizedDiscountPct: Number(newDiscount),
        sla: newSla.trim(),
      });
      setNewName('');
      setNewSegment('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Live Product Catalog & Discount Guardrails
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Changes saved here immediately propagate to the AI Sales Agent via tool-calling—no
            prompt edits or redeployments required.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Product SKU
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">New Product Tier</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SKU Name *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Scale Plus"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Monthly Price (USD) *
              </label>
              <input
                type="number"
                required
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Max Discount Ceiling (%)
              </label>
              <input
                type="number"
                value={newDiscount}
                onChange={(e) => setNewDiscount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SLA</label>
              <input
                type="text"
                value={newSla}
                onChange={(e) => setNewSla(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Target Segment</label>
            <input
              type="text"
              value={newSegment}
              onChange={(e) => setNewSegment(e.target.value)}
              placeholder="Who is this plan built for?"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Save SKU to Live Catalog
            </button>
          </div>
        </form>
      )}

      {/* SKU Cards Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {catalog.map((sku) => {
          const isEditing = editingId === sku.id;
          return (
            <div
              key={sku.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{sku.name}</h2>
                    <p className="mt-1 text-xs text-slate-600">{sku.targetSegment}</p>
                  </div>
                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => startEdit(sku)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => saveEdit(sku.id)}
                        disabled={saving}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        <Check className="h-3 w-3" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-slate-600">Monthly ($)</label>
                        <input
                          type="number"
                          value={editMonthly}
                          onChange={(e) => setEditMonthly(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-600">Annual/mo ($)</label>
                        <input
                          type="number"
                          value={editAnnual}
                          onChange={(e) => setEditAnnual(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-600">
                        Max Authorized Discount (%)
                      </label>
                      <input
                        type="number"
                        value={editMaxDiscount}
                        onChange={(e) => setEditMaxDiscount(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-600">SLA</label>
                      <input
                        type="text"
                        value={editSla}
                        onChange={(e) => setEditSla(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                        ${sku.monthlyPriceUsd.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500">
                        / month (${sku.annualMonthlyPriceUsd.toLocaleString()}/mo annual)
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                      <span>Max discount: {sku.maxAuthorizedDiscountPct}%</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Spend cap:{' '}
                        {sku.cloudSpendLimitUsd
                          ? `$${(sku.cloudSpendLimitUsd / 1000).toFixed(0)}k/mo`
                          : 'Unlimited'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sku.clusterLimit ? `${sku.clusterLimit} clusters` : 'Unlimited'}</span>
                    </div>

                    <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                      {sku.keyFeatures.map((feat, idx) => (
                        <li key={idx}>• {feat}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                {sku.sla}
              </div>
            </div>
          );
        })}
      </div>

      {/* Competitor Battlecards */}
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Competitor Battlecards (Grounded Reference)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Used by the agent during competitive objections to keep comparisons factual and
          non-disparaging.
        </p>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Competitor</th>
                <th className="px-4 py-3 font-semibold">Their Strengths</th>
                <th className="px-4 py-3 font-semibold">Key Limitations</th>
                <th className="px-4 py-3 font-semibold">StrataScale Differentiator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {competitors.map((comp) => (
                <tr key={comp.id} className="align-top">
                  <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                    {comp.name}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {comp.strengths.join('; ')}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {comp.limitations.join('; ')}
                  </td>
                  <td className="px-4 py-3.5 text-slate-800">{comp.strataScaleDifferentiator}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
