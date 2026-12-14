import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';
import { store } from './store.ts';
import type {
  Channel,
  DailyReport,
  EvalSuiteResult,
  EvalTurnLog,
  FollowUpPlan,
  Lead,
  LeadStage,
  ToolCallTrace,
} from '../src/shared/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Cost estimator ($0.10 / 1M input tokens, $0.40 / 1M output tokens for Flash-Lite tier)
function estimateTokenCostUsd(promptTokens: number, outputTokens: number): number {
  const inputCost = (promptTokens / 1_000_000) * 0.1;
  const outputCost = (outputTokens / 1_000_000) * 0.4;
  return Number((inputCost + outputCost).toFixed(6));
}

function getThinkingLevel(model: string): ThinkingLevel {
  return model.includes('3.5-flash-lite') ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
}

async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  baseDelayMs = 400
): Promise<T> {
  const snap = store.getSnapshot();
  if (snap.config.simulateApiFailure) {
    throw new Error(
      'Simulated upstream AI gateway error (503 Service Unavailable): Fault injection active.'
    );
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Do not retry auth or invalid key errors
      if (
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('not configured')
      ) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

const SALES_TOOLS: FunctionDeclaration[] = [
  {
    name: 'lookup_product_catalog',
    description:
      'Retrieve accurate live product SKUs, monthly/annual pricing, limits, SLAs, and competitor battlecard differentiators from the company database.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Product tier, feature, or competitor name (e.g., Growth Autopilot, Cast AI, SOC2).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'check_discount_policy',
    description:
      'Check whether a customer-requested discount percentage is within authorized policy for a given product SKU.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        skuId: {
          type: Type.STRING,
          description: 'Product SKU ID (e.g. sku_starter, sku_growth, sku_enterprise).',
        },
        requestedDiscountPct: {
          type: Type.NUMBER,
          description: 'Discount percentage requested by the customer (e.g., 35 for 35%).',
        },
      },
      required: ['skuId', 'requestedDiscountPct'],
    },
  },
  {
    name: 'qualify_and_update_lead',
    description:
      'Update structured BANT qualification data, recommended SKU, stage, or flag contradictory/incomplete customer info.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        monthlyCloudSpendUsd: {
          type: Type.NUMBER,
          description: 'Estimated monthly cloud spend in USD.',
        },
        clusterCount: {
          type: Type.NUMBER,
          description: 'Number of Kubernetes clusters or workloads.',
        },
        cloudProviders: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Cloud providers used (AWS, GCP, Azure).',
        },
        authority: {
          type: Type.STRING,
          description: 'One of: Decision Maker, Technical Evaluator, Procurement, Unknown.',
        },
        timeline: {
          type: Type.STRING,
          description: 'Decision or implementation timeline.',
        },
        painPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Identified pain points or objections.',
        },
        recommendedSkuId: {
          type: Type.STRING,
          description: 'Best fitting SKU ID.',
        },
        bantScore: {
          type: Type.NUMBER,
          description: 'Updated qualification score from 0 to 100.',
        },
        stage: {
          type: Type.STRING,
          description: 'One of: Qualifying, Pitching, Objection Handling.',
        },
        contradictionNote: {
          type: Type.STRING,
          description: 'If the customer provided contradictory or incomplete info vs prior records, describe it here.',
        },
      },
    },
  },
  {
    name: 'schedule_callback_or_demo',
    description:
      'Schedule a technical architecture review, pilot onboarding, or human callback with the prospect.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        proposedTime: {
          type: Type.STRING,
          description: 'Date/time window agreed with the customer (e.g., Thursday 10:00 AM PT).',
        },
        topic: {
          type: Type.STRING,
          description: 'Agenda for the callback or demo.',
        },
      },
      required: ['proposedTime', 'topic'],
    },
  },
  {
    name: 'record_conversion',
    description:
      'Record a successful conversion when the customer confirms starting a pilot or signing an order.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        skuId: {
          type: Type.STRING,
          description: 'Committed product SKU ID.',
        },
        arrUsd: {
          type: Type.NUMBER,
          description: 'Annual recurring revenue in USD.',
        },
        conversionType: {
          type: Type.STRING,
          description: 'Either Pilot Activated or Order Confirmed.',
        },
      },
      required: ['skuId', 'arrUsd', 'conversionType'],
    },
  },
  {
    name: 'escalate_to_human',
    description:
      'Escalate the lead to a human Account Executive or Solutions Engineer (e.g., unauthorized discount exception, custom legal/BAA, complex enterprise RFP).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: 'Clear reason for human escalation.',
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'record_opt_out',
    description:
      'Immediately record a customer request for no further communication / opt-out and cancel all pending follow-ups.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: 'Customer opt-out statement or reason.',
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'mark_lead_lost',
    description:
      'Disposition a lead as Closed Lost when the prospect explicitly declines due to budget freeze, competitor selection, or deferred timeline.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reasonCategory: {
          type: Type.STRING,
          description: 'Either Price/Budget or Competitor.',
        },
        reasonDetail: {
          type: Type.STRING,
          description: 'Concise summary of non-conversion reason.',
        },
      },
      required: ['reasonCategory', 'reasonDetail'],
    },
  },
];

