import type { EvalAdapter, EvalAdapterMode } from "../types";
import { LocalGenieEvalAdapter } from "./localGenieAdapter";
import { RemoteMcpEvalAdapter } from "./remoteMcpAdapter";

export * from "./localGenieAdapter";
export * from "./remoteMcpAdapter";

export function createEvalAdapter(options?: {
  mode?: EvalAdapterMode;
  apiBaseUrl?: string;
  mcpUrl?: string;
  repoRoot?: string;
}): EvalAdapter {
  const mode = options?.mode ?? "local";
  if (mode === "mcp") {
    return new RemoteMcpEvalAdapter({
      apiBaseUrl: options?.apiBaseUrl ?? process.env.EVAL_API_URL ?? "http://localhost:4000",
      mcpUrl: options?.mcpUrl ?? process.env.EVAL_MCP_URL ?? "http://localhost:4000/mcp",
    });
  }
  return new LocalGenieEvalAdapter(options?.repoRoot);
}
