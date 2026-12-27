import { pathToFileURL } from "node:url";
import path from "node:path";
import { resolveMonorepoRoot } from "../fixtures/index";
import { writeEvalReportArtifacts } from "../reports/index";
import type { EvalAdapterMode } from "../types";
import { runEvaluationSuite } from "./engine";

/**
 * Step 11.2 — Official 40 Sample Intents Runner & Reproducible Artifact Generator.
 * Runs all 40 competition sample intents end-to-end and writes JSON + Markdown
 * reports into `packages/evaluation/reports/official-40-intents.report.{json,md}`.
 */
export async function runOfficial40IntentsAndSave(options?: {
  adapterMode?: EvalAdapterMode;
  repoRoot?: string;
}) {
  const root = options?.repoRoot ?? resolveMonorepoRoot();
  const report = await runEvaluationSuite({
    suite: "official",
    adapterMode: options?.adapterMode ?? "local",
    repoRoot: root,
  });

  const outDir = path.join(root, "packages/evaluation/reports");
  const files = writeEvalReportArtifacts(report, outDir, "official-40-intents.report");
  return { report, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runOfficial40IntentsAndSave().then(({ report, files }) => {
    const m = report.metrics;
    console.log(
      `[twiggy:eval:official-40] ${m.passedCases}/${m.totalCases} passed (${m.taskSuccessRatePercent}%), ${m.constraintViolations} constraint violations`,
    );
    console.log(`  JSON     : ${files.jsonPath}`);
    console.log(`  Markdown : ${files.markdownPath}`);
    if (m.constraintViolations > 0) process.exitCode = 1;
  });
}