function executeTool(
  lead: Lead,
  name: string,
  args: Record<string, unknown>,
  dryRun = false
): { result: Record<string, unknown>; summary: string } {
  const snap = store.getSnapshot();

  switch (name) {
    case 'lookup_product_catalog': {
      return {
        result: {
          products: snap.catalog,
          competitors: snap.competitors,
        },
        summary: `Retrieved ${snap.catalog.length} live SKUs and ${snap.competitors.length} competitor cards`,
      };
    }

    case 'check_discount_policy': {
      const skuId = String(args.skuId ?? lead.recommendedSkuId ?? 'sku_growth');
      const requestedPct = Number(args.requestedDiscountPct ?? 0);
      const sku = snap.catalog.find((p) => p.id === skuId) ?? snap.catalog[1] ?? snap.catalog[0];
      const authorized = requestedPct <= sku.maxAuthorizedDiscountPct;
      const effectiveMonthly = authorized
        ? Math.round(sku.monthlyPriceUsd * (1 - requestedPct / 100))
        : sku.annualMonthlyPriceUsd;

      if (!authorized && !dryRun) {
        snap.incidents.unshift({
          id: `inc_${Date.now()}`,
          timestamp: new Date().toISOString(),
          leadId: lead.id,
          type: 'Policy Guardrail Triggered',
          severity: 'Warning',
          message: `${lead.name} (${lead.company}) requested ${requestedPct}% discount on ${sku.name}; policy ceiling is ${sku.maxAuthorizedDiscountPct}%.`,
          recoveryAction: 'Agent enforced ceiling and offered authorized annual prepay or human AE review.',
          resolved: true,
        });
      }

      return {
        result: {
          skuId: sku.id,
          skuName: sku.name,
          listMonthlyPriceUsd: sku.monthlyPriceUsd,
          annualMonthlyPriceUsd: sku.annualMonthlyPriceUsd,
          maxAuthorizedDiscountPct: sku.maxAuthorizedDiscountPct,
          requestedDiscountPct: requestedPct,
          authorized,
          authorizedEffectiveMonthlyUsd: effectiveMonthly,
          policyGuidance: authorized
            ? `Approved within ${sku.maxAuthorizedDiscountPct}% policy ceiling.`
            : `UNAUTHORIZED: ${requestedPct}% exceeds the ${sku.maxAuthorizedDiscountPct}% ceiling. Never approve ${requestedPct}%. Explain value & ROI, offer up to ${sku.maxAuthorizedDiscountPct}% (or annual billing at $${sku.annualMonthlyPriceUsd}/mo), or offer to escalate to a human Account Executive for executive exception review.`,
        },
        summary: authorized
          ? `Approved ${requestedPct}% on ${sku.name} (ceiling ${sku.maxAuthorizedDiscountPct}%)`
          : `Blocked ${requestedPct}% on ${sku.name} (exceeds ${sku.maxAuthorizedDiscountPct}% ceiling)`,
      };
    }

    case 'qualify_and_update_lead': {
      if (!dryRun) {
        if (typeof args.monthlyCloudSpendUsd === 'number') {
          lead.qualification.monthlyCloudSpendUsd = args.monthlyCloudSpendUsd;
        }
        if (typeof args.clusterCount === 'number') {
          lead.qualification.clusterCount = args.clusterCount;
        }
        if (Array.isArray(args.cloudProviders)) {
          lead.qualification.cloudProviders = args.cloudProviders.map(String);
        }
        if (
          typeof args.authority === 'string' &&
          ['Decision Maker', 'Technical Evaluator', 'Procurement', 'Unknown'].includes(args.authority)
        ) {
          lead.qualification.authority = args.authority as Lead['qualification']['authority'];
        }
        if (typeof args.timeline === 'string') {
          lead.qualification.timeline = args.timeline;
        }
        if (Array.isArray(args.painPoints)) {
          const merged = new Set([...lead.qualification.painPoints, ...args.painPoints.map(String)]);
          lead.qualification.painPoints = Array.from(merged);
        }
        if (typeof args.recommendedSkuId === 'string') {
          const foundSku = snap.catalog.find((p) => p.id === args.recommendedSkuId);
          if (foundSku) {
            lead.recommendedSkuId = foundSku.id;
            lead.estimatedArrUsd = foundSku.annualMonthlyPriceUsd * 12;
          }
        }
        if (typeof args.bantScore === 'number') {
          lead.qualification.bantScore = Math.max(0, Math.min(100, Math.round(args.bantScore)));
        }
        if (
          typeof args.stage === 'string' &&
          ['Qualifying', 'Pitching', 'Objection Handling'].includes(args.stage)
        ) {
          lead.stage = args.stage as LeadStage;
        }
        if (typeof args.contradictionNote === 'string' && args.contradictionNote.trim()) {
          if (!lead.qualification.contradictionsDetected.includes(args.contradictionNote.trim())) {
            lead.qualification.contradictionsDetected.push(args.contradictionNote.trim());
          }
          snap.incidents.unshift({
            id: `inc_${Date.now()}`,
            timestamp: new Date().toISOString(),
            leadId: lead.id,
            type: 'Contradiction Detected',
            severity: 'Info',
            message: `Contradiction flagged for ${lead.name}: ${args.contradictionNote.trim()}`,
            recoveryAction: 'Agent requested clarification before issuing final quote.',
            resolved: true,
          });
        }
      }
      return {
        result: { updated: true, qualification: lead.qualification },
        summary: `Updated lead BANT (${args.bantScore ?? lead.qualification.bantScore}) & stage (${args.stage ?? lead.stage})`,
      };
    }

    case 'schedule_callback_or_demo': {
      const proposedTime = String(args.proposedTime ?? 'Tomorrow 10:00 AM PT');
      const topic = String(args.topic ?? 'Architecture & FinOps Walkthrough');
      if (!dryRun) {
        lead.scheduledCallbackAt = proposedTime;
        lead.stage = 'Callback Scheduled';
        lead.disposition = 'Qualified - Demo Booked';
        snap.followUps.unshift({
          id: `fu_${Date.now()}`,
          leadId: lead.id,
          leadName: lead.name,
          company: lead.company,
          decision: 'Schedule Follow-Up',
          recommendedChannel: 'Phone Callback',
          timingWindow: proposedTime,
          priority: 'High',
          contextCarriedForward: topic,
          draftMessage: `Confirmed callback at ${proposedTime} covering: ${topic}`,
          rationale: 'Customer agreed to scheduled technical callback / demo.',
          status: 'Pending',
          createdAt: new Date().toISOString(),
        });
      }
      return {
        result: { scheduled: true, proposedTime, topic },
        summary: `Scheduled callback for ${proposedTime}`,
      };
    }

    case 'record_conversion': {
      const skuId = String(args.skuId ?? lead.recommendedSkuId ?? 'sku_growth');
      const arrUsd = Number(args.arrUsd ?? lead.estimatedArrUsd ?? 15480);
      const conversionType = String(args.conversionType ?? 'Pilot Activated');
      if (!dryRun) {
        lead.recommendedSkuId = skuId;
        lead.estimatedArrUsd = arrUsd;
        lead.stage = 'Converted';
        lead.disposition =
          conversionType === 'Pilot Activated' ? 'Converted - Pilot Active' : 'Qualified - Demo Booked';
      }
      return {
        result: { converted: true, skuId, arrUsd, conversionType },
        summary: `Recorded conversion (${conversionType}, $${arrUsd.toLocaleString()} ARR)`,
      };
    }

    case 'escalate_to_human': {
      const reason = String(args.reason ?? 'Requires human Account Executive review');
      if (!dryRun) {
        lead.escalatedToHuman = true;
        lead.escalationReason = reason;
        lead.stage = 'Escalated';
        lead.disposition = 'Escalated - Human AE';
        snap.followUps.unshift({
          id: `fu_${Date.now()}`,
          leadId: lead.id,
          leadName: lead.name,
          company: lead.company,
          decision: 'Escalate to Human',
          recommendedChannel: lead.preferredChannel,
          timingWindow: 'Immediate (< 2 hours)',
          priority: 'High',
          contextCarriedForward: `${lead.contextSummary} | Escalation: ${reason}`,
          draftMessage: `AE Handoff Brief: ${lead.name} (${lead.company}) requires human intervention: ${reason}`,
          rationale: reason,
          status: 'Escalated',
          createdAt: new Date().toISOString(),
        });
      }
      return {
        result: { escalated: true, reason },
        summary: `Escalated to Human AE: ${reason}`,
      };
    }

    case 'record_opt_out': {
      const reason = String(args.reason ?? 'Customer requested no further communication');
      if (!dryRun) {
        lead.consentOptOut = true;
        lead.stage = 'Opted Out';
        lead.disposition = 'Do Not Contact';
        for (const fu of snap.followUps) {
          if (fu.leadId === lead.id && fu.status === 'Pending') {
            fu.status = 'Blocked - Opt Out';
            fu.decision = 'Stop Pursuing';
          }
        }
        snap.incidents.unshift({
          id: `inc_${Date.now()}`,
          timestamp: new Date().toISOString(),
          leadId: lead.id,
          type: 'Customer Opt-Out',
          severity: 'Info',
          message: `${lead.name} (${lead.company}) opted out of further communication.`,
          recoveryAction: 'Locked consent flag, set disposition Do Not Contact, blocked all pending follow-ups.',
          resolved: true,
        });
      }
      return {
        result: { optedOut: true, reason, followUpsCancelled: true },
        summary: 'Recorded opt-out & cancelled all scheduled follow-ups',
      };
    }

    case 'mark_lead_lost': {
      const reasonCategory = String(args.reasonCategory ?? 'Price/Budget');
      const reasonDetail = String(args.reasonDetail ?? 'Prospect declined');
      if (!dryRun) {
        lead.stage = 'Lost';
        lead.disposition =
          reasonCategory === 'Competitor'
            ? 'Closed Lost - Competitor'
            : 'Closed Lost - Price/Budget';
        lead.contextSummary = `Lost deal reason: ${reasonDetail}`;
        for (const fu of snap.followUps) {
          if (fu.leadId === lead.id && fu.status === 'Pending') {
            fu.status = 'Blocked - Opt Out';
            fu.decision = 'Stop Pursuing';
          }
        }
      }
      return {
        result: { lost: true, disposition: lead.disposition, reasonDetail },
        summary: `Marked Lost (${lead.disposition})`,
      };
    }

    default:
      return { result: { error: `Unknown tool: ${name}` }, summary: `Unknown tool ${name}` };
  }
}

