# v8 single apply duplicate fix

This patch only fixes the single risk-card rewrite behavior.

## Fixed

- When a risk card suggestion is already a sentence-level rewrite, clicking “应用此改写” now replaces the original sentence instead of inserting the sentence-level suggestion into the matched keyword position.
- This prevents outputs like “这是这是相关资料可参考的...的，最牛的，最好的”。
- Phrase-level suggestions still do direct phrase replacement.
- UI, ASR, risk engine, and other workflows are unchanged.
