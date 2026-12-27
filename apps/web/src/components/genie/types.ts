import type {
  CanonicalExtractedIntent,
  ClarificationDecision,
  GenieRecommendationCard,
  GenieToolTraceEntry,
  IntentSafetyConflict,
  OrderApprovalPacket,
  OrderView,
} from "@twiggy/contracts";

export type GenieWorkspaceMode = "orchestrated" | "stream";

export interface WorkspaceChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  streaming?: boolean;
  traces?: GenieToolTraceEntry[];
  recommendations?: GenieRecommendationCard[];
  clarificationDecision?: ClarificationDecision | null;
  approvalPacket?: OrderApprovalPacket | null;
  extracted?: CanonicalExtractedIntent | null;
  safetyConflicts?: IntentSafetyConflict[];
  placedOrder?: OrderView | null;
}

export const GENIE_STARTER_PROMPTS: readonly string[] = [
  "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
  "Get me a light Jain lunch",
  "Kuch teekha paneer dhai sau ke andar aadhe ghante mein, bina moongfali",
  "Make it two",
  "Preview my order",
] as const;
