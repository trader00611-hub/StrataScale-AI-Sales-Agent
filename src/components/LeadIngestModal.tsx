import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Channel } from '../shared/types.ts';

interface LeadIngestModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    role: string;
    company: string;
    email: string;
    preferredChannel: Channel;
    monthlyCloudSpendUsd: number | null;
    clusterCount: number | null;
    initialMessage: string;
    autoRespond: boolean;
  }) => Promise<void>;
  submitting: boolean;
}

export function LeadIngestModal({ open, onClose, onSubmit, submitting }: LeadIngestModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('VP of Engineering');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [preferredChannel, setPreferredChannel] = useState<Channel>('Web Chat');
  const [spend, setSpend] = useState('65000');
  const [clusters, setClusters] = useState('6');
  const [initialMessage, setInitialMessage] = useState(
    'We spend around $65k/month across 6 EKS clusters and want to see how StrataScale automates node rightsizing without hurting latency.'
  );
  const [autoRespond, setAutoRespond] = useState(true);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !initialMessage.trim()) return;
    await onSubmit({
      name: name.trim(),
      role: role.trim() || 'Engineering Lead',
      company: company.trim(),
      email: email.trim(),
      preferredChannel,
      monthlyCloudSpendUsd: spend ? Number(spend) : null,
      clusterCount: clusters ? Number(clusters) : null,
      initialMessage: initialMessage.trim(),
      autoRespond,
    });
    setName('');
    setCompany('');
    setEmail('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Ingest New Synthetic Lead</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Prospect Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Liam O'Connor"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Company *</label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Northstar Cloud"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Channel</label>
              <select
                value={preferredChannel}
                onChange={(e) => setPreferredChannel(e.target.value as Channel)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Web Chat">Web Chat</option>
                <option value="Email">Email</option>
                <option value="Slack">Slack</option>
                <option value="WhatsApp">WhatsApp</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="optional"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Monthly Cloud Spend (USD)
              </label>
              <input
                type="number"
                value={spend}
                onChange={(e) => setSpend(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Kubernetes Clusters
              </label>
              <input
                type="number"
                value={clusters}
                onChange={(e) => setClusters(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Initial Inbound Message *
            </label>
            <textarea
              required
              rows={3}
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoRespond}
              onChange={(e) => setAutoRespond(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Trigger autonomous AI first response immediately on ingestion
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Ingesting & Qualifying...' : 'Ingest Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
