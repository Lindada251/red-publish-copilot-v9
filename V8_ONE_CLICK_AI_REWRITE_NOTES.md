# v8 one-click AI rewrite behavior fix

Changes:
- “一键应用全部正文改写” now sends the current full body to `/api/rewrite` so GPT can rewrite based on full context and clear all transparent risks together.
- Single “应用此改写” no longer calls GPT again. It directly applies the recommendation shown on the card.
- If a card recommendation is sentence-level, it replaces the original sentence instead of inserting into the risky phrase.
- Added local fallback protections for no-key/API-failure cases.
