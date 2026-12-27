# Twiggy Genie — Phase 10 · Step 10.3: Hinglish & Multilingual Intent Interpretation

## Overview
Adds a dedicated, zero-latency **Multilingual & Hinglish Normalizer** (`packages/agent/src/orchestrator/multilingualNormalizer.ts`) wired directly into `extractOrderConstraints()` and `interpretUserIntent()`, enabling seamless ordering across all five required linguistic dimensions while preserving Twiggy's monotonic safety policies:

1. **English:** Full natural-language ordering, multi-turn edits, and confirmations.
2. **Hindi (Devanagari Script + Numerals `०-९`):** Translates Devanagari food, spice, allergen, diet, city, and command phrases (e.g., *"मुझे ३०० रुपये के अंदर तीखा शाकाहारी खाना चाहिए, मूंगफली के बिना, ३० मिनट में"*, *"दो कर दो"*, *"मेरा ऑर्डर ट्रैक करो"*).
3. **Hinglish (Code-Switched Romanized Hindi):** Parses *"Kuch teekha paneer dhai sau ke andar aadhe ghante mein, bina moongfali"* and postpositional safety negations (*"moongfali nahi"*, *"kaju mat dalna"*, *"doodh ke bina"*).
4. **Indian Currency Expressions:** Parses `₹300`, `Rs. 350/-`, `INR 500`, `300 rupaye`, `sawa sau` (`₹125`), `dedh sau` (`₹150`), `do sau` (`₹200`), `dhai sau` (`₹250`), `teen sau` (`₹300`), `sadhe teen sau` (`₹350`), `char sau` (`₹400`), `paanch sau` (`₹500`), `ek hazaar` / `1k` (`₹1,000`), and `do hazaar` / `2k` (`₹2,000`).
5. **Regional Indian Food Terminology (`REGIONAL_FOOD_GLOSSARY`):** Maps regional dishes (*golgappe/puchka*, *pav bhaji*, *vada pav*, *chole bhature*, *rajma chawal*, *pesarattu*, *bisi bele bath*, *tahari*, *payasam*, *mithai*, *jhinga*, *gobi manchurian*) cleanly to dataset cuisines and searchable canonical dishes.

## Multilingual Pipeline & Currency/Glossary Coverage Diagram
![Step 10.3 Hinglish and Multilingual Engine](assets/step_10_3_hinglish_multilingual.png)
