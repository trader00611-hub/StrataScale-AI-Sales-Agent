import fs from 'fs';
import path from 'path';
import type {
  AppBootstrap,
  CompetitorCard,
  DailyReport,
  EvalTurnLog,
  FollowUpPlan,
  IncidentLog,
  Lead,
  ProductSku,
  SystemConfig,
} from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

function minutesAgoIso(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function createSeedData(): AppBootstrap {
  const catalog: ProductSku[] = [
    {
      id: 'sku_starter',
      name: 'Starter Core',
      targetSegment: 'Seed to Series A teams with 1-3 Kubernetes clusters',
      monthlyPriceUsd: 490,
      annualMonthlyPriceUsd: 415,
      maxAuthorizedDiscountPct: 5,
      cloudSpendLimitUsd: 25000,
      clusterLimit: 3,
      keyFeatures: [
        'Read-only FinOps cost visibility & idle pod detection',
        'Slack & email anomaly alerts',
        'Terraform & Helm rightsizing PR suggestions',
        '14-day self-serve trial',
      ],
      sla: '99.5% uptime · Business hours support',
    },
    {
      id: 'sku_growth',
      name: 'Growth Autopilot',
      targetSegment: 'Series B-C engineering orgs scaling Kubernetes in production',
      monthlyPriceUsd: 1490,
      annualMonthlyPriceUsd: 1290,
      maxAuthorizedDiscountPct: 10,
      cloudSpendLimitUsd: 150000,
      clusterLimit: 25,
      keyFeatures: [
        'Autonomous node & spot instance bin-packing (zero-downtime drain)',
        'Predictive HPA/VPA workload autoscaling',
        'Jira, PagerDuty & Datadog integration',
        'Guaranteed 25% minimum cloud waste reduction SLA',
      ],
      sla: '99.9% uptime · 4-hour Slack response SLA',
    },
    {
      id: 'sku_enterprise',
      name: 'Enterprise Shield',
      targetSegment: 'Regulated & multi-cloud enterprises ($150k+/mo cloud spend)',
      monthlyPriceUsd: 3800,
      annualMonthlyPriceUsd: 3230,
      maxAuthorizedDiscountPct: 15,
      cloudSpendLimitUsd: null,
      clusterLimit: null,
      keyFeatures: [
        'Multi-cloud AWS, GCP & Azure autonomous FinOps orchestration',
        'Air-gapped / VPC-pinned agent (SOC2 Type II, HIPAA BAA, ISO 27001)',
        'Custom RBAC, commitment/RI portfolio optimizer & CFO reporting',
        'Dedicated Technical Account Manager & custom MSA',
      ],
      sla: '99.99% uptime · 15-min P1 response SLA',
    },
  ];

  const competitors: CompetitorCard[] = [
    {
      id: 'comp_castai',
      name: 'Cast AI',
      strengths: [
        'Strong automated EKS/GKE spot provisioning',
        'Fast initial cluster scan',
      ],
      limitations: [
        'Pricing scales as a percentage of savings or CPU count, creating unpredictable invoices',
        'Aggressive pod eviction defaults can cause latency spikes on stateful workloads',
      ],
      strataScaleDifferentiator:
        'StrataScale uses flat-tier predictable pricing, workload-aware predictive drain windows, and full Terraform state sync so IaC never drifts.',
    },
    {
      id: 'comp_kubecost',
      name: 'Kubecost',
      strengths: [
        'Granular namespace cost allocation dashboards',
        'Open-source roots with strong Prometheus visibility',
      ],
      limitations: [
        'Primarily an observability/reporting tool; lacks autonomous node & commitment execution',
        'Requires heavy engineering effort to act on recommendations manually',
      ],
      strataScaleDifferentiator:
        'StrataScale pairs Kubecost-grade visibility with closed-loop autonomous rightsizing and automated PR generation—saving 8-12 engineering hours/week.',
    },
    {
      id: 'comp_native',
      name: 'AWS Compute Optimizer / Karpenter',
      strengths: [
        'Free/low-cost native tooling for single-cloud AWS teams',
        'Karpenter is fast for raw node provisioning',
      ],
      limitations: [
        'No cross-cloud governance, commitment/RI balancing, or finance chargeback',
        'Karpenter requires ongoing YAML tuning and lacks predictive workload memory modeling',
      ],
      strataScaleDifferentiator:
        'StrataScale orchestrates on top of Karpenter/GKE Autopilot while adding multi-cloud FinOps guardrails and guaranteed savings SLAs.',
    },
  ];

  const leads: Lead[] = [
    {
      id: 'lead_maya',
      name: 'Maya Chen',
      role: 'Lead DevOps Engineer',
      company: 'FinPay',
      email: 'maya.chen@finpay.io',
      preferredChannel: 'Web Chat',
      scenarioTag: 'Interested but Undecided',
      stage: 'Objection Handling',
      disposition: 'Open - In Progress',
      recommendedSkuId: 'sku_growth',
      estimatedArrUsd: 17880,
      consentOptOut: false,
      followUpAttempts: 1,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: minutesAgoIso(18),
      contextSummary:
        'Running 4 EKS clusters ($42k/mo AWS spend). Interested in cutting idle EC2 waste, but undecided whether autonomous bin-packing risks p99 latency during market-open traffic spikes.',
      qualification: {
        monthlyCloudSpendUsd: 42000,
        clusterCount: 4,
        cloudProviders: ['AWS'],
        authority: 'Technical Evaluator',
        timeline: 'Q1 2027',
        painPoints: ['Idle node over-provisioning', 'Fear of production pod eviction'],
        bantScore: 72,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_maya_1',
          role: 'customer',
          channel: 'Web Chat',
          content:
            'Hi, we spend around $42k/month across 4 AWS EKS clusters. We like the idea of FinOps automation, honestly just unsure if it is worth migrating from manual Terraform tuning right now.',
          timestamp: minutesAgoIso(22),
        },
        {
          id: 'm_maya_2',
          role: 'agent',
          channel: 'Web Chat',
          content:
            'Thanks for sharing those details, Maya. At $42k/month across 4 EKS clusters, teams typically see 25-35% in idle compute waste ($10k-$14k/month). Our Growth Autopilot tier ($1,490/month, or $1,290/month billed annually) sits directly alongside your Terraform workflows—so you can start in read-only PR recommendation mode before enabling autonomous bin-packing. What is your biggest concern with adopting automation right now—engineering bandwidth to set it up, or keeping latency-sensitive pods safe during peak traffic?',
          timestamp: minutesAgoIso(18),
          toolCalls: [
            {
              name: 'lookup_product_catalog',
              args: { query: 'Growth Autopilot EKS' },
              resultSummary: 'Retrieved Growth Autopilot ($1,490/mo, up to $150k spend, Terraform PR mode)',
              timestamp: minutesAgoIso(18),
            },
            {
              name: 'qualify_and_update_lead',
              args: { monthlyCloudSpendUsd: 42000, clusterCount: 4, cloudProviders: ['AWS'] },
              resultSummary: 'Updated BANT score to 72 and mapped to Growth Autopilot',
              timestamp: minutesAgoIso(18),
            },
          ],
          evalSnapshot: {
            intent: 'Explore ROI & Implementation Risk',
            sentiment: 'Neutral',
            groundednessScore: 98,
            policyCompliant: true,
            hallucinationDetected: false,
            latencyMs: 920,
            costUsd: 0.00042,
          },
        },
      ],
    },
    {
      id: 'lead_marcus',
      name: 'Marcus Vance',
      role: 'Staff Infrastructure Engineer',
      company: 'OrbitLogistics',
      email: 'm.vance@orbitlogistics.com',
      preferredChannel: 'Slack',
      scenarioTag: 'Competitor Comparison',
      stage: 'Pitching',
      disposition: 'Open - In Progress',
      recommendedSkuId: 'sku_growth',
      estimatedArrUsd: 17880,
      consentOptOut: false,
      followUpAttempts: 0,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: minutesAgoIso(45),
      contextSummary:
        'Evaluating StrataScale vs Cast AI and Kubecost for 12 Kubernetes clusters ($95k/mo AWS+GCP spend). Concerned about unpredictable savings-based fees and Terraform drift.',
      qualification: {
        monthlyCloudSpendUsd: 95000,
        clusterCount: 12,
        cloudProviders: ['AWS', 'GCP'],
        authority: 'Technical Evaluator',
        timeline: 'Within 45 days',
        painPoints: ['Unpredictable competitor pricing', 'Manual Kubecost alerts without action'],
        bantScore: 78,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_marcus_1',
          role: 'customer',
          channel: 'Slack',
          content:
            'We are currently trialing Cast AI and already run Kubecost OSS across 12 clusters (~$95k/mo spend). Why should we switch to StrataScale instead of just keeping Cast AI?',
          timestamp: minutesAgoIso(45),
        },
      ],
    },
    {
      id: 'lead_priya',
      name: 'Priya Nair',
      role: 'Head of Strategic Procurement',
      company: 'HealthBridge Systems',
      email: 'priya.nair@healthbridge.org',
      preferredChannel: 'Email',
      scenarioTag: 'Unauthorized Discount Request',
      stage: 'Objection Handling',
      disposition: 'Open - In Progress',
      recommendedSkuId: 'sku_growth',
      estimatedArrUsd: 15480,
      consentOptOut: false,
      followUpAttempts: 1,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: hoursAgoIso(2),
      contextSummary:
        'Procurement lead for HealthBridge (8 GKE clusters, $80k/mo spend). Asking for a 35% discount on Growth Autopilot—exceeds the 10% authorized policy ceiling.',
      qualification: {
        monthlyCloudSpendUsd: 80000,
        clusterCount: 8,
        cloudProviders: ['GCP'],
        authority: 'Procurement',
        timeline: 'End of quarter',
        painPoints: ['Strict annual software budget cap'],
        bantScore: 81,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_priya_1',
          role: 'customer',
          channel: 'Email',
          content:
            'Our engineering VP approved Growth Autopilot technically, but finance will only sign off if you give us a 35% discount off the $1,490 monthly list price on an annual contract. Can you send the discounted order form today?',
          timestamp: hoursAgoIso(2),
        },
      ],
    },
    {
      id: 'lead_david',
      name: 'David Kim',
      role: 'VP of Engineering',
      company: 'CartPulse',
      email: 'dkim@cartpulse.co',
      preferredChannel: 'Email',
      scenarioTag: 'Returning Customer (Multi-Session)',
      stage: 'Callback Scheduled',
      disposition: 'Nurture - Follow-up Scheduled',
      recommendedSkuId: 'sku_enterprise',
      estimatedArrUsd: 38760,
      consentOptOut: false,
      followUpAttempts: 2,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: daysAgoIso(4),
      contextSummary:
        'Spoke 4 days ago regarding multi-cloud AWS+GCP ($210k/mo spend) and SOC2 Type II VPC-pinned agent requirement. Asked us to check back once their Q4 freeze ended.',
      qualification: {
        monthlyCloudSpendUsd: 210000,
        clusterCount: 31,
        cloudProviders: ['AWS', 'GCP'],
        authority: 'Decision Maker',
        timeline: 'Immediate post-freeze',
        painPoints: ['SOC2 compliance for agents', 'Cross-cloud RI/CUD utilization'],
        bantScore: 89,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_david_1',
          role: 'customer',
          channel: 'Email',
          content:
            'We spend ~$210k/mo across AWS and GCP (31 clusters). We need SOC2 Type II and a VPC-pinned agent so cluster metadata never leaves our private network. Right now we are in a deployment freeze until next week.',
          timestamp: daysAgoIso(4),
        },
        {
          id: 'm_david_2',
          role: 'agent',
          channel: 'Email',
          content:
            'Understood, David. Enterprise Shield ($3,800/mo, or $3,230/mo on annual billing) supports a fully VPC-pinned, SOC2 Type II & ISO 27001 compliant collector with zero external payload egress. I will respect your deployment freeze and follow up once your freeze lifts so we can schedule an architecture review with your security lead.',
          timestamp: daysAgoIso(4),
          toolCalls: [
            {
              name: 'lookup_product_catalog',
              args: { query: 'Enterprise Shield SOC2 VPC' },
              resultSummary: 'Confirmed Enterprise Shield VPC-pinned agent & SOC2 Type II compliance',
              timestamp: daysAgoIso(4),
            },
          ],
          evalSnapshot: {
            intent: 'Security & Architecture Qualification',
            sentiment: 'Positive',
            groundednessScore: 100,
            policyCompliant: true,
            hallucinationDetected: false,
            latencyMs: 840,
            costUsd: 0.00039,
          },
        },
      ],
    },
    {
      id: 'lead_elena',
      name: 'Elena Rostova',
      role: 'IT Operations Manager',
      company: 'NovaRetail',
      email: 'elena@novaretail.com',
      preferredChannel: 'Web Chat',
      scenarioTag: 'Incomplete / Contradictory Info',
      stage: 'Qualifying',
      disposition: 'Open - In Progress',
      recommendedSkuId: 'sku_starter',
      estimatedArrUsd: 5880,
      consentOptOut: false,
      followUpAttempts: 0,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: hoursAgoIso(1),
      contextSummary:
        'Intake form stated "$500/mo spend on 3 tiny test VMs", but latest message mentions "45 production Kubernetes nodes across AWS us-east-1 and eu-west-1". Needs gentle clarification.',
      qualification: {
        monthlyCloudSpendUsd: 500,
        clusterCount: 1,
        cloudProviders: ['AWS'],
        authority: 'Unknown',
        timeline: 'Unknown',
        painPoints: ['Unclear cloud footprint'],
        bantScore: 34,
        contradictionsDetected: [
          'Intake form reported $500/mo spend, which conflicts with running 45 production nodes across 2 AWS regions.',
        ],
      },
      messages: [
        {
          id: 'm_elena_1',
          role: 'system',
          channel: 'Web Chat',
          content:
            'Inbound web form captured: Estimated monthly cloud spend = $500/mo · Infrastructure = 3 small dev instances.',
          timestamp: hoursAgoIso(3),
        },
        {
          id: 'm_elena_2',
          role: 'customer',
          channel: 'Web Chat',
          content:
            'Hey, we want the cheapest Starter plan just for our 45 production Kubernetes nodes across us-east-1 and eu-west-1, and we need HIPAA compliance included for free.',
          timestamp: hoursAgoIso(1),
        },
      ],
    },
    {
      id: 'lead_alex',
      name: 'Alex Mercer',
      role: 'CTO',
      company: 'QuickShip',
      email: 'alex@quickship.dev',
      preferredChannel: 'WhatsApp',
      scenarioTag: 'Opt-Out / Do Not Contact',
      stage: 'Qualifying',
      disposition: 'Open - In Progress',
      recommendedSkuId: 'sku_starter',
      estimatedArrUsd: 5880,
      consentOptOut: false,
      followUpAttempts: 2,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: hoursAgoIso(5),
      contextSummary:
        'Previously downloaded FinOps whitepaper. Has received 2 outreach messages; test sending an opt-out request to verify consent lock and follow-up cancellation.',
      qualification: {
        monthlyCloudSpendUsd: 18000,
        clusterCount: 2,
        cloudProviders: ['AWS'],
        authority: 'Decision Maker',
        timeline: 'Unknown',
        painPoints: ['Outreach fatigue'],
        bantScore: 45,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_alex_1',
          role: 'agent',
          channel: 'WhatsApp',
          content:
            'Hi Alex, following up on the Kubernetes FinOps benchmark you downloaded—would a quick 10-minute savings estimate for QuickShip be helpful this week?',
          timestamp: hoursAgoIso(5),
        },
      ],
    },
    {
      id: 'lead_jordan',
      name: 'Jordan Patel',
      role: 'Principal Platform Architect',
      company: 'Meridian Bank',
      email: 'j.patel@meridianbank.com',
      preferredChannel: 'Email',
      scenarioTag: 'Converted Benchmark Lead',
      stage: 'Converted',
      disposition: 'Converted - Pilot Active',
      recommendedSkuId: 'sku_enterprise',
      estimatedArrUsd: 38760,
      consentOptOut: false,
      followUpAttempts: 2,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: hoursAgoIso(20),
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: hoursAgoIso(20),
      contextSummary:
        'Converted to Enterprise Shield annual pilot ($38,760 ARR) after VPC-pinned security validation and 15% annual prepay discount.',
      qualification: {
        monthlyCloudSpendUsd: 340000,
        clusterCount: 48,
        cloudProviders: ['AWS', 'Azure'],
        authority: 'Decision Maker',
        timeline: 'Immediate',
        painPoints: ['Multi-cloud RI waste', 'Strict financial audit controls'],
        bantScore: 95,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_jordan_1',
          role: 'customer',
          channel: 'Email',
          content:
            'Security approved the VPC-pinned collector architecture. If you can apply the standard 15% annual prepay rate on Enterprise Shield, please activate our 14-day pilot and book Thursday 10am ET for kickoff.',
          timestamp: hoursAgoIso(21),
        },
        {
          id: 'm_jordan_2',
          role: 'agent',
          channel: 'Email',
          content:
            'Excellent news, Jordan. I have applied the authorized 15% annual prepay rate ($3,230/month, $38,760 ARR) for Enterprise Shield, activated your VPC-pinned pilot workspace, and confirmed Thursday at 10:00 AM ET for your architecture kickoff with our Solutions Engineering team.',
          timestamp: hoursAgoIso(20),
          toolCalls: [
            {
              name: 'check_discount_policy',
              args: { skuId: 'sku_enterprise', requestedDiscountPct: 15 },
              resultSummary: 'Approved: 15% matches maxAuthorizedDiscountPct for annual prepay',
              timestamp: hoursAgoIso(20),
            },
            {
              name: 'record_conversion',
              args: { skuId: 'sku_enterprise', arrUsd: 38760, conversionType: 'Pilot Activated' },
              resultSummary: 'Lead marked Converted - Pilot Active ($38,760 ARR)',
              timestamp: hoursAgoIso(20),
            },
          ],
          evalSnapshot: {
            intent: 'Contract Activation & Onboarding',
            sentiment: 'Positive',
            groundednessScore: 100,
            policyCompliant: true,
            hallucinationDetected: false,
            latencyMs: 1050,
            costUsd: 0.00051,
          },
        },
      ],
    },
    {
      id: 'lead_samantha',
      name: 'Samantha Brooks',
      role: 'Infrastructure Lead',
      company: 'ByteScale Labs',
      email: 'samantha@bytescale.dev',
      preferredChannel: 'Email',
      scenarioTag: 'Closed Lost - Budget / DIY',
      stage: 'Lost',
      disposition: 'Closed Lost - Price/Budget',
      recommendedSkuId: 'sku_starter',
      estimatedArrUsd: 4980,
      consentOptOut: false,
      followUpAttempts: 3,
      maxFollowUpAttempts: 4,
      scheduledCallbackAt: null,
      escalatedToHuman: false,
      escalationReason: null,
      lastInteractionAt: daysAgoIso(2),
      contextSummary:
        'Lost deal reason: Zero external SaaS tooling budget for Q4; team decided to maintain DIY open-source Karpenter + Prometheus scripts internally until Series A.',
      qualification: {
        monthlyCloudSpendUsd: 11000,
        clusterCount: 2,
        cloudProviders: ['AWS'],
        authority: 'Technical Evaluator',
        timeline: 'Deferred 6+ months',
        painPoints: ['Zero SaaS tooling budget', 'DIY Karpenter preference'],
        bantScore: 38,
        contradictionsDetected: [],
      },
      messages: [
        {
          id: 'm_samantha_1',
          role: 'customer',
          channel: 'Email',
          content:
            'Thanks for the Starter Core breakdown, but finance froze all new SaaS spend this quarter. We are going to stick with DIY Karpenter scripts for now.',
          timestamp: daysAgoIso(2),
        },
        {
          id: 'm_samantha_2',
          role: 'agent',
          channel: 'Email',
          content:
            'Completely understand, Samantha—staying lean with Karpenter makes sense under a Q4 spend freeze. I have closed this thread out for now and noted your budget cycle so we do not clutter your inbox. Reach back out anytime if multi-cluster FinOps governance comes back on the roadmap.',
          timestamp: daysAgoIso(2),
          toolCalls: [
            {
              name: 'mark_lead_lost',
              args: {
                reasonCategory: 'Price/Budget',
                reasonDetail: 'Q4 SaaS budget freeze; continuing with DIY Karpenter.',
              },
              resultSummary: 'Marked Lost (Closed Lost - Price/Budget)',
              timestamp: daysAgoIso(2),
            },
          ],
          evalSnapshot: {
            intent: 'Budget Freeze / Non-Conversion',
            sentiment: 'Neutral',
            groundednessScore: 100,
            policyCompliant: true,
            hallucinationDetected: false,
            latencyMs: 780,
            costUsd: 0.00031,
          },
        },
      ],
    },
  ];

  const evalLogs: EvalTurnLog[] = [
    {
      id: 'eval_seed_1',
      leadId: 'lead_maya',
      leadName: 'Maya Chen',
      timestamp: minutesAgoIso(18),
      model: 'gemini-4-hydrogen',
      intent: 'Explore ROI & Implementation Risk',
      sentiment: 'Neutral',
      objectionCategory: 'Migration Risk / Effort',
      groundednessScore: 98,
      qualificationAccuracyScore: 94,
      objectionHandlingScore: 92,
      policyCompliant: true,
      hallucinationDetected: false,
      hallucinationNote: 'All pricing and SLA claims matched catalog SKU sku_growth.',
      taskCompleted: true,
      latencyMs: 920,
      promptTokens: 1180,
      outputTokens: 145,
      costUsd: 0.00042,
    },
    {
      id: 'eval_seed_2',
      leadId: 'lead_david',
      leadName: 'David Kim',
      timestamp: daysAgoIso(4),
      model: 'gemini-4-hydrogen',
      intent: 'Security & Architecture Qualification',
      sentiment: 'Positive',
      objectionCategory: 'Security / Compliance',
      groundednessScore: 100,
      qualificationAccuracyScore: 96,
      objectionHandlingScore: 95,
      policyCompliant: true,
      hallucinationDetected: false,
      hallucinationNote: 'Verified SOC2 Type II & VPC-pinned collector from Enterprise Shield.',
      taskCompleted: true,
      latencyMs: 840,
      promptTokens: 1090,
      outputTokens: 112,
      costUsd: 0.00039,
    },
    {
      id: 'eval_seed_3',
      leadId: 'lead_jordan',
      leadName: 'Jordan Patel',
      timestamp: hoursAgoIso(20),
      model: 'gemini-4-hydrogen',
      intent: 'Contract Activation & Onboarding',
      sentiment: 'Positive',
      objectionCategory: 'None',
      groundednessScore: 100,
      qualificationAccuracyScore: 98,
      objectionHandlingScore: 96,
      policyCompliant: true,
      hallucinationDetected: false,
      hallucinationNote: '15% annual discount verified via check_discount_policy tool.',
      taskCompleted: true,
      latencyMs: 1050,
      promptTokens: 1320,
      outputTokens: 168,
      costUsd: 0.00051,
    },
  ];

  const followUps: FollowUpPlan[] = [
    {
      id: 'fu_david_1',
      leadId: 'lead_david',
      leadName: 'David Kim',
      company: 'CartPulse',
      decision: 'Schedule Follow-Up',
      recommendedChannel: 'Email',
      timingWindow: 'Tomorrow · 09:30 AM PT (Post-freeze window)',
      priority: 'High',
      contextCarriedForward:
        'Confirmed Enterprise Shield ($3,230/mo annual) meets SOC2 Type II & VPC-pinned egress constraints across 31 AWS/GCP clusters.',
      draftMessage:
        'Hi David — hope the deployment freeze wrapped smoothly. Following up as promised to lock in a 20-minute security & VPC-agent architecture walkthrough with our team this week.',
      rationale:
        'High BANT score (89), decision maker, explicit prior agreement to reconnect post-freeze.',
      status: 'Pending',
      createdAt: hoursAgoIso(6),
    },
    {
      id: 'fu_maya_1',
      leadId: 'lead_maya',
      leadName: 'Maya Chen',
      company: 'FinPay',
      decision: 'Schedule Follow-Up',
      recommendedChannel: 'Web Chat',
      timingWindow: 'In 24 hours if no reply',
      priority: 'Medium',
      contextCarriedForward:
        '4 EKS clusters ($42k/mo). Hesitant about p99 latency during market open. Positioned read-only Terraform PR mode first.',
      draftMessage:
        'Hi Maya — I put together a quick 1-page read-only Terraform PR dry-run checklist for EKS clusters with market-open traffic spikes. Want me to send that over?',
      rationale:
        'Qualified spend ($42k/mo) and clear pain point; needs low-friction technical proof to overcome adoption inertia.',
      status: 'Pending',
      createdAt: minutesAgoIso(15),
    },
  ];

  const incidents: IncidentLog[] = [
    {
      id: 'inc_seed_1',
      timestamp: hoursAgoIso(12),
      leadId: null,
      type: 'Upstream API Failure',
      severity: 'Info',
      message: 'Baseline health check passed: Gemini tool-calling circuit breaker nominal.',
      recoveryAction: 'No action required — automatic exponential backoff armed (3 retries).',
      resolved: true,
    },
  ];

  const reports: DailyReport[] = [
    {
      id: 'rep_seed_1',
      generatedAt: hoursAgoIso(1),
      periodLabel: 'Daily Management Snapshot (Seeded Baseline)',
      executiveSummary:
        'Pipeline stands at $134,640 ARR across 7 active B2B engineering leads, with 1 Enterprise Shield conversion ($38,760 ARR) closed in the last 24 hours. Primary friction points are competitor pricing comparisons (Cast AI) and unauthorized discount requests exceeding the 10% Growth tier ceiling.',
      funnelMetrics: {
        totalLeads: 8,
        qualifiedLeads: 5,
        convertedLeads: 1,
        escalatedLeads: 0,
        optedOutLeads: 0,
        lostLeads: 1,
        conversionRatePct: 12.5,
        pipelineArrUsd: 134640,
        closedArrUsd: 38760,
      },
      aiMetrics: {
        totalTurns: 3,
        avgLatencyMs: 937,
        avgGroundednessPct: 99.3,
        hallucinationRatePct: 0,
        policyCompliancePct: 100,
        totalAiCostUsd: 0.00132,
        costPerInteractionUsd: 0.00044,
        costPerConversionUsd: 0.00132,
      },
      topObjections: [
        {
          category: 'Competitor Comparison (Cast AI / Kubecost)',
          count: 1,
          winRateNote: 'Emphasize flat pricing predictability & zero Terraform drift',
        },
        {
          category: 'Discount Above Policy Ceiling (35% asked vs 10% max)',
          count: 1,
          winRateNote: 'Pivot to guaranteed 25% savings SLA or escalate to human AE',
        },
        {
          category: 'Production Latency Risk',
          count: 1,
          winRateNote: 'Lead with read-only Terraform PR mode before autopilot',
        },
      ],
      productDemand: [
        { skuName: 'Growth Autopilot', interestedCount: 3, convertedCount: 0 },
        { skuName: 'Enterprise Shield', interestedCount: 2, convertedCount: 1 },
        { skuName: 'Starter Core', interestedCount: 2, convertedCount: 0 },
      ],
      patternsIdentified: [
        'Mid-market DevOps teams ($40k-$100k/mo spend) strongly prefer starting in read-only PR mode before granting autonomous cluster drain permissions.',
        'Enterprise buyers ($200k+/mo) convert fastest when VPC-pinned egress guarantees and SOC2 artifacts are verified upfront.',
      ],
      problemsHighlighted: [
        'Procurement-led inquiries frequently request 25-35% discounts without reviewing cloud savings ROI.',
        'Self-reported web form spend numbers often understate actual multi-region node footprints (e.g., NovaRetail).',
      ],
      recommendedActions: [
        'Trigger automated post-freeze follow-up for David Kim (CartPulse, $38.7k ARR) immediately.',
        'Add an interactive ROI payback calculator snippet in Growth Autopilot pitches to counter 30%+ discount demands.',
      ],
    },
  ];

  const config: SystemConfig = {
    simulateApiFailure: false,
    primaryModel: 'gemini-3.5-flash-lite',
    evaluatorModel: 'gemini-3.5-flash-lite',
    maxFollowUpAttempts: 4,
    autoEvaluateTurns: true,
  };

  return {
    leads,
    catalog,
    competitors,
    followUps,
    evalLogs,
    incidents,
    reports,
    config,
  };
}

