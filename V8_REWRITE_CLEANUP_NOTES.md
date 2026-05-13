# v8 rewrite cleanup fix

This patch only changes the compliance rewrite behavior.

Fixes:
- Single risk card "应用此改写" now applies the displayed suggestion directly when possible, instead of calling GPT again.
- Bulk "一键应用全部正文改写" now runs controlled sentence-level rewrite passes and a final transparent-risk cleanup pass, so remaining transparent risk words are removed more reliably.
- Added guards against repetitive rewrite output and duplicate导流句式.

No UI or workflow changes were made.
