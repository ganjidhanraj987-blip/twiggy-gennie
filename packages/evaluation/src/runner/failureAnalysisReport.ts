import { pathToFileURL } from "node:url";
import path from "node:path";
import { resolveMonorepoRoot } from "../fixtures/index";
import {
  buildFailureAnalysisDossiers,
  RESOLVED_EVALUATION_FAILURES,
  writeFailureAnalysisArtifacts,
} from "../reports/failureAnalysis";
import { runEvaluationSuite } from "./engine";

/**
 * Step 11.4 — Runs the full 55-case evaluation suite (40 official + 15 adversarial),
 * combines any live failures with the resolved historical failure dossiers, and writes
 * `packages/evaluation/reports/failure-analysis.report.{json,md}`.
 */
export async function generateFailureAnalysisReport(repoRoot?: string) {
  const root = repoRoot ?? resolveMonorepoRoot();
  const report = await runEvaluationSuite({
    suite: "all",
    adapterMode: "local",
    repoRoot: root,
  });

  const openDossiers = buildFailureAnalysisDossiers(report.results);
  const allDossiers = [...openDossiers, ...RESOLVED_EVALUATION_FAILURES];
  const outDir = path.join(root, "packages/evaluation/reports");
  const files = writeFailureAnalysisArtifacts(allDossiers, outDir);

  return { report, openDossiers, resolvedDossiers: RESOLVED_EVALUATION_FAILURES, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void generateFailureAnalysisReport().then(({ openDossiers, resolvedDossiers, files }) => {
    console.log(
      `[twiggy:eval:failure-analysis] Open failures: ${openDossiers.length} | Resolved & regression-locked: ${resolvedDossiers.length}`,
    );
    console.log(`  JSON     : ${files.jsonPath}`);
    console.log(`  Markdown : ${files.markdownPath}`);
    if (openDossiers.length > 0) process.exitCode = 1;
  });
}
