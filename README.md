# RED Publish Copilot — 本地运行

## 环境要求
- Node.js >= 18.18
- npm（或 pnpm / yarn）

## 启动
```bash
npm install
npm run dev
```
然后浏览器打开 http://localhost:3000

## 构建生产版本
```bash
npm run build
npm run start
```


## 接入真实 OpenAI ASR (Whisper)

1. 在项目根目录复制环境变量文件：
   ```bash
   cp .env.local.example .env.local
   ```
2. 编辑 `.env.local`：
   ```
   OPENAI_API_KEY=sk-...
   OPENAI_TRANSCRIBE_MODEL=whisper-1   # 可选: whisper-1 | gpt-4o-mini-transcribe | gpt-4o-transcribe
   ```
3. 重启 dev：`npm install && npm run dev`
4. 在 Vercel 部署：Project → Settings → Environment Variables 添加同样的两个变量。

### Fallback 行为
- 没有 OPENAI_API_KEY → 自动切换到 Mock 字幕识别，并提示「当前为 Demo 环境，已切换至模拟字幕识别。」
- 视频 > 25MB（OpenAI 限制）→ 同上 fallback。
- 网络 / API 错误 → 同上 fallback。
确保 Demo 永远可演示。