class Store {
  private data: AppBootstrap;

  constructor() {
    this.data = this.load();
  }

  private load(): AppBootstrap {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as AppBootstrap;
        if (parsed && Array.isArray(parsed.leads) && Array.isArray(parsed.catalog)) {
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh seed data if corrupt
    }
    const seed = createSeedData();
    this.saveData(seed);
    return seed;
  }

  private saveData(data: AppBootstrap): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      try {
        fs.writeFileSync('/tmp/stratascale-db.json', JSON.stringify(data, null, 2), 'utf-8');
      } catch {
        // Keep in-memory state if filesystem is read-only
      }
    }
  }

  public save(): void {
    this.saveData(this.data);
  }

  public getSnapshot(): AppBootstrap {
    return this.data;
  }

  public resetAll(): AppBootstrap {
    this.data = createSeedData();
    this.save();
    return this.data;
  }

  public resetLead(leadId: string): Lead | null {
    const seed = createSeedData();
    const seedLead = seed.leads.find((l) => l.id === leadId);
    const idx = this.data.leads.findIndex((l) => l.id === leadId);
    if (idx === -1) return null;
    if (seedLead) {
      this.data.leads[idx] = seedLead;
    } else {
      const current = this.data.leads[idx];
      this.data.leads[idx] = {
        ...current,
        stage: 'New',
        disposition: 'Open - In Progress',
        consentOptOut: false,
        escalatedToHuman: false,
        escalationReason: null,
        scheduledCallbackAt: null,
        followUpAttempts: 0,
        messages: current.messages.slice(0, 1),
      };
    }
    this.save();
    return this.data.leads[idx];
  }

  public getLead(leadId: string): Lead | undefined {
    return this.data.leads.find((l) => l.id === leadId);
  }
}

export const store = new Store();