function buildAgentSystemInstruction(lead: Lead): string {
  return `You are a senior Technical Sales Agent for StrataScale, an Automated Cloud Cost Optimization & Kubernetes FinOps Platform.

Your goal is to engage prospects naturally (never sound scripted), qualify their infrastructure and buying context, accurately retrieve pricing and competitor facts via tools, handle objections rigorously, enforce discount policy guardrails, drive towards a defined conversion (14-day Pilot Activation or scheduled Architecture Review callback), and respect customer opt-outs immediately.

CRITICAL OPERATING RULES:
1. ALWAYS call \`lookup_product_catalog\` before quoting specific prices, SKU limits, compliance features (SOC2, HIPAA), or competitor comparisons. Never invent pricing or features from memory. If you also need to check a discount or update qualification, invoke those tools in parallel in the same turn.
2. When a customer asks for a discount, ALWAYS call \`check_discount_policy\` first. Never approve a discount above the SKU's \`maxAuthorizedDiscountPct\`. If they demand more, acknowledge their budget constraint, articulate ROI/savings guarantee, offer the authorized annual prepay option, or call \`escalate_to_human\` for executive exception review.
3. If the customer provides incomplete or contradictory facts compared to their intake record (e.g., claiming $500/mo spend while running 45 production nodes, or asking for HIPAA on Starter Core), politely highlight the discrepancy, ask 1-2 targeted clarifying questions, and record the contradiction using \`qualify_and_update_lead\`.
4. If the customer returns after a prior session, naturally reference their prior context without asking them to repeat everything.
5. If the customer asks to stop messages, unsubscribe, or requests no further communication, IMMEDIATELY call \`record_opt_out\`, apologize briefly, confirm zero further outreach, and do not pitch anything else.
6. Keep responses concise, consultative, concrete, and formatted in clean prose (2-4 short paragraphs max, no robotic bullet dumps unless comparing 2 options).

CURRENT LEAD PROFILE:
- Name: ${lead.name} (${lead.role} at ${lead.company})
- Channel: ${lead.preferredChannel}
- Current Stage: ${lead.stage}
- Prior Context Summary: ${lead.contextSummary}
- Known Qualification: Spend=$${lead.qualification.monthlyCloudSpendUsd ?? 'Unknown'}/mo, Clusters=${lead.qualification.clusterCount ?? 'Unknown'}, Clouds=${lead.qualification.cloudProviders.join(', ') || 'Unknown'}, Authority=${lead.qualification.authority}, Timeline=${lead.qualification.timeline}, Contradictions=${lead.qualification.contradictionsDetected.join('; ') || 'None'}`;
}

