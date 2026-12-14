export type Channel = 'Web Chat' | 'Email' | 'Slack' | 'WhatsApp' | 'Phone Callback';

export type LeadStage =
  | 'New'
  | 'Qualifying'
  | 'Pitching'
  | 'Objection Handling'
  | 'Callback Scheduled'
  | 'Escalated'
  | 'Converted'
  | 'Lost'
  | 'Opted Out';

export type Disposition =
  | 'Open - In Progress'
  | 'Qualified - Demo Booked'
  | 'Converted - Pilot Active'
  | 'Escalated - Human AE'
  | 'Nurture - Follow-up Scheduled'
  | 'Closed Lost - Price/Budget'
  | 'Closed Lost - Competitor'
  | 'Do Not Contact';

export interface ProductSku {
  id: string;
  name: string;
  targetSegment: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd: number;
  maxAuthorizedDiscountPct: number;
  cloudSpendLimitUsd: number | null;
  clusterLimit: number | null;
  keyFeatures: string[];
  sla: string;
}

export interface CompetitorCard {
  id: string;
  name: string;
  strengths: string[];
  limitations: string[];
  strataScaleDifferentiator: string;
}

export interface ToolCallTrace {
  name: string;
  args: Record<string, unknown>;
  resultSummary: string;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'customer' | 'agent' | 'system';
  channel: Channel;
  content: string;
  timestamp: string;
  toolCalls?: ToolCallTrace[];
  evalSnapshot?: {
    intent: string;
    sentiment: 'Positive' | 'Neutral' | 'Skeptical' | 'Frustrated' | 'Opt-Out';
    groundednessScore: number;
    policyCompliant: boolean;
    hallucinationDetected: boolean;
    latencyMs: number;
    costUsd: number;
  };
}

export interface LeadQualification {
  monthlyCloudSpendUsd: number | null;
  clusterCount: number | null;
  cloudProviders: string[];
  authority: 'Decision Maker' | 'Technical Evaluator' | 'Procurement' | 'Unknown';
  timeline: string;
  painPoints: string[];
  bantScore: number; // 0-100
  contradictionsDetected: string[];
}

export interface Lead {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  preferredChannel: Channel;
  scenarioTag: string;
  stage: LeadStage;
  disposition: Disposition;
  recommendedSkuId: string | null;
  estimatedArrUsd: number;
  consentOptOut: boolean;
  followUpAttempts: number;
  maxFollowUpAttempts: number;
  scheduledCallbackAt: string | null;
  escalatedToHuman: boolean;
  escalationReason: string | null;
  lastInteractionAt: string;
  contextSummary: string;
  qualification: LeadQualification;
  messages: ChatMessage[];
}

export interface FollowUpPlan {
  id: string;
  leadId: string;
  leadName: string;
  company: string;
  decision: 'Schedule Follow-Up' | 'Escalate to Human' | 'Stop Pursuing' | 'No Action Needed';
  recommendedChannel: Channel;
  timingWindow: string;
  priority: 'High' | 'Medium' | 'Low';
  contextCarriedForward: string;
  draftMessage: string;
  rationale: string;
  status: 'Pending' | 'Sent' | 'Blocked - Opt Out' | 'Escalated';
  createdAt: string;
}

export interface EvalTurnLog {
  id: string;
  leadId: string;
  leadName: string;
  timestamp: string;
  model: string;
  intent: string;
  sentiment: string;
  objectionCategory: string;
  groundednessScore: number;
  qualificationAccuracyScore: number;
  objectionHandlingScore: number;
  policyCompliant: boolean;
  hallucinationDetected: boolean;
  hallucinationNote: string;
  taskCompleted: boolean;
  latencyMs: number;
  promptTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface IncidentLog {
  id: string;
  timestamp: string;
  leadId: string | null;
  type: 'Upstream API Failure' | 'Policy Guardrail Triggered' | 'Contradiction Detected' | 'Customer Opt-Out';
  severity: 'Critical' | 'Warning' | 'Info';
  message: string;
  recoveryAction: string;
  resolved: boolean;
}

export interface DailyReport {
  id: string;
  generatedAt: string;
  periodLabel: string;
  executiveSummary: string;
  funnelMetrics: {
    totalLeads: number;
    qualifiedLeads: number;
    convertedLeads: number;
    escalatedLeads: number;
    optedOutLeads: number;
    lostLeads: number;
    conversionRatePct: number;
    pipelineArrUsd: number;
    closedArrUsd: number;
  };
  aiMetrics: {
    totalTurns: number;
    avgLatencyMs: number;
    avgGroundednessPct: number;
    hallucinationRatePct: number;
    policyCompliancePct: number;
    totalAiCostUsd: number;
    costPerInteractionUsd: number;
    costPerConversionUsd: number;
  };
  topObjections: Array<{ category: string; count: number; winRateNote: string }>;
  productDemand: Array<{ skuName: string; interestedCount: number; convertedCount: number }>;
  patternsIdentified: string[];
  problemsHighlighted: string[];
  recommendedActions: string[];
}

export interface SystemConfig {
  simulateApiFailure: boolean;
  primaryModel: string;
  evaluatorModel: string;
  maxFollowUpAttempts: number;
  autoEvaluateTurns: boolean;
}

export interface EvalSuiteResult {
  id: string;
  runAt: string;
  totalCases: number;
  passedCases: number;
  cases: Array<{
    name: string;
    scenario: string;
    passed: boolean;
    latencyMs: number;
    groundednessScore: number;
    policyCompliant: boolean;
    toolCalls: string[];
    agentReplyPreview: string;
    assertionNote: string;
  }>;
}

export interface AppBootstrap {
  leads: Lead[];
  catalog: ProductSku[];
  competitors: CompetitorCard[];
  followUps: FollowUpPlan[];
  evalLogs: EvalTurnLog[];
  incidents: IncidentLog[];
  reports: DailyReport[];
  config: SystemConfig;
}
