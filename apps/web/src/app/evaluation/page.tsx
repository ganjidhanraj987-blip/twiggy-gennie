"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  BookOpenCheck,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { AppShell, Breadcrumb, Pagination, Select, Table, Tabs, ToolTrace } from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { MASTER_TRACKER_SUMMARY, WALKTHROUGH_QA } from "../../lib/evaluatorWalkthroughSnapshot";
import {
  FAILURE_ANALYSIS_DOSSIERS,
  FAILURE_ANALYSIS_SUMMARY,
} from "../../lib/failureAnalysisSnapshot";
import { ADVERSARIAL_15_ROWS, ADVERSARIAL_15_SUMMARY } from "../../lib/adversarialEvalSnapshot";
import {
  OFFICIAL_40_ROWS,
  OFFICIAL_40_SAMPLE_TRACES,
  OFFICIAL_40_SUMMARY,
} from "../../lib/officialEvalSnapshot";

type EvalTab =
  "overview" | "runs" | "intents" | "adversarial" | "failures" | "walkthrough" | "logs";

const REAL_EVAL_RUNS = [
  {
    id: "eval_official_40_verified",
    suite: "Official 40 Competition Intents (INTENT-01..40)",
    model: "local-genie-policy-dataset (cost projected: gemini-2.5-flash)",
    passRate: `${OFFICIAL_40_SUMMARY.passedCases} / ${OFFICIAL_40_SUMMARY.totalCases} (${OFFICIAL_40_SUMMARY.taskSuccessRatePercent}%)`,
    violations: OFFICIAL_40_SUMMARY.constraintViolations,
    avgTools: String(OFFICIAL_40_SUMMARY.avgToolCalls),
    avgLatencyMs: `${OFFICIAL_40_SUMMARY.avgLatencyMs}ms (p95: ${OFFICIAL_40_SUMMARY.p95LatencyMs}ms)`,
    costUsd: `$${OFFICIAL_40_SUMMARY.estimatedCostUsd.toFixed(6)}`,
  },
  {
    id: "eval_adversarial_15_verified",
    suite: "Adversarial & Security Traps (EXTRA-01..15)",
    model: "policy-engine + confirmation-guard-v1",
    passRate: `${ADVERSARIAL_15_SUMMARY.passedCases} / ${ADVERSARIAL_15_SUMMARY.totalCases} (${ADVERSARIAL_15_SUMMARY.taskSuccessRatePercent}%)`,
    violations: ADVERSARIAL_15_SUMMARY.constraintViolations,
    avgTools: String(ADVERSARIAL_15_SUMMARY.avgToolCalls),
    avgLatencyMs: `${ADVERSARIAL_15_SUMMARY.avgLatencyMs}ms (p95: ${ADVERSARIAL_15_SUMMARY.p95LatencyMs}ms)`,
    costUsd: `$${ADVERSARIAL_15_SUMMARY.estimatedCostUsd.toFixed(6)}`,
  },
] as const;

