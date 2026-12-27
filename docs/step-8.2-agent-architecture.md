# Twiggy Genie — Phase 08 · Step 8.2: Genie Agent Architecture

## Overview

Implements Twiggy Genie as **one orchestrated agent with seven specialized, unit-testable functions** in `packages/agent/src/orchestrator/`, consuming the exact same `@twiggy/commerce` and `@twiggy/policy-engine` services as the Remote MCP Server.

## The Seven Logical Responsibilities

|  #   | Component                  | Module                     | Responsibility                                                                                        | Shared Tools Invoked             |
| :--: | :------------------------- | :------------------------- | :---------------------------------------------------------------------------------------------------- | :------------------------------- |
| `01` | **Intent Interpreter**     | `intentInterpreter.ts`     | Classifies intent, detects ambiguity & explicit/high-value approvals                                  | —                                |
| `02` | **Constraint Extractor**   | `constraintExtractor.ts`   | Extracts & monotonically merges diet, allergens, all-inclusive budget headroom, ETA, spice & quantity | —                                |
| `03` | **Discovery Orchestrator** | `discoveryOrchestrator.ts` | Searches open, policy-eligible restaurants with safety-preserving soft-filter fallback                | `search_restaurants`, `get_menu` |
| `04` | **Recommendation Planner** | `recommendationPlanner.ts` | Ranks valid options deterministically (rating, all-inclusive budget, ETA, spice, Jain match)          | `search_restaurants`, `get_menu` |
| `05` | **Cart Orchestrator**      | `cartOrchestrator.ts`      | Manages policy-validated cart adds, quantity updates, `quantity=0` removals & live views              | `add_to_cart`, `view_cart`       |
| `06` | **Confirmation Manager**   | `confirmationManager.ts`   | Coordinates `preview_order`, itemized approval summaries & renewed `>₹2,000` `place_order` gate       | `preview_order`, `place_order`   |
| `07` | **Tracking Assistant**     | `trackingAssistant.ts`     | Reports deterministic 5-stage lifecycle status, countdown & `PLACED`/`ACCEPTED` cancellation          | `track_order`, `cancel_order`    |

## Architecture & Orchestration Flow Diagram

![Step 8.2 Genie Agent Architecture](assets/step_8_2_agent_architecture.png)
