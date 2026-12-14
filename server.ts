import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  generateDailyManagementReport,
  planAutonomousFollowUps,
  processCustomerMessage,
  runEvaluationSuite,
} from './server/geminiAgent.ts';
import { store } from './server/store.ts';
import type { Channel, Lead, ProductSku } from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/bootstrap', (_req, res) => {
    res.json(store.getSnapshot());
  });

  app.post('/api/leads', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = String(body.name ?? '').trim();
      const company = String(body.company ?? '').trim();
      const email = String(body.email ?? '').trim();
      const role = String(body.role ?? 'Engineering Lead').trim();
      const preferredChannel = (String(body.preferredChannel ?? 'Web Chat') as Channel);
      const initialMessage = String(body.initialMessage ?? '').trim();
      const monthlyCloudSpendUsd =
        typeof body.monthlyCloudSpendUsd === 'number' && !Number.isNaN(body.monthlyCloudSpendUsd)
          ? body.monthlyCloudSpendUsd
          : null;
      const clusterCount =
        typeof body.clusterCount === 'number' && !Number.isNaN(body.clusterCount)
          ? body.clusterCount
          : null;
      const autoRespond = body.autoRespond !== false;

      if (!name || !company || !initialMessage) {
        res.status(400).json({ error: 'Name, company, and initial message are required.' });
        return;
      }

      const snap = store.getSnapshot();
      const newLead: Lead = {
        id: `lead_${Date.now()}`,
        name,
        role,
        company,
        email: email || `${name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@${company.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        preferredChannel,
        scenarioTag: 'Inbound Live Lead',
        stage: 'New',
        disposition: 'Open - In Progress',
        recommendedSkuId:
          monthlyCloudSpendUsd && monthlyCloudSpendUsd > 150000
            ? 'sku_enterprise'
            : monthlyCloudSpendUsd && monthlyCloudSpendUsd > 25000
            ? 'sku_growth'
            : 'sku_starter',
        estimatedArrUsd:
          monthlyCloudSpendUsd && monthlyCloudSpendUsd > 150000
            ? 38760
            : monthlyCloudSpendUsd && monthlyCloudSpendUsd > 25000
            ? 15480
            : 4980,
        consentOptOut: false,
        followUpAttempts: 0,
        maxFollowUpAttempts: snap.config.maxFollowUpAttempts,
        scheduledCallbackAt: null,
        escalatedToHuman: false,
        escalationReason: null,
        lastInteractionAt: new Date().toISOString(),
        contextSummary: `New inbound lead from ${preferredChannel}. Initial inquiry captured.`,
        qualification: {
          monthlyCloudSpendUsd,
          clusterCount,
          cloudProviders: [],
          authority: 'Unknown',
          timeline: 'Unknown',
          painPoints: [],
          bantScore: monthlyCloudSpendUsd ? 52 : 30,
          contradictionsDetected: [],
        },
        messages: [],
      };

      snap.leads.unshift(newLead);
      store.save();

      if (autoRespond) {
        const result = await processCustomerMessage(newLead.id, initialMessage, preferredChannel);
        res.json({
          lead: result.lead,
          errorRecovered: result.errorRecovered ?? false,
          bootstrap: store.getSnapshot(),
        });
        return;
      }

      newLead.messages.push({
        id: `m_${Date.now()}`,
        role: 'customer',
        channel: preferredChannel,
        content: initialMessage,
        timestamp: new Date().toISOString(),
      });
      store.save();
      res.json({ lead: newLead, bootstrap: store.getSnapshot() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to ingest lead';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/leads/:id/message', async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body as Record<string, unknown>;
      const message = String(body.message ?? '').trim();
      const channel = body.channel ? (String(body.channel) as Channel) : undefined;

      if (!message) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const result = await processCustomerMessage(id, message, channel);
      res.json({
        lead: result.lead,
        agentMessage: result.agentMessage,
        errorRecovered: result.errorRecovered ?? false,
        bootstrap: store.getSnapshot(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process message';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/leads/:id/reset', (req, res) => {
    const lead = store.resetLead(req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found' });
      return;
    }
    res.json({ lead, bootstrap: store.getSnapshot() });
  });

  app.patch('/api/catalog/:id', (req, res) => {
    const snap = store.getSnapshot();
    const sku = snap.catalog.find((p) => p.id === req.params.id);
    if (!sku) {
      res.status(404).json({ error: 'SKU not found' });
      return;
    }

    const body = req.body as Partial<ProductSku>;
    if (typeof body.monthlyPriceUsd === 'number' && body.monthlyPriceUsd > 0) {
      sku.monthlyPriceUsd = body.monthlyPriceUsd;
    }
    if (typeof body.annualMonthlyPriceUsd === 'number' && body.annualMonthlyPriceUsd > 0) {
      sku.annualMonthlyPriceUsd = body.annualMonthlyPriceUsd;
    }
    if (
      typeof body.maxAuthorizedDiscountPct === 'number' &&
      body.maxAuthorizedDiscountPct >= 0 &&
      body.maxAuthorizedDiscountPct <= 50
    ) {
      sku.maxAuthorizedDiscountPct = body.maxAuthorizedDiscountPct;
    }
    if (typeof body.sla === 'string' && body.sla.trim()) {
      sku.sla = body.sla.trim();
    }
    if (Array.isArray(body.keyFeatures)) {
      sku.keyFeatures = body.keyFeatures.map(String).filter(Boolean);
    }

    store.save();
    res.json({ sku, bootstrap: store.getSnapshot() });
  });

  app.post('/api/catalog', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name ?? '').trim();
    const targetSegment = String(body.targetSegment ?? '').trim();
    const monthlyPriceUsd = Number(body.monthlyPriceUsd ?? 0);
    const maxAuthorizedDiscountPct = Number(body.maxAuthorizedDiscountPct ?? 10);

    if (!name || monthlyPriceUsd <= 0) {
      res.status(400).json({ error: 'SKU name and positive monthly price are required.' });
      return;
    }

    const newSku: ProductSku = {
      id: `sku_${Date.now()}`,
      name,
      targetSegment: targetSegment || 'Custom mid-market / enterprise segment',
      monthlyPriceUsd,
      annualMonthlyPriceUsd: Math.round(monthlyPriceUsd * (1 - maxAuthorizedDiscountPct / 100)),
      maxAuthorizedDiscountPct: Math.min(50, Math.max(0, maxAuthorizedDiscountPct)),
      cloudSpendLimitUsd:
        typeof body.cloudSpendLimitUsd === 'number' ? body.cloudSpendLimitUsd : null,
      clusterLimit: typeof body.clusterLimit === 'number' ? body.clusterLimit : null,
      keyFeatures: Array.isArray(body.keyFeatures)
        ? body.keyFeatures.map(String).filter(Boolean)
        : ['Custom FinOps policy automation', 'Live Slack & Jira alerting'],
      sla: String(body.sla ?? '99.9% uptime SLA'),
    };

    store.getSnapshot().catalog.push(newSku);
    store.save();
    res.json({ sku: newSku, bootstrap: store.getSnapshot() });
  });

  app.post('/api/followups/plan', async (_req, res) => {
    try {
      const followUps = await planAutonomousFollowUps();
      res.json({ followUps, bootstrap: store.getSnapshot() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Follow-up planning failed';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/followups/:id/execute', (req, res) => {
    const snap = store.getSnapshot();
    const fu = snap.followUps.find((f) => f.id === req.params.id);
    if (!fu) {
      res.status(404).json({ error: 'Follow-up plan not found' });
      return;
    }

    const lead = store.getLead(fu.leadId);
    if (!lead) {
      res.status(404).json({ error: 'Associated lead not found' });
      return;
    }

    if (lead.consentOptOut) {
      fu.status = 'Blocked - Opt Out';
      store.save();
      res.status(400).json({
        error: 'Blocked: Customer has opted out of further communications.',
        bootstrap: store.getSnapshot(),
      });
      return;
    }

    if (lead.followUpAttempts >= lead.maxFollowUpAttempts) {
      fu.decision = 'Stop Pursuing';
      fu.status = 'Escalated';
      store.save();
      res.status(400).json({
        error: 'Max autonomous follow-up attempts reached; flagged for human review.',
        bootstrap: store.getSnapshot(),
      });
      return;
    }

    lead.followUpAttempts += 1;
    lead.messages.push({
      id: `m_${Date.now()}_fu`,
      role: 'agent',
      channel: fu.recommendedChannel,
      content: fu.draftMessage,
      timestamp: new Date().toISOString(),
      toolCalls: [
        {
          name: 'autonomous_follow_up_dispatch',
          args: {
            channel: fu.recommendedChannel,
            attempt: lead.followUpAttempts,
          },
          resultSummary: `Dispatched autonomous follow-up #${lead.followUpAttempts} via ${fu.recommendedChannel}`,
          timestamp: new Date().toISOString(),
        },
      ],
    });
    lead.lastInteractionAt = new Date().toISOString();
    fu.status = 'Sent';
    store.save();

    res.json({ followUp: fu, bootstrap: store.getSnapshot() });
  });

  app.post('/api/reports/generate', async (_req, res) => {
    try {
      const report = await generateDailyManagementReport();
      res.json({ report, bootstrap: store.getSnapshot() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report generation failed';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/eval/run-suite', async (_req, res) => {
    try {
      const result = await runEvaluationSuite();
      res.json({ result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Evaluation suite failed';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/config', (req, res) => {
    const snap = store.getSnapshot();
    const body = req.body as Partial<typeof snap.config>;

    if (typeof body.simulateApiFailure === 'boolean') {
      const wasFailing = snap.config.simulateApiFailure;
      snap.config.simulateApiFailure = body.simulateApiFailure;
      if (wasFailing && !body.simulateApiFailure) {
        for (const inc of snap.incidents) {
          if (inc.type === 'Upstream API Failure' && !inc.resolved) {
            inc.resolved = true;
          }
        }
        snap.incidents.unshift({
          id: `inc_${Date.now()}`,
          timestamp: new Date().toISOString(),
          leadId: null,
          type: 'Upstream API Failure',
          severity: 'Info',
          message: 'Upstream AI gateway recovered; circuit breaker closed.',
          recoveryAction: 'Resumed live Gemini tool-calling orchestration.',
          resolved: true,
        });
      }
    }
    if (typeof body.autoEvaluateTurns === 'boolean') {
      snap.config.autoEvaluateTurns = body.autoEvaluateTurns;
    }
    if (typeof body.maxFollowUpAttempts === 'number' && body.maxFollowUpAttempts >= 1) {
      snap.config.maxFollowUpAttempts = body.maxFollowUpAttempts;
    }
    const ALLOWED_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
    if (typeof body.primaryModel === 'string' && ALLOWED_MODELS.includes(body.primaryModel)) {
      snap.config.primaryModel = body.primaryModel;
    }
    if (typeof body.evaluatorModel === 'string' && ALLOWED_MODELS.includes(body.evaluatorModel)) {
      snap.config.evaluatorModel = body.evaluatorModel;
    }

    store.save();
    res.json({ config: snap.config, bootstrap: store.getSnapshot() });
  });

  app.post('/api/demo/reset-all', (_req, res) => {
    const bootstrap = store.resetAll();
    res.json({ bootstrap });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StrataScale AI Sales Agent server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