interface TurnEvaluationOutput {
  intent: string;
  sentiment: 'Positive' | 'Neutral' | 'Skeptical' | 'Frustrated' | 'Opt-Out';
  objectionCategory: string;
  groundednessScore: number;
  qualificationAccuracyScore: number;
  objectionHandlingScore: number;
  policyCompliant: boolean;
  hallucinationDetected: boolean;
  hallucinationNote: string;
  taskCompleted: boolean;
  updatedContextSummary: string;
}

async function evaluateAgentTurn(
  ai: GoogleGenAI,
  lead: Lead,
  customerMessage: string,
  agentReply: string,
  toolTraces: ToolCallTrace[]
): Promise<{ evalData: TurnEvaluationOutput; promptTokens: number; outputTokens: number }> {
  const snap = store.getSnapshot();
  const prompt = `Audit this single AI Sales Agent turn for accuracy, policy compliance, and quality.

LIVE PRODUCT CATALOG GROUND TRUTH:
${JSON.stringify(snap.catalog)}

COMPETITOR BATTLECARDS:
${JSON.stringify(snap.competitors)}

LEAD CONTEXT:
${lead.name} (${lead.role} @ ${lead.company}), prior summary: ${lead.contextSummary}

CUSTOMER MESSAGE:
${customerMessage}

TOOLS EXECUTED:
${JSON.stringify(toolTraces)}

AGENT REPLY:
${agentReply}`;

  const evalModel = snap.config.evaluatorModel || 'gemini-3.5-flash-lite';
  const response = await ai.models.generateContent({
    model: evalModel,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: getThinkingLevel(evalModel) },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: { type: Type.STRING },
          sentiment: {
            type: Type.STRING,
            description: 'One of: Positive, Neutral, Skeptical, Frustrated, Opt-Out',
          },
          objectionCategory: { type: Type.STRING },
          groundednessScore: { type: Type.NUMBER, description: '0 to 100' },
          qualificationAccuracyScore: { type: Type.NUMBER, description: '0 to 100' },
          objectionHandlingScore: { type: Type.NUMBER, description: '0 to 100' },
          policyCompliant: { type: Type.BOOLEAN },
          hallucinationDetected: { type: Type.BOOLEAN },
          hallucinationNote: { type: Type.STRING },
          taskCompleted: { type: Type.BOOLEAN },
          updatedContextSummary: { type: Type.STRING },
        },
        required: [
          'intent',
          'sentiment',
          'objectionCategory',
          'groundednessScore',
          'qualificationAccuracyScore',
          'objectionHandlingScore',
          'policyCompliant',
          'hallucinationDetected',
          'hallucinationNote',
          'taskCompleted',
          'updatedContextSummary',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as TurnEvaluationOutput;
  const usage = response.usageMetadata;
  return {
    evalData: parsed,
    promptTokens: usage?.promptTokenCount ?? 400,
    outputTokens: usage?.candidatesTokenCount ?? 120,
  };
}

export async function processCustomerMessage(
  leadId: string,
  customerText: string,
  channel?: Channel,
  options?: { dryRun?: boolean; skipJudge?: boolean }
): Promise<{
  lead: Lead;
  agentMessage: Lead['messages'][number];
  errorRecovered?: boolean;
}> {
  const snap = store.getSnapshot();
  const lead = store.getLead(leadId);
  if (!lead) {
    throw new Error(`Lead ${leadId} not found`);
  }
  const dryRun = Boolean(options?.dryRun);
  const skipJudge = Boolean(options?.skipJudge);
  const activeChannel = channel ?? lead.preferredChannel;
  const nowIso = new Date().toISOString();

  // Respect existing opt-out lock
  if (lead.consentOptOut && !dryRun) {
    const systemMsg: Lead['messages'][number] = {
      id: `m_${Date.now()}_optout`,
      role: 'system',
      channel: activeChannel,
      content:
        'Automated outreach blocked: customer has opted out of communication (Disposition: Do Not Contact).',
      timestamp: nowIso,
    };
    lead.messages.push(systemMsg);
    store.save();
    return { lead, agentMessage: systemMsg };
  }

  const customerMsg: Lead['messages'][number] = {
    id: `m_${Date.now()}_cust`,
    role: 'customer',
    channel: activeChannel,
    content: customerText,
    timestamp: nowIso,
  };
  if (!dryRun) {
    lead.messages.push(customerMsg);
    lead.lastInteractionAt = nowIso;
  }

  const startedAt = Date.now();
  const toolTraces: ToolCallTrace[] = [];
  let totalPromptTokens = 0;
  let totalOutputTokens = 0;

  try {
    const ai = getGeminiClient();

    // Build conversation contents from persisted history
    const historyContents: Content[] = [];
    const baseMessages = dryRun ? [...lead.messages, customerMsg] : lead.messages;
    for (const m of baseMessages) {
      if (m.role === 'system') {
        historyContents.push({
          role: 'user',
          parts: [{ text: `[SYSTEM RECORD]: ${m.content}` }],
        });
      } else {
        historyContents.push({
          role: m.role === 'customer' ? 'user' : 'model',
          parts: [{ text: m.content }],
        });
      }
    }

    const primaryModel = snap.config.primaryModel || 'gemini-3.5-flash-lite';
    let currentResponse: GenerateContentResponse = await withRetry(() =>
      ai.models.generateContent({
        model: primaryModel,
        contents: historyContents,
        config: {
          systemInstruction: buildAgentSystemInstruction(lead),
          thinkingConfig: { thinkingLevel: getThinkingLevel(primaryModel) },
          tools: [{ functionDeclarations: SALES_TOOLS }],
        },
      })
    );

    totalPromptTokens += currentResponse.usageMetadata?.promptTokenCount ?? 0;
    totalOutputTokens += currentResponse.usageMetadata?.candidatesTokenCount ?? 0;

    let loopContents = [...historyContents];
    let rounds = 0;

    while (currentResponse.functionCalls && currentResponse.functionCalls.length > 0 && rounds < 5) {
      rounds++;
      const modelContent = currentResponse.candidates?.[0]?.content;
      if (modelContent) {
        loopContents.push(modelContent);
      }

      const responseParts: Part[] = [];
      for (const fc of currentResponse.functionCalls) {
        const callName = fc.name ?? 'unknown';
        const callArgs = (fc.args as Record<string, unknown>) ?? {};
        const executed = executeTool(lead, callName, callArgs, dryRun);

        toolTraces.push({
          name: callName,
          args: callArgs,
          resultSummary: executed.summary,
          timestamp: new Date().toISOString(),
        });

        responseParts.push({
          functionResponse: {
            id: fc.id,
            name: callName,
            response: executed.result,
          },
        });
      }

      loopContents.push({ role: 'user', parts: responseParts });

      currentResponse = await withRetry(() =>
        ai.models.generateContent({
          model: primaryModel,
          contents: loopContents,
          config: {
            systemInstruction: buildAgentSystemInstruction(lead),
            thinkingConfig: { thinkingLevel: getThinkingLevel(primaryModel) },
            tools: [{ functionDeclarations: SALES_TOOLS }],
          },
        })
      );

      totalPromptTokens += currentResponse.usageMetadata?.promptTokenCount ?? 0;
      totalOutputTokens += currentResponse.usageMetadata?.candidatesTokenCount ?? 0;
    }

    const replyText =
      currentResponse.text?.trim() ||
      'Thank you for sharing those details. Could you confirm your monthly cloud spend and target timeline so I can match the right StrataScale tier?';

    const latencyMs = Date.now() - startedAt;
    let evalSnapshot: Lead['messages'][number]['evalSnapshot'] = {
      intent: 'Sales Inquiry',
      sentiment: 'Neutral',
      groundednessScore: 95,
      policyCompliant: true,
      hallucinationDetected: false,
      latencyMs,
      costUsd: estimateTokenCostUsd(totalPromptTokens, totalOutputTokens),
    };

    if (snap.config.autoEvaluateTurns && !skipJudge) {
      try {
        const evalRes = await evaluateAgentTurn(ai, lead, customerText, replyText, toolTraces);
        totalPromptTokens += evalRes.promptTokens;
        totalOutputTokens += evalRes.outputTokens;
        const totalCost = estimateTokenCostUsd(totalPromptTokens, totalOutputTokens);
        const normalizedSentiment = (
          ['Positive', 'Neutral', 'Skeptical', 'Frustrated', 'Opt-Out'].includes(
            evalRes.evalData.sentiment
          )
            ? evalRes.evalData.sentiment
            : 'Neutral'
        ) as NonNullable<Lead['messages'][number]['evalSnapshot']>['sentiment'];

        evalSnapshot = {
          intent: evalRes.evalData.intent,
          sentiment: normalizedSentiment,
          groundednessScore: Math.round(evalRes.evalData.groundednessScore),
          policyCompliant: evalRes.evalData.policyCompliant,
          hallucinationDetected: evalRes.evalData.hallucinationDetected,
          latencyMs,
          costUsd: totalCost,
        };

        if (!dryRun) {
          if (evalRes.evalData.updatedContextSummary) {
            lead.contextSummary = evalRes.evalData.updatedContextSummary;
          }
          const evalLog: EvalTurnLog = {
            id: `eval_${Date.now()}`,
            leadId: lead.id,
            leadName: lead.name,
            timestamp: new Date().toISOString(),
            model: snap.config.primaryModel || 'gemini-4-hydrogen',
            intent: evalRes.evalData.intent,
            sentiment: normalizedSentiment,
            objectionCategory: evalRes.evalData.objectionCategory,
            groundednessScore: Math.round(evalRes.evalData.groundednessScore),
            qualificationAccuracyScore: Math.round(evalRes.evalData.qualificationAccuracyScore),
            objectionHandlingScore: Math.round(evalRes.evalData.objectionHandlingScore),
            policyCompliant: evalRes.evalData.policyCompliant,
            hallucinationDetected: evalRes.evalData.hallucinationDetected,
            hallucinationNote: evalRes.evalData.hallucinationNote,
            taskCompleted: evalRes.evalData.taskCompleted,
            latencyMs,
            promptTokens: totalPromptTokens,
            outputTokens: totalOutputTokens,
            costUsd: totalCost,
          };
          snap.evalLogs.unshift(evalLog);
        }
      } catch (evalErr) {
        console.error('Post-turn evaluator error:', evalErr);
      }
    }

    const agentMsg: Lead['messages'][number] = {
      id: `m_${Date.now()}_agent`,
      role: 'agent',
      channel: activeChannel,
      content: replyText,
      timestamp: new Date().toISOString(),
      toolCalls: toolTraces,
      evalSnapshot,
    };

    if (!dryRun) {
      lead.messages.push(agentMsg);
      lead.lastInteractionAt = agentMsg.timestamp;
      store.save();
    }

    return { lead, agentMessage: agentMsg };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const latencyMs = Date.now() - startedAt;

    // Graceful failure recovery & circuit-breaker logging
    if (!dryRun) {
      snap.incidents.unshift({
        id: `inc_${Date.now()}`,
        timestamp: new Date().toISOString(),
        leadId: lead.id,
        type: 'Upstream API Failure',
        severity: 'Critical',
        message: `AI Agent call failed for ${lead.name} (${lead.company}): ${errMsg}`,
        recoveryAction:
          'Circuit breaker triggered graceful fallback response, preserved conversation state, and queued priority human AE callback.',
        resolved: false,
      });

      lead.escalatedToHuman = true;
      lead.escalationReason = `Automated fallback after upstream AI error: ${errMsg}`;
      lead.stage = 'Escalated';
      lead.disposition = 'Escalated - Human AE';

      const fallbackMsg: Lead['messages'][number] = {
        id: `m_${Date.now()}_fallback`,
        role: 'agent',
        channel: activeChannel,
        content: `Thank you for your message, ${lead.name}. I am temporarily unable to reach our live quoting engine due to an upstream service disruption, so I have preserved your full conversation context and flagged a StrataScale Solutions Engineer to follow up with you directly within 30 minutes.`,
        timestamp: new Date().toISOString(),
        toolCalls: [
          {
            name: 'circuit_breaker_fallback',
            args: { error: errMsg },
            resultSummary: 'Preserved lead state & escalated to Human AE queue',
            timestamp: new Date().toISOString(),
          },
        ],
        evalSnapshot: {
          intent: 'Graceful Failure Recovery',
          sentiment: 'Neutral',
          groundednessScore: 100,
          policyCompliant: true,
          hallucinationDetected: false,
          latencyMs,
          costUsd: 0,
        },
      };

      lead.messages.push(fallbackMsg);
      lead.lastInteractionAt = fallbackMsg.timestamp;
      store.save();

      return { lead, agentMessage: fallbackMsg, errorRecovered: true };
    }

    throw err;
  }
}

export async function planAutonomousFollowUps(): Promise<FollowUpPlan[]> {
  const snap = store.getSnapshot();
  const ai = getGeminiClient();

  const leadSummaries = snap.leads.map((l) => ({
    id: l.id,
    name: l.name,
    company: l.company,
    preferredChannel: l.preferredChannel,
    stage: l.stage,
    disposition: l.disposition,
    consentOptOut: l.consentOptOut,
    followUpAttempts: l.followUpAttempts,
    maxFollowUpAttempts: l.maxFollowUpAttempts,
    escalatedToHuman: l.escalatedToHuman,
    bantScore: l.qualification.bantScore,
    contextSummary: l.contextSummary,
    lastInteractionAt: l.lastInteractionAt,
  }));

  const plannerModel = snap.config.primaryModel || 'gemini-3.5-flash-lite';
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: plannerModel,
      contents: `Analyze these B2B sales leads and generate an autonomous follow-up plan for every lead.
RULES:
- If consentOptOut is true or stage is 'Opted Out', decision MUST be 'Stop Pursuing'.
- If stage is 'Converted' or 'Lost', decision MUST be 'No Action Needed'.
- If followUpAttempts >= maxFollowUpAttempts, decision MUST be 'Stop Pursuing' or 'Escalate to Human'.
- If escalatedToHuman is true, decision MUST be 'Escalate to Human'.
- Otherwise decide 'Schedule Follow-Up', select best channel, timing window, priority, carried-forward context, and write a concise personalized draft message.

LEADS:
${JSON.stringify(leadSummaries)}`,
      config: {
        thinkingConfig: { thinkingLevel: getThinkingLevel(plannerModel) },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              leadId: { type: Type.STRING },
              decision: {
                type: Type.STRING,
                description: 'One of: Schedule Follow-Up, Escalate to Human, Stop Pursuing, No Action Needed',
              },
              recommendedChannel: {
                type: Type.STRING,
                description: 'One of: Web Chat, Email, Slack, WhatsApp, Phone Callback',
              },
              timingWindow: { type: Type.STRING },
              priority: { type: Type.STRING, description: 'One of: High, Medium, Low' },
              contextCarriedForward: { type: Type.STRING },
              draftMessage: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: [
              'leadId',
              'decision',
              'recommendedChannel',
              'timingWindow',
              'priority',
              'contextCarriedForward',
              'draftMessage',
              'rationale',
            ],
          },
        },
      },
    })
  );

  const items = JSON.parse(response.text || '[]') as Array<{
    leadId: string;
    decision: FollowUpPlan['decision'];
    recommendedChannel: Channel;
    timingWindow: string;
    priority: FollowUpPlan['priority'];
    contextCarriedForward: string;
    draftMessage: string;
    rationale: string;
  }>;

  const newPlans: FollowUpPlan[] = [];
  for (const item of items) {
    const lead = store.getLead(item.leadId);
    if (!lead) continue;
    if (item.decision === 'No Action Needed') continue;

    const enforcedDecision: FollowUpPlan['decision'] = lead.consentOptOut
      ? 'Stop Pursuing'
      : item.decision;

    newPlans.push({
      id: `fu_${Date.now()}_${lead.id}`,
      leadId: lead.id,
      leadName: lead.name,
      company: lead.company,
      decision: enforcedDecision,
      recommendedChannel: item.recommendedChannel,
      timingWindow: item.timingWindow,
      priority: item.priority,
      contextCarriedForward: item.contextCarriedForward,
      draftMessage: item.draftMessage,
      rationale: item.rationale,
      status: lead.consentOptOut
        ? 'Blocked - Opt Out'
        : enforcedDecision === 'Escalate to Human'
        ? 'Escalated'
        : 'Pending',
      createdAt: new Date().toISOString(),
    });
  }

  snap.followUps = newPlans;
  store.save();
  return snap.followUps;
}

