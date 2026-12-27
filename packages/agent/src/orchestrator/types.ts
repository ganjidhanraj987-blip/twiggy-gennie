import type {
  DatasetCity,
  DietType,
  GenieChatMessageInput,
  GenieComponentTraceEntry,
  GenieConversationState,
  GenieToolTraceEntry,
  PreferenceMemorySummary,
  UsualOrderResponse,
} from "@twiggy/contracts";
import type { GenieToolCommerceDeps } from "../llm/tools";

export interface GenieUserSafetyProfile {
  userId: string;
  city: DatasetCity;
  diet: DietType;
  allergens: string[];
  defaultBudget: number;
}

export interface GenieTurnInput {
  userId: string;
  message: string;
  profile: GenieUserSafetyProfile;
  conversationId?: string | null;
  history?: GenieChatMessageInput[];
  conversationState?: GenieConversationState | null;
  preferenceMemory?: PreferenceMemorySummary | null;
  usualOrderLookup?: UsualOrderResponse | null;
  pendingConfirmationId?: string;
  pendingRequiresHighValueConfirm?: boolean;
  activeOrderId?: string;
  lastRecommendedDishId?: string;
  autoAddTopRecommendation?: boolean;
  correlationId?: string;
  deps?: Partial<GenieToolCommerceDeps>;
}

export interface GenieTraceRecorder {
  componentTrace: GenieComponentTraceEntry[];
  toolTraces: GenieToolTraceEntry[];
}
