# Twiggy Genie — Consumer & External AI Assistant User Guide (`USER_GUIDE.md`)

## 1. Ordering Through Twiggy Genie Web (`/genie` & `/restaurants`)

1. **Create Account & Taste Profile:** Visit `/register` and complete the 6-step `/onboarding` wizard (city, delivery address, dietary preference `veg`/`jain`/`eggetarian`/`nonveg`, allergens to strictly avoid, and default per-order budget). Update anytime in `/profile`.
2. **Natural-Language & Hinglish Ordering (`/genie`):** Ask Genie in English, Hindi, Hinglish, or via the Voice microphone bar (e.g., _"Order something spicy under ₹300 in 30 mins, no peanuts, veg"_ or _"Kuch teekha paneer dhai sau ke andar"_). Edit conversationally (_"Make it two"_, _"Remove the starter"_, _"Something less spicy"_).
3. **Weather & Time-of-Day Cravings:** Use the contextual suggestions strip on `/` or `/genie` to pick dishes matched to current weather and meal slot — always filtered by your safety profile.
4. **Server-Verified Approval & Live SSE Tracking:** Review the itemized server preview and 300-second `confirmationId` timer, explicitly approve (with renewed confirmation above `₹2,000`), and follow live updates on `/orders/[id]` and the Header Notification Bell.
5. **Group Ordering (`/group`):** Create a group room, share the invite link so friends add dishes into a shared cart, and let the host finalize checkout.

## 2. Ordering From Claude Desktop, Cursor, ChatGPT or MCP Inspector

1. Mint an isolated Bearer token via `POST /api/eval/token` (or personal token via `POST /api/auth/mcp-token`).
2. Test interactively inside `/developer` (**Live MCP Playground**) or connect your MCP client to `https://<your-api-host>/mcp` using the ready-made JSON templates in `docs/mcp-clients/`.
