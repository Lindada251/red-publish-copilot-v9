# v8-fix Notes

This build only changes the compliance review module logic, preserving all other UI/workflow.

Fixes:
1. Added an "展开更多风险" toggle when more than 6 transparent risks are detected.
2. Improved "一键应用全部正文改写" to perform limited multi-pass cleanup, so remaining transparent risks after the first rewrite are cleaned again.
3. Reworked sentence-level context rewrite logic to avoid duplicated suggestions such as multiple "可以在评论区交流使用体验" lines after replacing both "微信" and "私我".
4. Improved coherent sentence-level rewriting for medical/weight-loss claims, marketing exaggeration, and traffic-diversion sentences.

Run:
```bash
npm install
npm run dev
```
