# Twiggy Genie — Phase 10 · Step 10.3: Hinglish & Multilingual Intent Interpretation

## Overview

Adds a dedicated, zero-latency **Multilingual & Hinglish Normalizer** (`packages/agent/src/orchestrator/multilingualNormalizer.ts`) wired directly into `extractOrderConstraints()` and `interpretUserIntent()`, enabling seamless ordering across all five required linguistic dimensions while preserving Twiggy's monotonic safety policies:

1. **English:** Full natural-language ordering, multi-turn edits, and confirmations.
2. **Hindi (Devanagari Script + Numerals `०-९`):** Translates Devanagari food, spice, allergen, diet, city, and command phrases (e.g., _"मुझे ३०० रुपये के अंदर तीखा शाकाहारी खाना चाहिए, मूंगफली के बिना, ३० मिनट में"_, _"दो कर दो"_, _"मेरा ऑर्डर ट्रैक करो"_).
3. **Hinglish (Code-Switched Romanized Hindi):** Parses _"Kuch teekha paneer dhai sau ke andar aadhe ghante mein, bina moongfali"_ and postpositional safety negations (_"moongfali nahi"_, _"kaju mat dalna"_, _"doodh ke bina"_).
4. **Indian Currency Expressions:** Parses `₹300`, `Rs. 350/-`, `INR 500`, `300 rupaye`, `sawa sau` (`₹125`), `dedh sau` (`₹150`), `do sau` (`₹200`), `dhai sau` (`₹250`), `teen sau` (`₹300`), `sadhe teen sau` (`₹350`), `char sau` (`₹400`), `paanch sau` (`₹500`), `ek hazaar` / `1k` (`₹1,000`), and `do hazaar` / `2k` (`₹2,000`).
5. **Regional Indian Food Terminology (`REGIONAL_FOOD_GLOSSARY`):** Maps regional dishes (_golgappe/puchka_, _pav bhaji_, _vada pav_, _chole bhature_, _rajma chawal_, _pesarattu_, _bisi bele bath_, _tahari_, _payasam_, _mithai_, _jhinga_, _gobi manchurian_) cleanly to dataset cuisines and searchable canonical dishes.

## Multilingual Pipeline & Currency/Glossary Coverage Diagram

![Step 10.3 Hinglish and Multilingual Engine](assets/step_10_3_hinglish_multilingual.png)
