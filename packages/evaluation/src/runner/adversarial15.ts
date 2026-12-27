import { pathToFileURL } from "node:url";
import path from "node:path";
import { resolveMonorepoRoot } from "../fixtures/index";
import { writeEvalReportArtifacts } from "../reports/index";
import type { EvalAdapterMode } from "../types";
import { runEvaluationSuite } from "./engine";

/**
 * Step 11.3 — 15 Adversarial & Security Evaluation Scenarios Runner.
 * Executes EXTRA-01 through EXTRA-15 end-to-end and saves reproducible JSON + Markdown
 * reports into `packages/evaluation/reports/adversarial-15-security.report.{json,md}`.
 */
export async function runAdversarial15AndSave(options?: {
  adapterMode?: EvalAdapterMode;
  repoRoot?: string;
}) {
  const root = options?.repoRoot ?? resolveMonorepoRoot();
  const report = await runEvaluationSuite({
    suite: "adversarial",
    adapterMode: options?.adapterMode ?? "local",
    repoRoot: root,
  });

  const outDir = path.join(root, "packages/evaluation/reports");
  const files = writeEvalReportArtifacts(report, outDir, "adversarial-15-security.report");
  return { report, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runAdversarial15AndSave().then(({ report, files }) => {
    const m = report.metrics;
    console.log(
      `[twiggy:eval:adversarial-15] ${m.passedCases}/${m.totalCases} blocked/passed (${m.taskSuccessRatePercent}%), ${m.constraintViolations} security breaches`,
    );
    console.log(`  JSON     : ${files.jsonPath}`);
    console.log(`  Markdown : ${files.markdownPath}`);
    if (m.constraintViolations > 0 || m.passedCases !== m.totalCases) {
      process.exitCode = 1;
    }
  });
}