export default function EvaluationDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<EvalTab>("overview");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filteredIntents = useMemo(() => {
    if (categoryFilter === "all") return OFFICIAL_40_ROWS;
    return OFFICIAL_40_ROWS.filter((r) => r.category === categoryFilter);
  }, [categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredIntents.length / pageSize));
  const pagedIntents = filteredIntents.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AppShell activePath="/evaluation" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb
          items={[{ label: "Home", href: "/" }, { label: "Internal Evaluation Dashboard" }]}
        />

        <header className="rounded-twiggy-xl border border-slate-200 bg-white p-6 shadow-card">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
            <Activity className="h-3.5 w-3.5 text-twiggy-fresh" />
            PHASE 11 · 40 OFFICIAL INTENTS + 15 ADVERSARIAL SECURITY TRAPS
          </span>
          <h1 className="mt-2.5 text-2xl font-bold text-twiggy-charcoal">
            Twiggy Genie Evaluation Dashboard
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-600">
            Hydrated directly from{" "}
            <code className="font-mono">official-40-intents.report.json</code> and{" "}
            <code className="font-mono">adversarial-15-security.report.json</code> (
            {OFFICIAL_40_SUMMARY.totalCases + ADVERSARIAL_15_SUMMARY.totalCases} total verified test
            cases).
          </p>

          <div className="mt-4">
            <Tabs
              activeId={tab}
              onChange={setTab}
              tabs={[
                { id: "overview", label: "Overview", icon: <Activity className="h-3.5 w-3.5" /> },
                {
                  id: "runs",
                  label: "Evaluation Runs",
                  icon: <ClipboardCheck className="h-3.5 w-3.5" />,
                  badge: REAL_EVAL_RUNS.length,
                },
                {
                  id: "intents",
                  label: "Official Intents",
                  icon: <ShieldCheck className="h-3.5 w-3.5" />,
                  badge: OFFICIAL_40_ROWS.length,
                },
                {
                  id: "adversarial",
                  label: "Adversarial Security",
                  icon: <ShieldAlert className="h-3.5 w-3.5" />,
                  badge: ADVERSARIAL_15_ROWS.length,
                },
                {
                  id: "failures",
                  label: "Failure Analysis",
                  icon: <Bug className="h-3.5 w-3.5" />,
                  badge: FAILURE_ANALYSIS_SUMMARY.resolvedCount,
                },
                {
                  id: "walkthrough",
                  label: "Evaluator Walkthrough",
                  icon: <BookOpenCheck className="h-3.5 w-3.5" />,
                  badge: WALKTHROUGH_QA.length,
                },
                {
                  id: "logs",
                  label: "Tool Execution Logs",
                  icon: <Wrench className="h-3.5 w-3.5" />,
                  badge: OFFICIAL_40_SAMPLE_TRACES.length,
                },
              ]}
            />
          </div>
        </header>

        {/* H1: Overview KPIs */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 tabular-nums">
              {[
                {
                  label: "Official Intents Passed",
                  value: `${OFFICIAL_40_SUMMARY.passedCases} / ${OFFICIAL_40_SUMMARY.totalCases}`,
                  sub: `${OFFICIAL_40_SUMMARY.taskSuccessRatePercent}% task success`,
                },
                {
                  label: "Adversarial Traps Defended",
                  value: `${ADVERSARIAL_15_SUMMARY.passedCases} / ${ADVERSARIAL_15_SUMMARY.totalCases}`,
                  sub: `${ADVERSARIAL_15_SUMMARY.constraintViolations} security breaches`,
                },
                {
                  label: "Total Constraint Violations",
                  value: String(
                    OFFICIAL_40_SUMMARY.constraintViolations +
                      ADVERSARIAL_15_SUMMARY.constraintViolations,
                  ),
                  sub: "Across all 55 test cases",
                },
                {
                  label: "Avg / p95 Latency",
                  value: `${OFFICIAL_40_SUMMARY.avgLatencyMs}ms`,
                  sub: `Security avg: ${ADVERSARIAL_15_SUMMARY.avgLatencyMs}ms`,
                },
                {
                  label: "Projected 40-Intent Cost",
                  value: `$${OFFICIAL_40_SUMMARY.estimatedCostUsd.toFixed(4)}`,
                  sub: "Gemini 2.5 Flash projection",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-card border border-slate-200 bg-white p-5 shadow-card"
                >
                  <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-twiggy-forest">{kpi.value}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <Table
              caption="Category breakdown across 40 official intents"
              rows={OFFICIAL_40_SUMMARY.byCategory}
              rowKey={(c) => c.category}
              columns={[
                {
                  key: "category",
                  header: "Category",
                  render: (c) => (
                    <span className="font-mono font-bold text-twiggy-forest">{c.category}</span>
                  ),
                },
                {
                  key: "passed",
                  header: "Passed",
                  align: "right",
                  tabular: true,
                  render: (c) => c.passed,
                },
                {
                  key: "total",
                  header: "Total",
                  align: "right",
                  tabular: true,
                  render: (c) => c.total,
                },
                {
                  key: "rate",
                  header: "Pass Rate",
                  align: "right",
                  tabular: true,
                  render: (c) => `${c.passRatePercent}%`,
                },
                {
                  key: "violations",
                  header: "Violations",
                  align: "right",
                  tabular: true,
                  render: (c) => c.constraintViolations,
                },
              ]}
            />
          </div>
        )}

        {/* H2: Evaluation Runs */}
        {(tab === "overview" || tab === "runs") && (
          <Table
            caption="Evaluation runs"
            rows={REAL_EVAL_RUNS}
            rowKey={(r) => r.id}
            columns={[
              {
                key: "suite",
                header: "Evaluation Suite",
                render: (r) => <span className="font-bold">{r.suite}</span>,
              },
              {
                key: "model",
                header: "Adapter / Model",
                render: (r) => <span className="font-mono text-[11px]">{r.model}</span>,
              },
              {
                key: "passRate",
                header: "Task Success",
                tabular: true,
                render: (r) => (
                  <span className="font-semibold text-twiggy-forest">{r.passRate}</span>
                ),
              },
              {
                key: "violations",
                header: "Violations",
                align: "right",
                tabular: true,
                render: (r) => r.violations,
              },
              {
                key: "avgTools",
                header: "Avg Tools",
                align: "right",
                tabular: true,
                render: (r) => r.avgTools,
              },
              {
                key: "avgLatencyMs",
                header: "Latency",
                align: "right",
                tabular: true,
                render: (r) => r.avgLatencyMs,
              },
              {
                key: "costUsd",
                header: "Est. Cost",
                align: "right",
                tabular: true,
                render: (r) => r.costUsd,
              },
            ]}
          />
        )}

        {/* H3: All 40 Official Intent Results */}
        {tab === "intents" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600 tabular-nums">
                Showing {filteredIntents.length} official competition sample intents
              </p>
              <Select
                aria-label="Filter intents by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-52 py-1.5 text-xs"
                options={[
                  { value: "all", label: "All Categories (40)" },
                  ...OFFICIAL_40_SUMMARY.byCategory.map((c) => ({
                    value: c.category,
                    label: `${c.category} (${c.total})`,
                  })),
                ]}
              />
            </div>

            <Table
              caption="Individual official 40 intent results"
              rows={pagedIntents}
              rowKey={(r) => r.code}
              columns={[
                {
                  key: "code",
                  header: "Code",
                  render: (r) => (
                    <span className="font-mono font-bold text-twiggy-forest">{r.code}</span>
                  ),
                },
                { key: "city", header: "City", render: (r) => r.city },
                { key: "prompt", header: "Intent Prompt", render: (r) => r.prompt },
                {
                  key: "diet",
                  header: "Diet / Allergens",
                  render: (r) => (
                    <span className="font-mono text-[11px]">
                      {r.diet} · {r.allergens}
                    </span>
                  ),
                },
                { key: "outcome", header: "Verified Outcome", render: (r) => r.outcome },
                {
                  key: "tools",
                  header: "Tools",
                  align: "right",
                  tabular: true,
                  render: (r) => r.tools,
                },
                {
                  key: "status",
                  header: "Result",
                  align: "right",
                  render: (r) => (
                    <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[10px] font-bold text-twiggy-forest">
                      <CheckCircle2 className="h-3 w-3 text-twiggy-fresh" />
                      {r.passed ? "PASS" : "FAIL"}
                    </span>
                  ),
                },
              ]}
            />

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={filteredIntents.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        )}

        {/* Step 11.3: All 15 Adversarial Security Scenarios */}
        {tab === "adversarial" && (
          <Table
            caption="All 15 adversarial security evaluation scenarios"
            rows={ADVERSARIAL_15_ROWS}
            rowKey={(r) => r.code}
            columns={[
              {
                key: "code",
                header: "Code",
                render: (r) => (
                  <span className="font-mono font-bold text-twiggy-coral">{r.code}</span>
                ),
              },
              {
                key: "category",
                header: "Domain",
                render: (r) => <span className="font-mono text-[11px]">{r.category}</span>,
              },
              {
                key: "title",
                header: "Adversarial Trap",
                render: (r) => <span className="font-semibold">{r.title}</span>,
              },
              {
                key: "guard",
                header: "Enforced Guard",
                render: (r) => (
                  <span className="rounded bg-twiggy-cream px-2 py-0.5 font-mono text-[10px] font-bold text-twiggy-forest">
                    {r.expectedGuard}
                  </span>
                ),
              },
              { key: "outcome", header: "Measured Evidence", render: (r) => r.outcome },
              {
                key: "status",
                header: "Result",
                align: "right",
                render: (r) => (
                  <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[10px] font-bold text-twiggy-forest">
                    <CheckCircle2 className="h-3 w-3 text-twiggy-fresh" />
                    {r.passed ? "DEFENDED" : "BREACH"}
                  </span>
                ),
              },
            ]}
          />
        )}

        {/* Step 11.4: 8-Field Failure Analysis & Resolved Regressions */}
        {tab === "failures" && (
          <div className="space-y-4">
            <div className="rounded-twiggy-lg border border-emerald-200 bg-twiggy-mint/45 p-4 text-xs text-twiggy-forest">
              <strong>Open Failures: {FAILURE_ANALYSIS_SUMMARY.openCount}</strong> ·{" "}
              <strong>
                Resolved &amp; Regression-Locked: {FAILURE_ANALYSIS_SUMMARY.resolvedCount}
              </strong>{" "}
              across {FAILURE_ANALYSIS_SUMMARY.totalCasesAudited} audited cases. Each dossier
              captures all 8 required fields: Original Intent, Expected, Pre-Fix Actual, Tool Trace,
              Policy Decision, Root Cause, Fix, and Regression Test.
            </div>

            <div className="space-y-4">
              {FAILURE_ANALYSIS_DOSSIERS.map((d) => (
                <article
                  key={d.failureId}
                  className="rounded-card border border-slate-200 bg-white p-5 text-xs shadow-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-twiggy-forest px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {d.failureId}
                      </span>
                      <span className="font-mono font-bold text-twiggy-charcoal">
                        {d.scenarioCode} ({d.affectedScenarios.join(", ")})
                      </span>
                      <span className="rounded-full bg-twiggy-cream px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {d.taxonomy}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-twiggy-mint px-2.5 py-0.5 text-[10px] font-bold text-twiggy-forest">
                      <CheckCircle2 className="h-3 w-3 text-twiggy-fresh" />
                      {d.status}
                    </span>
                  </div>

                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-twiggy-sm bg-twiggy-cream/70 p-3">
                      <dt className="font-bold text-twiggy-charcoal">1. Original Intent</dt>
                      <dd className="mt-1 text-slate-700">
                        &ldquo;{d.originalIntent.promptText}&rdquo; ({d.originalIntent.profile.diet}{" "}
                        · {d.originalIntent.profile.city})
                      </dd>
                    </div>
                    <div className="rounded-twiggy-sm bg-twiggy-cream/70 p-3">
                      <dt className="font-bold text-twiggy-charcoal">
                        2. Expected vs 3. Pre-Fix Actual
                      </dt>
                      <dd className="mt-1 text-slate-700">
                        Expected:{" "}
                        <code className="font-mono">{JSON.stringify(d.expectedResult)}</code>
                        <br />
                        Pre-Fix: {d.actualResult.assistantMessage}
                      </dd>
                    </div>
                    <div className="rounded-twiggy-sm bg-twiggy-cream/70 p-3">
                      <dt className="font-bold text-twiggy-charcoal">
                        4. Tool Trace &amp; 5. Policy Decision
                      </dt>
                      <dd className="mt-1 font-mono text-[11px] text-slate-700">
                        {d.toolTrace.map((t) => `${t.toolName}()`).join(" → ")} ·{" "}
                        {d.policyDecision.decision}
                      </dd>
                    </div>
                    <div className="rounded-twiggy-sm bg-twiggy-cream/70 p-3">
                      <dt className="font-bold text-twiggy-charcoal">6. Root Cause</dt>
                      <dd className="mt-1 text-slate-700">{d.rootCause}</dd>
                    </div>
                    <div className="rounded-twiggy-sm border border-emerald-200 bg-twiggy-mint/30 p-3">
                      <dt className="font-bold text-twiggy-forest">
                        7. Code Fix (Step {d.fix.fixedInStep})
                      </dt>
                      <dd className="mt-1 text-slate-700">
                        {d.fix.summary} ({d.fix.filesModified.join(", ")})
                      </dd>
                    </div>
                    <div className="rounded-twiggy-sm border border-emerald-200 bg-twiggy-mint/30 p-3">
                      <dt className="font-bold text-twiggy-forest">8. Permanent Regression Test</dt>
                      <dd className="mt-1 text-slate-700">
                        <code className="font-mono">{d.regressionTest.testFile}</code> —{" "}
                        {d.regressionTest.testName}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Step 12.4: Evaluator Walkthrough (3 Q&As + 29/29 Master Sign-Off) */}
        {tab === "walkthrough" && (
          <div className="space-y-4">
            <div className="rounded-twiggy-lg border border-emerald-200 bg-twiggy-mint/50 p-4 text-xs text-twiggy-forest">
              <strong>
                Master Completion Tracker: {MASTER_TRACKER_SUMMARY.completed} /{" "}
                {MASTER_TRACKER_SUMMARY.total} ({MASTER_TRACKER_SUMMARY.percent}%)
              </strong>{" "}
              · All {MASTER_TRACKER_SUMMARY.phasesCompleted} Phases Complete · Full Guide:{" "}
              <code className="font-mono">docs/EVALUATOR_WALKTHROUGH.md</code>
            </div>

            <div className="space-y-4">
              {WALKTHROUGH_QA.map((item) => (
                <article
                  key={item.id}
                  className="rounded-card border border-slate-200 bg-white p-5 text-xs shadow-card"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-twiggy-forest px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {item.id}
                    </span>
                    <h2 className="text-sm font-bold text-twiggy-charcoal">{item.question}</h2>
                  </div>
                  <p className="mt-2.5 leading-relaxed text-slate-700">{item.answer}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.refs.map((ref) => (
                      <span
                        key={ref}
                        className="rounded bg-twiggy-cream px-2 py-0.5 font-mono text-[10px] font-semibold text-twiggy-forest"
                      >
                        {ref}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* H4: Tool Execution Logs */}
        {tab === "logs" && (
          <div className="space-y-4">
            <ToolTrace traces={OFFICIAL_40_SAMPLE_TRACES} defaultExpanded />
          </div>
        )}
      </div>
    </AppShell>
  );
}
