// app/api/transcribe/route.ts
// Vercel-compatible transcription route.
// 变更摘要：
//  - 移除 fluent-ffmpeg / ffmpeg-static / 本地 ffmpeg 依赖（Vercel serverless 无系统 ffmpeg）
//  - 直接把上传的视频（mp4/mov/webm/m4a/mp3/wav）转发给 OpenAI audio.transcriptions
//    OpenAI 服务端会自行从容器中抽取音轨，无需我们处理
//  - 保留原有响应结构：{ ok, source, model, text, charCount, confidence, segments, ... }
//  - 保留 Mock fallback 语义（前端 videoRecognizer.ts 依赖这些 reason/message）
//  - 保留分段 (segments with start/end) 用于“哪一秒说了哪个词”
//  - Whisper 单请求上限 25MB：超过则返回结构化 fallback，由前端走 mock

import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";
export const maxDuration = 60; // Vercel Pro 上限；Hobby 请调低到 10
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const started = Date.now();

  // 前端上限（环境变量可覆盖），用于提前拦截超大文件
  const LIMIT_MB = Number(process.env.UPLOAD_LIMIT_MB || 25);
  const HARD_LIMIT = LIMIT_MB * 1024 * 1024;
  // OpenAI Whisper 单请求硬上限 25MB
  const WHISPER_MAX = 25 * 1024 * 1024;

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        source: "mock",
        reason: "MISSING_API_KEY",
        message: "未配置 OPENAI_API_KEY，已切换至模拟字幕识别"
      });
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({
        ok: false,
        source: "mock",
        reason: "NO_FILE",
        message: "未收到视频文件"
      });
    }

    if (file.size > HARD_LIMIT || file.size > WHISPER_MAX) {
      const capMB = Math.min(LIMIT_MB, 25);
      return NextResponse.json({
        ok: false,
        source: "mock",
        reason: "FILE_TOO_LARGE",
        message: `视频超过 ${capMB}MB 上限（Vercel 无 ffmpeg，无法本地压缩），已切换至模拟字幕识别`
      });
    }

    const client = new OpenAI({ apiKey });
    const model = process.env.OPENAI_TRANSCRIBE_MODEL || "whisper-1";

    // 直接把视频文件交给 OpenAI，服务端自动抽音轨
    // Whisper 支持：mp3, mp4, mpeg, mpga, m4a, wav, webm, mov
    const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
    const mime =
      file.type ||
      (ext === "mov" ? "video/quicktime" :
       ext === "webm" ? "video/webm" :
       ext === "m4a" ? "audio/mp4" :
       ext === "mp3" ? "audio/mpeg" :
       ext === "wav" ? "audio/wav" :
       "video/mp4");

    const buf = Buffer.from(await file.arrayBuffer());
    const uploadName = `upload.${ext}`;
    const uploadFile = new File([buf], uploadName, { type: mime });

    let t: any;
    try {
      t = await client.audio.transcriptions.create({
        file: uploadFile,
        model,
        language: "zh",
        response_format: "verbose_json",
        temperature: 0
      } as any);
    } catch (err: any) {
      return NextResponse.json({
        ok: false,
        source: "mock",
        reason: "OPENAI_ERROR",
        message: `转写失败：${err?.message || "unknown"}，已 fallback 到 Mock`,
        durationMs: Date.now() - started
      });
    }

    const text: string = (t?.text || "").trim();
    const rawSegs: any[] = Array.isArray(t?.segments) ? t.segments : [];

    const segments = rawSegs.map((s) => ({
      start: Number(s.start || 0),
      end: Number(s.end || 0),
      text: (s.text || "").trim(),
      source: "speech" as const
    }));

    let avgConfidence = 92;
    if (rawSegs.length) {
      const avgLog =
        rawSegs.reduce((a, x) => a + (x.avg_logprob || 0), 0) / rawSegs.length;
      avgConfidence = Math.max(70, Math.min(98, Math.round(98 + avgLog * 20)));
    }

    if (!text) {
      return NextResponse.json({
        ok: false,
        source: "mock",
        reason: "EMPTY_TRANSCRIPT",
        message: "未识别到有效语音，已 fallback 到 Mock",
        durationMs: Date.now() - started
      });
    }

    return NextResponse.json({
      ok: true,
      source: "openai",
      model,
      text,
      charCount: text.replace(/\s/g, "").length,
      confidence: avgConfidence,
      segments,
      videoSizeMB: +(file.size / 1024 / 1024).toFixed(2),
      durationMs: Date.now() - started
    });
  } catch (err: any) {
    return NextResponse.json({
      ok: false,
      source: "mock",
      reason: "SERVER_EXCEPTION",
      message: `服务异常：${err?.message || "unknown"}，已 fallback 到 Mock`,
      durationMs: Date.now() - started
    });
  }
}
