# v8 onboarding / privacy / score fix

This version keeps the existing creator platform UI, compliance workflow, ASR, tag recommendation, title/body compliance, and video cover preview behavior.

Changes:

1. Empty content compliance score now defaults to 100 instead of 0/54. Once title/body/video transcript content is present, scoring is calculated normally.
2. Added a dismissible Pro feature bubble beside the left-side “发布笔记” button.
3. Added dismissible onboarding callouts to upload video/image pages, introducing:
   - 合规预审：守住发布底线
   - AI 话题推荐：拉高曝光上限
4. Replaced personal identifying demo profile information with anonymized values:
   - nickname: momo
   - randomized XHS account number
   - signature: 这个人很懒，什么都没留下

Validation:
- npx tsc --noEmit passed.
- npm run build compiled successfully before the sandbox timed out during later build steps.
