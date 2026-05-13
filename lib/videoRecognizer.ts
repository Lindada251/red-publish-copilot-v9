// lib/videoRecognizer.ts
// 真实 ASR + Mock fallback。返回的 segments 带有秒数,可用于"哪一秒说了哪个词"。

export type SegmentSource = "subtitle" | "speech" | "onscreen" | "ocr" | "mock";

export interface RecognizedSegment {
  time: string;      // 00:12 显示用
  startSec: number;  // 12
  endSec: number;    // 16
  source: SegmentSource;
  text: string;
}

export interface VideoRecognition {
  fullText: string;
  charCount: number;
  confidence: number;
  language: "zh-CN";
  durationSec: number;
  segments: RecognizedSegment[];
  source: "openai" | "mock";
  model?: string;
  fallbackReason?: string;
}

const normalizeSource = (source: unknown): SegmentSource => {
  if (
    source === "speech" ||
    source === "subtitle" ||
    source === "onscreen" ||
    source === "ocr" ||
    source === "mock"
  ) {
    return source;
  }
  return "speech";
};

const SCRIPTS: { startSec: number; endSec: number; source: SegmentSource; text: string }[][] = [
  [
    { startSec: 0, endSec: 4, source: "subtitle", text: "姐妹们！我最近发现了一个减肥神器✨" },
    { startSec: 4, endSec: 9, source: "speech", text: "真的非常推荐，7天瘦10斤不是梦！" },
    { startSec: 9, endSec: 14, source: "subtitle", text: "市面上最好的代餐，亲测无副作用" },
    { startSec: 14, endSec: 19, source: "onscreen", text: "国家级认证 · 全网第一" },
    { startSec: 19, endSec: 24, source: "speech", text: "想了解的可以私我微信，限时疯抢" }
  ],
  [
    { startSec: 0, endSec: 5, source: "subtitle", text: "今天给大家推荐一款美白神器" },
    { startSec: 5, endSec: 10, source: "speech", text: "100%有效，用一次就能看到变化" },
    { startSec: 10, endSec: 14, source: "onscreen", text: "医疗级配方 · 专家推荐" },
    { startSec: 14, endSec: 20, source: "speech", text: "加我vx领优惠券，错过就没机会" }
  ],
  [
    { startSec: 0, endSec: 6, source: "subtitle", text: "分享一个我最近的护肤心得" },
    { startSec: 6, endSec: 12, source: "speech", text: "坚持两周，皮肤状态稳定了不少" },
    { startSec: 12, endSec: 18, source: "onscreen", text: "适合干敏皮" },
    { startSec: 18, endSec: 24, source: "speech", text: "感兴趣的姐妹评论区一起聊" }
  ]
];

function fmt(s: number): string {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export function recognizeVideo(fileName: string, fileSize: number): VideoRecognition {
  const hash = Array.from(fileName).reduce((s, c) => s + c.charCodeAt(0), fileSize || 0);
  const raw = SCRIPTS[hash % SCRIPTS.length];
  const segments: RecognizedSegment[] = raw.map(r => ({ ...r, time: fmt(r.startSec) }));
  const fullText = segments.map(s => s.text).join("\n");
  return {
    fullText,
    charCount: fullText.replace(/\s/g, "").length,
    confidence: 88 + (hash % 10),
    language: "zh-CN",
    durationSec: segments[segments.length - 1].endSec,
    segments,
    source: "mock"
  };
}

export interface TranscribeProgress {
  stage: "uploading" | "transcribing" | "done" | "fallback";
  percent: number;
  message: string;
}

export async function transcribeVideo(
  file: File,
  onProgress?: (p: TranscribeProgress) => void
): Promise<VideoRecognition> {
  onProgress?.({ stage: "uploading", percent: 10, message: "上传视频中..." });

  const form = new FormData();
  form.append("file", file);

  try {
    onProgress?.({ stage: "uploading", percent: 35, message: "上传完成，ffmpeg 正在抽取音轨..." });
    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    onProgress?.({ stage: "transcribing", percent: 75, message: "AI 正在识别口播..." });
    const data = await res.json();

    if (data?.ok && data?.source === "openai" && typeof data.text === "string" && data.text.length > 0) {
      const apiSegs: any[] = Array.isArray(data.segments) ? data.segments : [];
      let segments: RecognizedSegment[];
      if (apiSegs.length > 0) {
        segments = apiSegs
          .map<RecognizedSegment>((s) => ({
            startSec: s.start || 0,
            endSec: s.end || 0,
            time: fmt(s.start || 0),
            source: normalizeSource(s.source),
            text: (s.text || "").trim()
          }))
          .filter(s => s.text);
      } else {
        // 没拿到 segments,按句号粗切
        const lines = (data.text as string)
          .split(/(?<=[。！？!?\n])\s*/)
          .map((s: string) => s.trim())
          .filter(Boolean);
        segments = lines.slice(0, 24).map<RecognizedSegment>((t, i) => ({
          startSec: i * 4,
          endSec: i * 4 + 4,
          time: fmt(i * 4),
          source: "speech",
          text: t
        }));
      }

      onProgress?.({ stage: "done", percent: 100, message: "字幕识别完成" });
      return {
        fullText: data.text,
        charCount: data.charCount ?? data.text.replace(/\s/g, "").length,
        confidence: data.confidence ?? 92,
        language: "zh-CN",
        durationSec: segments.length ? segments[segments.length - 1].endSec : 0,
        segments,
        source: "openai",
        model: data.model
      };
    }

    onProgress?.({
      stage: "fallback",
      percent: 100,
      message: data?.message || "当前为 Demo 环境，已切换至模拟字幕识别。"
    });
    const rec = recognizeVideo(file.name, file.size);
    rec.fallbackReason = data?.reason || "UNKNOWN";
    return rec;
  } catch (err: any) {
    onProgress?.({
      stage: "fallback",
      percent: 100,
      message: "网络异常，已切换至模拟字幕识别。"
    });
    const rec = recognizeVideo(file.name, file.size);
    rec.fallbackReason = "NETWORK_ERROR";
    return rec;
  }
}
