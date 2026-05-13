# V8 Tag UI Fix Notes

修复内容：

1. 话题 chip 行改为单行横向滑动，不再不断换行撑高输入区。
2. AI 话题推荐面板内部增加滚动区域，滚动条只出现在推荐面板内。
3. 已添加的 tag 会显示为红色 chip；相同 tag 会从灰色推荐 chip 与 AI 推荐列表中移除。
4. 正文输入区和手机预览中的 hashtag 以蓝色显示，模拟小红书 tag 链接视觉。
5. 合规审查会忽略正文里的 hashtag，避免小红书平台已允许选择的话题被误判为违禁词。

验证：
- `npx tsc --noEmit` 通过。
- `npm run build` 在当前沙盒环境超时，未发现 TypeScript 编译错误；请在本地或 Vercel 联网环境中继续构建。
