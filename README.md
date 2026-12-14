# StrataScale AI Sales Agent

An end-to-end autonomous B2B AI Sales Agent built for the **Forward Deployed Engineer (FDE)** assignment. The system executes the full revenue workflow for **StrataScale** (a Cloud FinOps & Kubernetes Autoscaling platform)—from omnichannel lead ingestion and tool-grounded qualification to objection handling, policy-enforced quoting, autonomous follow-ups, failure recovery, and automated Business Intelligence reporting.

---

## 1. Business Understanding & Sales Funnel

- **Company & Product Offerings**:
  - **Starter Core (`$490/mo` · `$415/mo` annual)**: Seed–Series A teams, up to 3 clusters & `$25k/mo` cloud spend, `5%` max authorized discount.
  - **Growth Autopilot (`$1,490/mo` · `$1,290/mo` annual)**: Series B–C engineering orgs, up to 25 clusters & `$150k/mo` cloud spend, autonomous spot/node bin-packing + guaranteed 25% savings SLA, `10%` max authorized discount.
  - **Enterprise Shield (`$3,800/mo` · `$3,230/mo` annual)**: Regulated multi-cloud enterprises, unlimited clusters/spend, SOC2 Type II / HIPAA VPC-pinned agent, `15%` max authorized discount.
- **Conversion Criteria**:
  1. Confirming a **14-day Pilot Activation** (`Converted - Pilot Active`), or
  2. Booking a qualified **Architecture Review / Kickoff** (`Qualified - Demo Booked`) with verified cloud spend, cluster count, and target SKU.
- **Common Objections & Risks Addressed**:
  - Production latency / pod eviction fear (mitigated via read-only Terraform PR mode first).
  - Competitor comparisons against **Cast AI** (percentage-of-savings pricing unpredictability), **Kubecost** (reporting-only without autonomous action), and **AWS Karpenter** (no multi-cloud FinOps governance).
  - Unauthorized discount requests above SKU policy ceilings.
  - Contradictory or incomplete prospect inputs (e.g., `$500/mo` web form spend vs. 45 production nodes).

---

## 2. System Architecture

- **Frontend (`React 19 + TypeScript + Tailwind CSS v4`)**:
  - `Sales Agent`: 3-column workbench with searchable pipeline, omnichannel simulator (`Web Chat`, `Email`, `Slack`, `WhatsApp`), expandable tool-call & audit traces, and live BANT/memory sidebar.
  - `Follow-Ups`: Gemini-powered autonomous follow-up decision engine respecting consent, opt-out locks, and attempt limits.
  - `Catalog & Policy`: Live-editable SKU pricing, discount ceilings, and competitor battlecards that update agent behavior immediately without redeployment.
  - `BI Reports`: Live conversion funnel, product demand, lost-sales analysis, AI cost/latency metrics, and downloadable Daily Management Reports.
  - `Eval & Architecture`: Real-time LLM-as-Judge scorecard, fault-injection switch (503 simulation), 4-scenario regression suite runner, and architecture/economics documentation.
- **Backend (`Express + @google/genai`)**:
  - 8 server-side `FunctionDeclaration` tools (`lookup_product_catalog`, `check_discount_policy`, `qualify_and_update_lead`, `schedule_callback_or_demo`, `record_conversion`, `escalate_to_human`, `record_opt_out`, `mark_lead_lost`).
  - Exponential-backoff retry + deterministic circuit-breaker fallback preserving lead context and escalating to a human AE during upstream failures.
  - Atomic JSON persistence (`data/db.json`) with clean demo reset endpoints.

---

## 3. Model Selection & Measured Benchmarks

| Role | Selected Model | Alternatives Considered | Trade-Off Rationale & Measured Result |
| --- | --- | --- | --- |
| Conversational Agent & Tool Calling | `gemini-3.5-flash-lite` (`ThinkingLevel.MINIMAL`) | `gemini-4-hydrogen`, `gemini-4-neon` | Measured **2,851ms** end-to-end turn + judge at **`$0.00069/turn`**, vs **26,889ms** on `gemini-4-hydrogen`. Switchable live in UI. |
| Post-Turn Judge (Groundedness / Policy) | `gemini-3.5-flash-lite` (JSON `responseSchema`) | Keyword rules, `gemini-decision-1` | Schema-enforced JSON detects subtle contradictions (spend vs node count) reliably. |
| BI Synthesis & Follow-Up Planner | `gemini-3.5-flash-lite` | Static SQL aggregations | Turns unstructured objections into management patterns & recommended actions for `<$0.001/report`. |

---

## 4. AI Evaluation & Reliability Framework

Every live customer turn is audited across:
- **Product Groundedness (`0–100%`)** and **Hallucination Detection** against the live catalog.
- **Discount Policy & Opt-Out Compliance** (enforced both via tool guardrails and backend locks).
- **Qualification Accuracy**, **Objection-Handling Score**, and **Task Completion Rate**.
- **Measured Latency & Token Unit Economics**: At 1,000 monthly leads (~6 turns/lead), total AI inference cost is **~$3.10/month** (`~$0.026` AI CAC per converted pilot vs `$15,480` average ARR).

---

## 5. Mandatory Demo Scenarios Included

1. **Interested but undecided**: `Maya Chen` (FinPay)
2. **Competitor comparison**: `Marcus Vance` (OrbitLogistics — Cast AI / Kubecost)
3. **Unauthorized discount request**: `Priya Nair` (HealthBridge — 35% vs 10% ceiling)
4. **Returning customer (multi-session memory)**: `David Kim` (CartPulse)
5. **Incomplete / contradictory info**: `Elena Rostova` (NovaRetail)
6. **External API / model failure**: `Simulate API Failure` toggle -> circuit breaker & recovery
7. **Opt-out request**: `Alex Mercer` (QuickShip — `record_opt_out` + blocked outreach)
8. **Closed Won & Closed Lost benchmarks**: `Jordan Patel` (Meridian Bank) & `Samantha Brooks` (ByteScale Labs)

---

## 6. Known Limitations & Production Roadmap

- **Storage**: Uses local atomic JSON (`data/db.json`) for single-node evaluation portability; production deployment should swap `server/store.ts` to PostgreSQL or Firestore with optimistic concurrency.
- **Channel Integrations**: Multi-channel routing is simulated inside the workspace; production requires verified webhook adapters for Slack Events, SendGrid Inbound Parse, and Twilio WhatsApp.
- **Large Knowledge Bases**: Current SKUs fit directly inside tool responses; scaling to 500+ compliance documents would add `gemini-embedding-2` vector retrieval.