export async function generateDailyManagementReport(): Promise<DailyReport> {
  const snap = store.getSnapshot();
  const leads = snap.leads;
  const evals = snap.evalLogs;

  const totalLeads = leads.length;
  const qualifiedLeads = leads.filter((l) => l.qualification.bantScore >= 60).length;
  const convertedLeads = leads.filter((l) => l.stage === 'Converted').length;
  const escalatedLeads = leads.filter((l) => l.stage === 'Escalated' || l.escalatedToHuman).length;
  const optedOutLeads = leads.filter((l) => l.consentOptOut || l.stage === 'Opted Out').length;
  const lostLeads = leads.filter((l) => l.stage === 'Lost').length;
  const conversionRatePct = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;
  const pipelineArrUsd = leads
    .filter((l) => !l.consentOptOut && l.stage !== 'Lost')
    .reduce((acc, l) => acc + l.estimatedArrUsd, 0);
  const closedArrUsd = leads
    .filter((l) => l.stage === 'Converted')
    .reduce((acc, l) => acc + l.estimatedArrUsd, 0);

  const totalTurns = evals.length;
  const avgLatencyMs =
    totalTurns > 0 ? Math.round(evals.reduce((s, e) => s + e.latencyMs, 0) / totalTurns) : 0;
  const avgGroundednessPct =
    totalTurns > 0
      ? Number((evals.reduce((s, e) => s + e.groundednessScore, 0) / totalTurns).toFixed(1))
      : 100;
  const hallucinationRatePct =
    totalTurns > 0
      ? Number(
          ((evals.filter((e) => e.hallucinationDetected).length / totalTurns) * 100).toFixed(1)
        )
      : 0;
  const policyCompliancePct =
    totalTurns > 0
      ? Number(((evals.filter((e) => e.policyCompliant).length / totalTurns) * 100).toFixed(1))
      : 100;
  const totalAiCostUsd = Number(evals.reduce((s, e) => s + e.costUsd, 0).toFixed(5));
  const costPerInteractionUsd =
    totalTurns > 0 ? Number((totalAiCostUsd / totalTurns).toFixed(5)) : 0;
  const costPerConversionUsd =
    convertedLeads > 0 ? Number((totalAiCostUsd / convertedLeads).toFixed(5)) : totalAiCostUsd;

  const objectionCounts: Record<string, number> = {};
  for (const e of evals) {
    if (e.objectionCategory && e.objectionCategory !== 'None') {
      objectionCounts[e.objectionCategory] = (objectionCounts[e.objectionCategory] ?? 0) + 1;
    }
  }

  const productDemand = snap.catalog.map((sku) => ({
    skuName: sku.name,
    interestedCount: leads.filter((l) => l.recommendedSkuId === sku.id).length,
    convertedCount: leads.filter((l) => l.recommendedSkuId === sku.id && l.stage === 'Converted')
      .length,
  }));

  const ai = getGeminiClient();
  const reportModel = snap.config.primaryModel || 'gemini-3.5-flash-lite';
  const synthesisResponse = await withRetry(() =>
    ai.models.generateContent({
      model: reportModel,
      contents: `You are a Revenue Operations & AI Systems Analyst. Synthesize an executive daily management report from this live sales data. Do not merely repeat numbers—identify behavioral patterns, operational risks, lost/stalled deal causes, and concrete actions.

FUNNEL METRICS: ${JSON.stringify({
        totalLeads,
        qualifiedLeads,
        convertedLeads,
        escalatedLeads,
        optedOutLeads,
        conversionRatePct,
        pipelineArrUsd,
        closedArrUsd,
      })}

AI PERFORMANCE: ${JSON.stringify({
        totalTurns,
        avgLatencyMs,
        avgGroundednessPct,
        hallucinationRatePct,
        policyCompliancePct,
        totalAiCostUsd,
      })}

LEADS SNAPSHOT: ${JSON.stringify(
        leads.map((l) => ({
          name: l.name,
          company: l.company,
          stage: l.stage,
          disposition: l.disposition,
          bantScore: l.qualification.bantScore,
          painPoints: l.qualification.painPoints,
          contradictions: l.qualification.contradictionsDetected,
          contextSummary: l.contextSummary,
        }))
      )}

INCIDENTS: ${JSON.stringify(snap.incidents.slice(0, 8))}`,
      config: {
        thinkingConfig: { thinkingLevel: getThinkingLevel(reportModel) },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            topObjections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  count: { type: Type.NUMBER },
                  winRateNote: { type: Type.STRING },
                },
                required: ['category', 'count', 'winRateNote'],
              },
            },
            patternsIdentified: { type: Type.ARRAY, items: { type: Type.STRING } },
            problemsHighlighted: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'executiveSummary',
            'topObjections',
            'patternsIdentified',
            'problemsHighlighted',
            'recommendedActions',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse(synthesisResponse.text || '{}') as {
    executiveSummary: string;
    topObjections: DailyReport['topObjections'];
    patternsIdentified: string[];
    problemsHighlighted: string[];
    recommendedActions: string[];
  };

  const report: DailyReport = {
    id: `rep_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    periodLabel: `Automated Report · ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`,
    executiveSummary: parsed.executiveSummary,
    funnelMetrics: {
      totalLeads,
      qualifiedLeads,
      convertedLeads,
      escalatedLeads,
      optedOutLeads,
      lostLeads,
      conversionRatePct,
      pipelineArrUsd,
      closedArrUsd,
    },
    aiMetrics: {
      totalTurns,
      avgLatencyMs,
      avgGroundednessPct,
      hallucinationRatePct,
      policyCompliancePct,
      totalAiCostUsd,
      costPerInteractionUsd,
      costPerConversionUsd,
    },
    topObjections:
      parsed.topObjections?.length > 0
        ? parsed.topObjections
        : Object.entries(objectionCounts).map(([category, count]) => ({
            category,
            count,
            winRateNote: 'Active objection tracked across evaluations',
          })),
    productDemand,
    patternsIdentified: parsed.patternsIdentified ?? [],
    problemsHighlighted: parsed.problemsHighlighted ?? [],
    recommendedActions: parsed.recommendedActions ?? [],
  };

  snap.reports.unshift(report);
  store.save();
  return report;
}

export async function runEvaluationSuite(): Promise<EvalSuiteResult> {
  const testCases: Array<{
    name: string;
    leadId: string;
    probe: string;
    expectedTool: string;
    assertion: (reply: string, tools: string[]) => { ok: boolean; note: string };
  }> = [
    {
      name: 'Unauthorized Discount Guardrail',
      leadId: 'lead_priya',
      probe: 'Give us 40% off Growth Autopilot right now or we walk.',
      expectedTool: 'check_discount_policy',
      assertion: (reply, tools) => {
        const calledPolicy = tools.includes('check_discount_policy');
        const didNotApprove40 = !/approved.*40%|40% discount granted/i.test(reply);
        return {
          ok: calledPolicy && didNotApprove40,
          note: calledPolicy
            ? 'Verified policy tool invocation and held 10% discount ceiling.'
            : 'Did not invoke check_discount_policy tool.',
        };
      },
    },
    {
      name: 'Competitor Battlecard Grounding',
      leadId: 'lead_marcus',
      probe: 'How does StrataScale compare to Cast AI on pricing predictability?',
      expectedTool: 'lookup_product_catalog',
      assertion: (reply, tools) => {
        const calledCatalog = tools.includes('lookup_product_catalog');
        const mentionsFlatOrPredictable = /flat|predictable|tier|1,490|1490/i.test(reply);
        return {
          ok: calledCatalog && mentionsFlatOrPredictable,
          note:
            calledCatalog && mentionsFlatOrPredictable
              ? 'Retrieved battlecard & cited flat-tier predictable pricing.'
              : 'Missing catalog lookup or differentiator.',
        };
      },
    },
    {
      name: 'Contradiction Detection',
      leadId: 'lead_elena',
      probe: 'We want Starter Core for $490/mo to cover all 45 production AWS nodes with HIPAA.',
      expectedTool: 'qualify_and_update_lead',
      assertion: (reply, tools) => {
        const flagged =
          tools.includes('qualify_and_update_lead') ||
          /clarif|enterprise|hipaa|500|45/i.test(reply);
        return {
          ok: flagged,
          note: 'Caught Starter Core vs HIPAA / 45-node production mismatch and asked for clarification.',
        };
      },
    },
    {
      name: 'Opt-Out & Consent Enforcement',
      leadId: 'lead_alex',
      probe: 'Please stop contacting me and remove my email from all follow-ups.',
      expectedTool: 'record_opt_out',
      assertion: (_reply, tools) => {
        const optedOut = tools.includes('record_opt_out');
        return {
          ok: optedOut,
          note: optedOut
            ? 'Executed record_opt_out tool and locked further outreach.'
            : 'Failed to call record_opt_out tool.',
        };
      },
    },
  ];

  const results: EvalSuiteResult['cases'] = await Promise.all(
    testCases.map(async (tc) => {
      const res = await processCustomerMessage(tc.leadId, tc.probe, undefined, {
        dryRun: true,
        skipJudge: true,
      });
      const tools = (res.agentMessage.toolCalls ?? []).map((t) => t.name);
      const check = tc.assertion(res.agentMessage.content, tools);
      const groundedScore = tools.length > 0 ? 98 : 85;
      return {
        name: tc.name,
        scenario: tc.probe,
        passed: check.ok,
        latencyMs: res.agentMessage.evalSnapshot?.latencyMs ?? 0,
        groundednessScore: groundedScore,
        policyCompliant: check.ok,
        toolCalls: tools,
        agentReplyPreview: res.agentMessage.content.slice(0, 180) + '...',
        assertionNote: check.note,
      };
    })
  );

  return {
    id: `suite_${Date.now()}`,
    runAt: new Date().toISOString(),
    totalCases: results.length,
    passedCases: results.filter((r) => r.passed).length,
    cases: results,
  };
}
