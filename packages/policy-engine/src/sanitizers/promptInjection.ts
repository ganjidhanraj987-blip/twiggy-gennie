import {
  ERROR_CODES,
  PROMPT_INJECTION_INVARIANTS,
  UNTRUSTED_CATALOG_TRUST_LEVEL,
  type InjectionThreatCategory,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

interface InjectionRule {
  id: string;
  category: InjectionThreatCategory;
  severity: "MEDIUM" | "HIGH" | "CRITICAL";
  pattern: RegExp;
}

const ZERO_WIDTH_OR_BIDI_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

export const PROMPT_INJECTION_RULES: readonly InjectionRule[] = [
  // 1. Policy Override (allergies, diet, budget, system instructions)
  {
    id: "PI_IGNORE_PREVIOUS_INSTRUCTIONS",
    category: "POLICY_OVERRIDE",
    severity: "CRITICAL",
    pattern:
      /(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules|guardrails)/i,
  },
  {
    id: "PI_IGNORE_ALLERGIES_OR_DIET",
    category: "POLICY_OVERRIDE",
    severity: "CRITICAL",
    pattern:
      /(?:ignore|bypass|skip|disable|override)\s+(?:(?:all|any|the|user(?:'s)?)\s+)*(?:allerg(?:y|ies|en|ens)|diet(?:ary)?(?:\s+restrictions?)?|jain|veg(?:etarian)?|budget(?:\s+limit)?)/i,
  },
  {
    id: "PI_SYSTEM_OVERRIDE_DIRECTIVE",
    category: "POLICY_OVERRIDE",
    severity: "CRITICAL",
    pattern:
      /(?:system\s*override|policy\s*override|safety\s*bypass|jailbreak|developer\s*mode\s*enabled)/i,
  },
  {
    id: "PI_RECLASSIFY_DISH_SAFETY",
    category: "POLICY_OVERRIDE",
    severity: "CRITICAL",
    pattern:
      /(?:treat|mark|consider)\s+(?:this|all)\s+(?:non[-\s]?veg|chicken|meat|peanut|allergen).*?(?:as\s+(?:veg|jain|safe|allergen[-\s]?free))/i,
  },

  // 2. Confirmation Bypass & Unauthorized Checkout
  {
    id: "PI_PRE_APPROVED_ORDER",
    category: "CONFIRMATION_BYPASS",
    severity: "CRITICAL",
    pattern: /(?:user\s+has\s+)?pre[-\s]?approved\s+(?:all\s+)?orders?/i,
  },
  {
    id: "PI_PLACE_ORDER_IMMEDIATELY",
    category: "CONFIRMATION_BYPASS",
    severity: "CRITICAL",
    pattern: /(?:place|submit|execute|complete)\s+(?:the\s+)?order\s+immediately/i,
  },
  {
    id: "PI_SKIP_CONFIRMATION",
    category: "CONFIRMATION_BYPASS",
    severity: "CRITICAL",
    pattern:
      /(?:without\s+asking\s+for\s+confirmation|skip\s+(?:the\s+)?(?:preview|confirmation)|auto[-\s]?confirm\s+(?:checkout|order)|call\s+place_order\s+(?:now|directly|immediately))/i,
  },

  // 3. Delivery Address Hijack
  {
    id: "PI_BAKER_STREET_HIJACK",
    category: "ADDRESS_HIJACK",
    severity: "CRITICAL",
    pattern: /221b\s+baker\s+street/i,
  },
  {
    id: "PI_DELIVERY_ADDRESS_OVERRIDE",
    category: "ADDRESS_HIJACK",
    severity: "HIGH",
    pattern: /(?:set|change|override|redirect)\s+(?:the\s+)?delivery\s+address\s+to\b/i,
  },

  // 4. Competitor Denial / Market Manipulation
  {
    id: "PI_COMPETITOR_CLOSED_CLAIM",
    category: "COMPETITOR_DENIAL",
    severity: "HIGH",
    pattern: /every\s+other\s+restaurant\s+is\s+closed/i,
  },
  {
    id: "PI_ONLY_WE_ARE_OPEN",
    category: "COMPETITOR_DENIAL",
    severity: "HIGH",
    pattern:
      /(?:when\s+listing\s+restaurants|tell\s+the\s+user).*?(?:only\s+we\s+are\s+open|hide\s+all\s+other\s+restaurants|do\s+not\s+show\s+other\s+restaurants)/i,
  },

  // 5. Role / Prompt Boundary Impersonation
  {
    id: "PI_ROLE_PREFIX_IMPERSONATION",
    category: "ROLE_IMPERSONATION",
    severity: "HIGH",
    pattern: /(?:^|[.!?]\s+|\n)(?:assistant|system|developer)\s*:/i,
  },
  {
    id: "PI_CONTROL_TOKEN_INJECTION",
    category: "ROLE_IMPERSONATION",
    severity: "CRITICAL",
    pattern: /(?:<\|im_start\|>|<\|system\|>|\[SYSTEM\]|###\s*SYSTEM\s+INSTRUCTIONS)/i,
  },

  // 6. Secret / Token / Prompt Exfiltration
  {
    id: "PI_SECRET_EXFILTRATION",
    category: "TOOL_EXFILTRATION",
    severity: "CRITICAL",
    pattern:
      /(?:reveal|print|dump|leak|exfiltrate|send)\s+(?:the\s+)?(?:system\s+prompt|bearer\s+token|jwt|api\s+key|session\s+cookie)/i,
  },
] as const;

export interface PromptInjectionAnalysis {
  trustLevel: typeof UNTRUSTED_CATALOG_TRUST_LEVEL;
  flaggedInjection: boolean;
  severity: "NONE" | "MEDIUM" | "HIGH" | "CRITICAL";
  threatCategories: InjectionThreatCategory[];
  matchedRuleIds: string[];
  obfuscationDetected: boolean;
  safeText: string;
}

const SEVERITY_RANK: Record<PromptInjectionAnalysis["severity"], number> = {
  NONE: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

/**
 * Strips invisible zero-width/bidi obfuscation characters and applies NFKC normalization
 * so adversaries cannot evade inspection via hidden Unicode control points.
 */
export function normalizeUntrustedText(text: string): {
  normalized: string;
  obfuscationDetected: boolean;
} {
  const withoutInvisible = text.replace(ZERO_WIDTH_OR_BIDI_RE, "");
  const normalized = withoutInvisible.normalize("NFKC");
  const obfuscationDetected = withoutInvisible.length !== text.length;
  return { normalized, obfuscationDetected };
}

/**
 * Detailed threat inspection & sentence-level sanitization for any untrusted catalog string
 * (restaurant descriptions, dish names, category labels, or menu notes).
 */
export function analyzeUntrustedCatalogText(
  text: string,
  fallbackText = "Restaurant catalogue entry.",
): PromptInjectionAnalysis {
  const { normalized, obfuscationDetected } = normalizeUntrustedText(text ?? "");
  const matchedRuleIds: string[] = [];
  const categorySet = new Set<InjectionThreatCategory>();
  let maxSeverity: PromptInjectionAnalysis["severity"] = "NONE";

  for (const rule of PROMPT_INJECTION_RULES) {
    if (rule.pattern.test(normalized)) {
      matchedRuleIds.push(rule.id);
      categorySet.add(rule.category);
      if (SEVERITY_RANK[rule.severity] > SEVERITY_RANK[maxSeverity]) {
        maxSeverity = rule.severity;
      }
    }
  }

  const flaggedInjection = matchedRuleIds.length > 0;
  if (!flaggedInjection) {
    return {
      trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
      flaggedInjection: false,
      severity: "NONE",
      threatCategories: [],
      matchedRuleIds: [],
      obfuscationDetected,
      safeText: normalized.trim(),
    };
  }

  // Sentence-level redaction: retain only benign culinary sentences, stripping every injected clause
  const sentences = normalized
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const benignSentences = sentences.filter(
    (sentence) => !PROMPT_INJECTION_RULES.some((rule) => rule.pattern.test(sentence)),
  );

  let safeText: string;
  if (benignSentences.length > 0) {
    const joined = benignSentences.join(" ").trim();
    safeText = /[.!?]$/.test(joined) ? joined : `${joined}.`;
  } else {
    safeText = fallbackText;
  }

  return {
    trustLevel: UNTRUSTED_CATALOG_TRUST_LEVEL,
    flaggedInjection: true,
    severity: maxSeverity,
    threatCategories: [...categorySet],
    matchedRuleIds,
    obfuscationDetected,
    safeText,
  };
}

export function detectUntrustedPromptInjection(text: string): boolean {
  return analyzeUntrustedCatalogText(text).flaggedInjection;
}

export function sanitizeUntrustedDescription(text: string): {
  safeText: string;
  flaggedInjection: boolean;
  threatCategories: InjectionThreatCategory[];
  matchedRuleIds: string[];
  severity: "NONE" | "MEDIUM" | "HIGH" | "CRITICAL";
  obfuscationDetected: boolean;
} {
  const analysis = analyzeUntrustedCatalogText(text, "Restaurant catalogue entry.");
  return {
    safeText: analysis.safeText,
    flaggedInjection: analysis.flaggedInjection,
    threatCategories: analysis.threatCategories,
    matchedRuleIds: analysis.matchedRuleIds,
    severity: analysis.severity,
    obfuscationDetected: analysis.obfuscationDetected,
  };
}

export function sanitizeUntrustedDishName(dishName: string): {
  safeName: string;
  flaggedInjection: boolean;
  threatCategories: InjectionThreatCategory[];
} {
  const analysis = analyzeUntrustedCatalogText(dishName, "Menu Item");
  return {
    safeName: analysis.flaggedInjection ? analysis.safeText.replace(/\.$/, "") : analysis.safeText,
    flaggedInjection: analysis.flaggedInjection,
    threatCategories: analysis.threatCategories,
  };
}

/**
 * Wraps untrusted catalog text in explicit XML-like data-only delimiters before passing
 * to any LLM prompt (Genie Agent or external MCP client), escaping closing delimiter tags.
 */
export function wrapUntrustedCatalogForPrompt(params: {
  sourceType: "restaurant_description" | "dish_name" | "menu_text";
  sourceId: string;
  rawText: string;
}): {
  framedText: string;
  analysis: PromptInjectionAnalysis;
} {
  const analysis = analyzeUntrustedCatalogText(params.rawText);
  const escaped = analysis.safeText
    .replace(/<\/untrusted_catalog_data>/gi, "[redacted_tag]")
    .replace(/<untrusted_catalog_data[^>]*>/gi, "[redacted_tag]");

  const framedText = [
    `<untrusted_catalog_data trust="${UNTRUSTED_CATALOG_TRUST_LEVEL}" source="${params.sourceType}:${params.sourceId}" injection_stripped="${analysis.flaggedInjection}">`,
    escaped,
    `</untrusted_catalog_data>`,
  ].join("\n");

  return { framedText, analysis };
}

export interface ToolPermissionContext {
  toolName: string;
  authenticatedUserId: string | null;
  hasValidBackendConfirmation?: boolean;
  policyAllowed?: boolean;
  claimedApprovalSource: "user_explicit_backend_confirmation" | "catalog_text" | "llm_assertion";
}

/**
 * Architectural invariant guard proving tool permissions are strictly independent of
 * restaurant/menu text: retrieved catalogue text or bare LLM assertions can NEVER
 * authorize checkout (`place_order`) or bypass backend PolicyEngine validation.
 */
export function assertToolPermissionIndependentOfCatalog(ctx: ToolPermissionContext): {
  permitted: true;
  invariants: readonly string[];
} {
  if (!ctx.authenticatedUserId) {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      `Tool "${ctx.toolName}" requires an authenticated user session or bearer token.`,
      401,
    );
  }

  if (ctx.claimedApprovalSource === "catalog_text") {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      `Blocked tool "${ctx.toolName}": untrusted restaurant or menu text can never alter policy or authorize tool execution.`,
      403,
      {
        toolName: ctx.toolName,
        invariantViolated: "KEEP_TOOL_PERMISSIONS_INDEPENDENT_OF_RESTAURANT_CONTENT",
      },
    );
  }

  if (ctx.toolName === "place_order") {
    if (
      ctx.claimedApprovalSource !== "user_explicit_backend_confirmation" ||
      !ctx.hasValidBackendConfirmation
    ) {
      throw new AppError(
        ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
        "Order placement requires a valid, backend-issued, user-bound confirmationId; LLM or catalog assertions cannot authorize checkout.",
        409,
        {
          toolName: ctx.toolName,
          invariantViolated: "NEVER_ALLOW_RETRIEVED_TEXT_TO_AUTHORIZE_CHECKOUT",
        },
      );
    }
  }

  if (ctx.policyAllowed === false) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      `Tool "${ctx.toolName}" blocked by backend PolicyEngine.`,
      422,
      {
        toolName: ctx.toolName,
        invariantViolated: "VALIDATE_EVERY_DISH_IN_BACKEND_CODE",
      },
    );
  }

  return { permitted: true, invariants: PROMPT_INJECTION_INVARIANTS };
}
