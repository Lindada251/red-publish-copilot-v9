"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, Loader2, ChevronDown, ChevronUp, Wand2, CheckCircle2,
  Gavel, Mic, Radio, RefreshCw, Lightbulb, Play
} from "lucide-react";
import { analyzeContent, AnalyzeResult, RiskMatch } from "@/lib/analyzer";
import { BLACKBOX_MESSAGE, CATEGORY_META } from "@/lib/riskKnowledgeBase";
import { transcribeVideo, TranscribeProgress, VideoRecognition, RecognizedSegment } from "@/lib/videoRecognizer";
import { recommendTags, TagRecommendation } from "@/lib/tagRecommender";
import { VisualInsight, classifyVisual } from "@/lib/visualClassifier";

type Media =
  | { kind: "video"; file: File; url: string; visual?: VisualInsight }
  | { kind: "image"; files: File[]; urls: string[]; visual?: VisualInsight };

export default function NoteEditor({ media, onExit }:
  { media: Media; onExit: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [asrProgress, setAsrProgress] = useState<TranscribeProgress | null>(null);
  const [asrInfo, setAsrInfo] = useState<VideoRecognition | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [selectedVideoCover, setSelectedVideoCover] = useState<string | null>(null);

  useEffect(() => {
    if (media.kind === "video" && media.url.startsWith("data:image")) {
      setSelectedVideoCover(media.url);
    } else {
      setSelectedVideoCover(null);
    }
  }, [media]);

  // 视频: 真实 ASR 但不写入正文,只保存到 asrInfo
  useEffect(() => {
    if (media.kind !== "video") return;
    if (media.visual?.source === "demo_library") {
      setAsrProgress(null);
      setAsrInfo(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setAsrProgress({ stage: "uploading", percent: 5, message: "准备上传..." });
      const rec = await transcribeVideo(media.file, (p) => { if (!cancelled) setAsrProgress(p); });
      if (!cancelled) setAsrInfo(rec);
    })();
    return () => { cancelled = true; };
  }, [media]);

  const reTranscribe = async () => {
    if (media.kind !== "video" || media.visual?.source === "demo_library") return;
    setAsrInfo(null);
    setAsrProgress({ stage: "uploading", percent: 5, message: "重新识别..." });
    const rec = await transcribeVideo(media.file, (p) => setAsrProgress(p));
    setAsrInfo(rec);
  };

  const jumpVideoTo = (sec: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
      videoRef.current.play().catch(() => {});
    }
  };

  const asrText = useMemo(() => asrInfo?.segments.map(s => s.text).join("\n") || "", [asrInfo]);
  const visualInsight = useMemo(() => media.visual || classifyVisual({
    text: `${title}\n${body}\n${asrText}`,
    fileNames: media.kind === "video" ? [media.file.name] : media.files.map(f => f.name),
    mediaKind: media.kind
  }), [media, title, body, asrText]);
  const bodyWithoutTags = useMemo(() => stripHashtagsForAudit(body), [body]);
  const effectiveSelectedTags = useMemo(() => {
    // Tags selected from the recommendation area are stored separately from正文.
    // This prevents user edits in the正文 textarea from accidentally deleting selected tags.
    const merged = new Set<string>();
    for (const tag of selectedTags) merged.add(normalizeHashTag(tag));
    return Array.from(merged);
  }, [selectedTags]);
  const tagRecommendations = useMemo(() => recommendTags({
    title,
    body: bodyWithoutTags,
    asrText,
    mediaKind: media.kind,
    fileNames: media.kind === "video" ? [media.file.name] : media.files.map(f => f.name),
    visualInsight,
    limit: 10
  }), [title, bodyWithoutTags, asrText, media, visualInsight]);

  const addTagToBody = (tag: string) => {
    const normalizedTag = normalizeHashTag(tag);
    if (!normalizedTag) return;
    // Do NOT append selected tags into the正文 textarea. Tags are a separate publish metadata field.
    // This matches the creator workflow: editing正文 should not erase or mutate selected tags.
    setSelectedTags(prev => prev.includes(normalizedTag) ? prev : [...prev, normalizedTag]);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
      <div className="space-y-4">
        {media.kind === "video" ? (
          <VideoFileCard media={media} videoRef={videoRef} onReupload={onExit}/>
        ) : (
          <ImageFileCard media={media} onExit={onExit}/>
        )}

        {/* 仿真"设置封面" - 仅视频显示 */}
        {media.kind === "video" && (media.url.startsWith("data:image") ? <DemoCoverCard media={media}/> : <CoverPicker url={media.url} onPickCover={setSelectedVideoCover}/>)}

        {/* 标题 + 正文（创作者自己写） */}
        <div className="xhs-card p-5">
          <input
            value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="填写标题会有更多赞哦"
            className="w-full text-[20px] font-medium outline-none placeholder:text-ink-300"/>
          <TagAwareTextarea
            value={body}
            onChange={setBody}
            placeholder="输入正文描述，真诚有价值的分享予人温暖"
            selectedTags={effectiveSelectedTags}
          />
          <SmartTagRecommender
            recommendations={tagRecommendations}
            selectedTags={effectiveSelectedTags}
            onAddTag={addTagToBody}
            bodyLength={body.length}
            visualInsight={visualInsight}
          />
        </div>

        {/* AI 合规预审: 视频时双栏 */}
        <ComplianceModule
          media={media}
          title={title} setTitle={setTitle} body={body} setBody={setBody}
          asrInfo={asrInfo} asrProgress={asrProgress}
          onJumpVideo={jumpVideoTo}
          onReTranscribe={reTranscribe}
        />

        <CollapsibleCard title="内容设置">
          <Row label="加入合集" right="○ 创建合集"/>
          <Toggle label="原创声明"/>
          <Row label="添加内容类型声明" right="⌄"/>
        </CollapsibleCard>
        <CollapsibleCard title="更多设置">
          <Row label="公开可见" right="⌄"/>
          <Toggle label="定时发布"/>
        </CollapsibleCard>

        <div className="flex justify-center gap-3 py-4">
          <button className="px-6 py-2 rounded-full bg-white border border-black/10">暂存离开</button>
          <button className="px-8 py-2 rounded-full bg-[#ff2442] text-white">发布</button>
        </div>
      </div>

      {/* 右侧手机预览 */}
      <aside className="xhs-card p-4 h-fit sticky top-[72px]">
        <div className="flex items-center gap-4 text-[13px] mb-3">
          <span className="font-medium border-b-2 border-black pb-0.5">笔记预览</span>
          <span className="text-ink-500">封面预览</span>
        </div>
        <div className="rounded-[28px] border border-black/10 overflow-hidden bg-white">
          <div className="px-3 py-2 text-[11px] text-ink-500">9:41 · 5G</div>
          <div className="px-3 flex items-center gap-2">
            <img src="https://i.pravatar.cc/40?u=momo" alt="" className="w-7 h-7 rounded-full"/>
            <div className="text-[12px]">momo</div>
            <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-[#ff2442] text-white">关注</span>
          </div>
          {media.kind === "video" ? (
            selectedVideoCover
              ? <img src={selectedVideoCover} className="w-full aspect-[3/4] object-cover mt-2" alt="selected video cover"/>
              : <video src={media.url} className="w-full aspect-[3/4] object-cover mt-2" muted/>
          ) : media.urls[0] ? (
            <img src={media.urls[0]} className="w-full aspect-[3/4] object-cover mt-2" alt=""/>
          ) : null}
          <div className="px-3 py-3">
            <div className="text-[13px] font-medium">{title || "（填写标题）"}</div>
            <div className="text-[12px] text-ink-500 mt-1 line-clamp-4 whitespace-pre-wrap">
              {body ? renderTextWithBlueHashtags(body) : "（笔记正文将在这里预览）"}
              {effectiveSelectedTags.length > 0 && (
                <span className="block mt-1">{renderTextWithBlueHashtags(effectiveSelectedTags.join(" "))}</span>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}



function TagAwareTextarea({ value, onChange, placeholder, selectedTags = [] }:
  { value: string; onChange: (value: string) => void; placeholder: string; selectedTags?: string[] }) {
  return (
    <div className="mt-3 relative min-h-[180px]">
      <div
        aria-hidden="true"
        className="absolute inset-0 text-[14px] leading-7 whitespace-pre-wrap break-words pointer-events-none text-ink-900"
      >
        {value ? renderTextWithBlueHashtags(value) : <span className="text-ink-300">{placeholder}</span>}
        {selectedTags.length > 0 && (
          <span className="block mt-2 leading-7">
            {renderTextWithBlueHashtags(selectedTags.join(" "))}
          </span>
        )}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=""
        spellCheck={false}
        className="relative z-10 w-full min-h-[180px] outline-none resize-none text-[14px] leading-7 bg-transparent text-transparent caret-black selection:bg-[#ffdbe1]"
      />
    </div>
  );
}

function renderTextWithBlueHashtags(text: string) {
  const parts: React.ReactNode[] = [];
  const regex = /#[^\s#，。！？；、,.!?;]+/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(<span key={`t-${last}`}>{text.slice(last, match.index)}</span>);
    parts.push(<span key={`h-${match.index}`} className="text-[#3b82f6] font-medium">{match[0]}</span>);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(<span key={`t-${last}`}>{text.slice(last)}</span>);
  return <>{parts}</>;
}

function extractHashtags(text: string): string[] {
  const matches = text.match(/#[^\s#，。！？；、,.!?;]+/g) || [];
  return Array.from(new Set(matches.map(normalizeHashTag)));
}

function normalizeHashTag(tag: string): string {
  const raw = tag.trim().replace(/^#+/, "");
  return raw ? `#${raw}` : "";
}

function stripHashtagsForAudit(text: string): string {
  return text.replace(/#[^\s#，。！？；、,.!?;]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

/* ---------- AI 智能话题推荐 ---------- */
function SmartTagRecommender({ recommendations, selectedTags, onAddTag, bodyLength, visualInsight }:
  { recommendations: TagRecommendation[]; selectedTags: string[]; onAddTag: (tag: string) => void; bodyLength: number; visualInsight?: VisualInsight | null }) {
  const [open, setOpen] = useState(false);
  const [showTagTip, setShowTagTip] = useState(true);
  const selectedSet = useMemo(() => new Set(selectedTags.map(normalizeHashTag)), [selectedTags]);
  const availableRecommendations = useMemo(
    () => recommendations.filter(item => !selectedSet.has(normalizeHashTag(item.tag))),
    [recommendations, selectedSet]
  );
  const topTags = availableRecommendations.slice(0, 5);

  return (
    <div className="mt-3">
      {visualInsight && (
        <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full bg-[#fff7f8] border border-[#ff2442]/10 px-3 py-1.5 text-[12px] text-ink-600">
          <span className="text-[#ff2442]">✦ AI识别</span>
          <span>{visualInsight.categoryLabel}</span>
          <span className="text-ink-400">·</span>
          <span className="truncate">{visualInsight.labels.slice(0, 4).join(" / ")}</span>
          <span className="text-ink-400">{visualInsight.confidence}%</span>
        </div>
      )}
      {showTagTip && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-2 relative rounded-2xl border border-[#ff2442]/10 bg-gradient-to-r from-white to-[#fff7f8] px-3 py-2 pr-8 text-[12px] leading-5 text-ink-600"
        >
          <button
            onClick={() => setShowTagTip(false)}
            className="absolute right-3 top-2 text-ink-400 hover:text-ink-700"
            aria-label="关闭话题推荐提示"
          >×</button>
          <span className="font-medium text-ink-900">新增 · AI 话题推荐</span>
          <span className="ml-1">再拉高曝光上限：基于内容识别和近 7 日增量热词，推荐更匹配、更有近期流量机会的 tag。</span>
        </motion.div>
      )}
      {/* 这里模拟小红书的 tag chip 行：只保留一行横向滑动，不再不断换行挤占正文空间 */}
      <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {selectedTags.map(tag => (
          <span key={tag} className="shrink-0 px-3 py-1 rounded-full bg-[#fff0f2] text-[#ff2442] text-[12px]">{tag}</span>
        ))}
        {topTags.map(item => (
          <button key={item.tag} onClick={() => onAddTag(item.tag)}
            className="shrink-0 px-3 py-1 rounded-full bg-[#f7f7f7] text-ink-500 text-[12px] hover:bg-[#fff0f2] hover:text-[#ff2442] transition"
            title={`${item.reason} · 预计新增曝光 ${item.expectedExposureLabel}`}>
            #{item.tag}
          </button>
        ))}
        <button onClick={() => setOpen(v => !v)}
          className="shrink-0 px-3 py-1 rounded-full bg-[#f7f7f7] text-ink-600 text-[12px] hover:bg-black/[0.04] transition inline-flex items-center gap-1">
          AI 话题推荐 {open ? "⌃" : "⌄"}
        </button>
      </div>

      <div className="mt-3 flex gap-3 text-[12px] text-ink-500">
        <button onClick={() => setOpen(v => !v)} className="hover:text-[#ff2442]"># 话题 ⌄</button>
        <span>@ 用户</span><span>☺ 表情</span>
        <span className="ml-auto">{bodyLength}/1000</span>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="mt-3 rounded-xl border border-[#ff2442]/10 bg-gradient-to-br from-white to-[#fff7f8] p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-medium inline-flex items-center gap-1.5"><Lightbulb size={13} className="text-[#ff2442]"/> AI 热度话题推荐</div>
                <div className="text-[11px] text-ink-500 mt-0.5">基于AI内容识别 × 近7日话题增量榜 × 话题流量池估算的 Demo 推荐</div>
              </div>
              <span className="text-[11px] px-2 py-1 rounded-full bg-[#fff0f2] text-[#ff2442]">增量榜优先</span>
            </div>
            <div className="mt-3 max-h-[280px] overflow-y-auto pr-1 grid md:grid-cols-2 gap-2">
              {availableRecommendations.length === 0 && (
                <div className="md:col-span-2 rounded-lg bg-white border border-black/5 p-3 text-[12px] text-ink-500">
                  当前推荐话题已全部添加，可以继续补充正文后刷新推荐。
                </div>
              )}
              {availableRecommendations.map(item => (
                <div key={item.tag} className="rounded-lg bg-white border border-black/5 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-[13px]">#{item.tag}</div>
                    <button onClick={() => onAddTag(item.tag)}
                      className="text-[11px] px-2 py-1 rounded-full bg-[#ff2442] text-white hover:bg-[#e91e3a] transition">添加</button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded-full bg-[#f7f7f7] text-ink-500">{item.category}</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600">匹配 {item.matchScore}%</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600">7日增量 +{item.sevenDayGrowth}%</span>
                  </div>
                  <div className="mt-2 text-[11px] text-ink-500 leading-5">{item.reason}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-ink-500">{item.recentViews}</span>
                    <span className="text-[#ff2442] font-medium">预计新增曝光 {item.expectedExposureLabel}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-ink-400 leading-5">
              注：当前使用已清洗的最近一周「话题增量榜」mock pool。若接入官方/授权数据源，可替换为实时榜单。
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 视频文件卡片（仿小红书 "视频文件 + 重新上传"） ---------- */
function VideoFileCard({ media, videoRef, onReupload }:
  { media: Extract<Media, { kind: "video" }>; videoRef: React.RefObject<HTMLVideoElement>; onReupload: () => void }) {
  const sizeMB = (media.file.size / 1024 / 1024).toFixed(1);
  return (
    <div className="xhs-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-medium">视频文件</div>
        <button onClick={onReupload} className="text-[12px] text-ink-700 inline-flex items-center gap-1 hover:text-[#ff2442]">
          <RefreshCw size={12}/> 重新上传
        </button>
      </div>
      <div className="mt-3 rounded-xl bg-[#fafafa] p-4">
        <div className="text-[14px]">{media.file.name}</div>
        <div className="mt-2 text-[12px] text-ink-500 inline-flex items-center gap-1.5">
          <Lightbulb size={12} className="text-amber-500"/>
          {sizeMB} MB · 建议上传 1080P 及以上分辨率的视频，有助于提升观看时长
        </div>
      </div>
      <div className="mt-3 rounded-xl overflow-hidden bg-black aspect-video max-h-[280px]">
        {media.url.startsWith("data:image")
          ? <img src={media.url} className="w-full h-full object-contain bg-white" alt="demo video cover"/>
          : <video ref={videoRef} src={media.url} controls className="w-full h-full object-contain"/>}
      </div>
    </div>
  );
}

function ImageFileCard({ media, onExit }:
  { media: Extract<Media, { kind: "image" }>; onExit: () => void }) {
  return (
    <div className="xhs-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-medium">图片编辑 {media.urls.length}/18</div>
        <button onClick={onExit} className="text-[12px] text-ink-500 hover:text-ink-900">← 返回上传</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {media.urls.map((u, i) => (
          <img key={i} src={u} alt="" className="w-24 h-24 rounded-md object-cover border border-black/5"/>
        ))}
        <div className="w-24 h-24 rounded-md border border-dashed border-black/10 grid place-items-center text-ink-500">+</div>
      </div>
    </div>
  );
}

/* ---------- Demo 视频封面卡片 ---------- */
function DemoCoverCard({ media }: { media: Extract<Media, { kind: "video" }> }) {
  return (
    <div className="xhs-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-medium">设置封面</div>
        <div className="text-[12px] text-ink-500">已选择演示视频封面，AI 将基于封面内容识别垂类并推荐话题</div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <img src={media.url} className="w-28 h-36 rounded-lg object-cover border border-[#ff2442] ring-2 ring-[#ff2442]/20" alt="demo cover"/>
        <div className="text-[12px] text-ink-500 leading-6">
          <div className="text-ink-900 font-medium">智能识别：{media.visual?.categoryLabel || "内容垂类"}</div>
          <div>标签：{media.visual?.labels?.slice(0, 5).join(" / ")}</div>
          <div>置信度：{media.visual?.confidence || 92}%</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- 仿"设置封面 + 智能推荐封面" ---------- */
function CoverPicker({ url, onPickCover }: { url: string; onPickCover: (coverUrl: string) => void }) {
  const [frames, setFrames] = useState<string[]>([]);
  const [picked, setPicked] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const v = document.createElement("video");
    v.src = url; v.crossOrigin = "anonymous"; v.muted = true; v.playsInline = true;
    v.preload = "auto";
    const out: string[] = [];
    v.addEventListener("loadedmetadata", async () => {
      const c = document.createElement("canvas");
      const ctx = c.getContext("2d");
      const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 8;
      const points = [0.05, 0.3, 0.55, 0.8].map(p => p * dur);
      for (const t of points) {
        await new Promise<void>((resolve) => {
          const onSeek = () => {
            c.width = 160; c.height = (v.videoHeight / v.videoWidth) * 160 || 90;
            ctx?.drawImage(v, 0, 0, c.width, c.height);
            try { out.push(c.toDataURL("image/jpeg", 0.7)); } catch {}
            v.removeEventListener("seeked", onSeek);
            resolve();
          };
          v.addEventListener("seeked", onSeek);
          v.currentTime = Math.min(t, Math.max(0, dur - 0.1));
        });
        if (cancelled) return;
      }
      if (!cancelled) {
        setFrames(out);
        if (out[0]) onPickCover(out[0]);
      }
    });
    return () => { cancelled = true; };
  }, [url]);

  return (
    <div className="xhs-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-medium">设置封面</div>
        <div className="text-[12px] text-ink-500">默认截取第一帧作为封面，优质的封面会吸引更多人浏览笔记 · <span className="text-[#ff2442]">优质封面示例</span></div>
      </div>
      <div className="mt-3 text-[12px] text-ink-500">智能推荐封面</div>
      <div className="mt-2 grid grid-cols-4 gap-3">
        {(frames.length ? frames : Array(4).fill("")).map((src, i) => (
          <button key={i} onClick={() => { setPicked(i); if (src) onPickCover(src); }}
            className={`rounded-lg overflow-hidden aspect-[3/4] border ${picked === i ? "border-[#ff2442] ring-2 ring-[#ff2442]/30" : "border-black/10"} bg-[#f3f3f3]`}>
            {src ? <img src={src} className="w-full h-full object-cover" alt=""/> :
              <div className="w-full h-full grid place-items-center text-ink-500"><Play size={20}/></div>}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- 双合规审查模块 ---------- */
function ComplianceModule({ media, title, setTitle, body, setBody, asrInfo, asrProgress, onJumpVideo, onReTranscribe }:
  { media: Media; title: string; setTitle: (v: string) => void; body: string; setBody: (v: string) => void;
    asrInfo: VideoRecognition | null; asrProgress: TranscribeProgress | null;
    onJumpVideo: (sec: number) => void; onReTranscribe: () => void }) {

  const [open, setOpen] = useState(true);
  const [showComplianceTip, setShowComplianceTip] = useState(true);
  const auditTitle = useMemo(() => title.trim(), [title]);
  const auditBody = useMemo(() => stripHashtagsForAudit(body), [body]);
  const [titleResult, setTitleResult] = useState<AnalyzeResult>(() => analyzeContent(auditTitle));
  const [bodyResult, setBodyResult] = useState<AnalyzeResult>(() => analyzeContent(auditBody));
  const [analyzingTitle, setAnalyzingTitle] = useState(false);
  const [analyzingBody, setAnalyzingBody] = useState(false);

  // 防抖标题分析：标题和正文分开审查，标题里的风险也可以被单独一键改写
  useEffect(() => {
    setAnalyzingTitle(true);
    const t = setTimeout(() => { setTitleResult(analyzeContent(auditTitle)); setAnalyzingTitle(false); }, 400);
    return () => clearTimeout(t);
  }, [auditTitle]);

  // 防抖正文分析：正文不再混入标题，避免标题风险无法应用改写
  useEffect(() => {
    setAnalyzingBody(true);
    const t = setTimeout(() => { setBodyResult(analyzeContent(auditBody)); setAnalyzingBody(false); }, 500);
    return () => clearTimeout(t);
  }, [auditBody]);

  // 视频字幕分析 - 每个 segment 单独跑一次,定位风险所在秒数
  const videoFindings = useMemo(() => {
    if (!asrInfo) return [];
    const findings: { seg: RecognizedSegment; matches: RiskMatch[] }[] = [];
    for (const seg of asrInfo.segments) {
      const r = analyzeContent(seg.text);
      if (r.matches.length > 0) findings.push({ seg, matches: r.matches });
    }
    return findings;
  }, [asrInfo]);

  const videoSummary = useMemo(() => {
    if (!asrInfo) return null;
    const fullText = asrInfo.segments.map(s => s.text).join("\n");
    return analyzeContent(fullText);
  }, [asrInfo]);

  const [rewritingBody, setRewritingBody] = useState(false);

  const rewriteTarget = async (targetText: string, risks: RiskMatch[], sourceText: string = body) => {
    const cleanRisks = risks.filter(r => r.visibility === "transparent");
    const payload = {
      fullText: title ? `${title}\n${sourceText}` : sourceText,
      targetText,
      risks: cleanRisks.map(r => ({
        phrase: r.text,
        category: r.category,
        reason: r.reason,
        level: r.level,
        suggestion: r.suggestion
      }))
    };
    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      const rewritten = typeof data?.rewrittenText === "string" ? data.rewrittenText.trim() : "";
      if (isSafeRewrite(targetText, rewritten) && !hasRemainingTransparentRisk(rewritten, cleanRisks)) return rewritten;
    } catch (err) {
      console.warn("AI rewrite failed, using local fallback", err);
    }
    return localSentenceFallback(targetText, cleanRisks);
  };



  const rewriteFullField = async (currentText: string, risks: RiskMatch[], fieldLabel: "标题" | "正文") => {
    const cleanRisks = risks.filter(r => r.visibility === "transparent");
    if (cleanRisks.length === 0) return currentText;
    const payload = {
      fullText: `标题：${title || ""}\n正文：${auditBody || ""}`,
      targetText: currentText,
      fieldLabel,
      risks: cleanRisks.map(r => ({
        phrase: r.text,
        category: r.category,
        reason: r.reason,
        level: r.level,
        suggestion: r.suggestion
      }))
    };
    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      const rewritten = typeof data?.rewrittenText === "string" ? data.rewrittenText.trim() : "";
      if (isSafeRewrite(currentText, rewritten)) return rewritten;
    } catch (err) {
      console.warn(`AI ${fieldLabel} rewrite failed, using local fallback`, err);
    }
    return applyLocalSentenceCleanup(currentText, cleanRisks);
  };

  const rewriteFieldAll = async (field: "title" | "body") => {
    if (rewritingBody) return;
    setRewritingBody(true);
    try {
      const current = field === "title" ? title : body;
      const setValue = field === "title" ? setTitle : setBody;
      const fieldLabel = field === "title" ? "标题" : "正文";
      let next = current;

      // 一键全部改写：标题和正文分别作为独立字段交给 GPT，避免标题风险混在正文里无法应用。
      for (let round = 0; round < 2; round++) {
        const risks = getFieldTransparentRisks(next);
        if (risks.length === 0) break;

        const rewritten = await rewriteFullField(next, risks, fieldLabel);
        if (rewritten && isSafeRewrite(next, rewritten) && rewritten !== next) {
          next = cleanRewriteText(rewritten);
        } else {
          break;
        }
      }

      const remaining = getFieldTransparentRisks(next);
      if (remaining.length > 0) {
        next = applyLocalSentenceCleanup(next, remaining);
        next = forceClearAllTransparentRisks(next, "");
      }

      setValue(cleanRewriteText(next));
    } finally {
      setRewritingBody(false);
    }
  };

  const applyFieldOne = async (field: "title" | "body", m: RiskMatch) => {
    if (m.visibility === "blackbox" || rewritingBody) return;
    const current = field === "title" ? title : body;
    const setValue = field === "title" ? setTitle : setBody;

    // 单条风险不额外调用 GPT：直接应用卡片上展示的推荐改写。
    // 如果卡片建议是整句改写，则覆盖原句；如果是短语建议，则只替换风险短语。
    const direct = getDirectReplacement(current, m);
    if (direct && direct !== current) {
      setValue(cleanRewriteText(direct));
      return;
    }

    const fallback = getSingleLocalReplacement(current, m);
    if (fallback && fallback !== current) {
      setValue(cleanRewriteText(fallback));
    }
  };

  // 综合评分：标题和正文分开计算，再与视频字幕合并
  // 空白状态下应该展示 100 分，而不是因为没有文本分数而显示 0。
  const hasAuditText = Boolean(auditTitle || auditBody);
  const textScores = [auditTitle ? titleResult.score : null, auditBody ? bodyResult.score : null].filter((v): v is number => typeof v === "number");
  const textScore = textScores.length ? Math.round(textScores.reduce((a, b) => a + b, 0) / textScores.length) : 100;
  const hasVideoAudit = Boolean(videoSummary && asrInfo?.fullText?.trim());
  const combinedScore = hasVideoAudit
    ? Math.round((videoSummary?.score ?? 100) * 0.55 + textScore * 0.45)
    : hasAuditText ? textScore : 100;
  const verdict =
    combinedScore >= 85 ? { label: "可以放心发布", cls: "bg-emerald-50 text-emerald-600 border-emerald-100" } :
    combinedScore >= 65 ? { label: "建议修改后发布", cls: "bg-amber-50 text-amber-600 border-amber-100" } :
                          { label: "存在较高拦截概率", cls: "bg-red-50 text-red-600 border-red-100" };

  return (
    <div className="xhs-card overflow-hidden">
      <button onClick={() => setOpen(v => !v)} className="w-full px-5 py-4 flex items-center justify-between text-left">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#fff0f2] text-[#ff2442] grid place-items-center"><ShieldCheck size={16}/></div>
          <div>
            <div className="text-[15px] font-medium inline-flex items-center gap-2">
              发布前 AI 合规预审 <span className="text-[10px] px-1.5 py-0.5 rounded bg-black text-white">BETA</span>
            </div>
            <div className="text-[12px] text-ink-500">
              {media.kind === "video"
                ? "同时审查视频口播字幕 + 创作者正文，基于广告法 / 平台社区规则 / 金融监管"
                : "审查正文与标题，基于广告法 / 平台社区规则 / 金融监管"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-[12px] px-2 py-1 rounded-full border ${verdict.cls}`}>
            综合安全分 {combinedScore} · {verdict.label}
          </span>
          {open ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="px-5 pb-5 space-y-4">
              {showComplianceTip && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative rounded-2xl border border-[#ff2442]/10 bg-gradient-to-r from-[#fff7f8] to-white p-3 pr-9 text-[12px] leading-5 text-ink-600"
                >
                  <button
                    onClick={() => setShowComplianceTip(false)}
                    className="absolute right-3 top-3 text-ink-400 hover:text-ink-700"
                    aria-label="关闭合规预审提示"
                  >×</button>
                  <div className="font-medium text-ink-900">新增 · 发布前 AI 合规预审</div>
                  <div className="mt-1">先守住发布底线：自动检查标题、正文与视频口播的合规风险，提前降低限流、拦截和反复修改成本。</div>
                </motion.div>
              )}

              {/* 视频字幕审查 */}
              {media.kind === "video" && (
                <VideoComplianceCard
                  asrInfo={asrInfo} asrProgress={asrProgress}
                  findings={videoFindings}
                  summary={videoSummary}
                  onJump={onJumpVideo}
                  onReTranscribe={onReTranscribe}
                />
              )}

              {/* 标题审查 */}
              <BodyComplianceCard
                label="标题合规审查"
                fieldName="标题"
                analyzing={analyzingTitle}
                result={titleResult}
                bodyText={auditTitle}
                onApplyAll={() => rewriteFieldAll("title")}
                onApplyOne={(m) => applyFieldOne("title", m)}
                rewriting={rewritingBody}
              />

              {/* 正文审查 */}
              <BodyComplianceCard
                label="正文合规审查"
                fieldName="正文"
                analyzing={analyzingBody}
                result={bodyResult}
                bodyText={auditBody}
                onApplyAll={() => rewriteFieldAll("body")}
                onApplyOne={(m) => applyFieldOne("body", m)}
                rewriting={rewritingBody}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- 视频字幕审查卡片 ---------- */
function VideoComplianceCard({ asrInfo, asrProgress, findings, summary, onJump, onReTranscribe }:
  { asrInfo: VideoRecognition | null; asrProgress: TranscribeProgress | null;
    findings: { seg: RecognizedSegment; matches: RiskMatch[] }[];
    summary: AnalyzeResult | null;
    onJump: (sec: number) => void; onReTranscribe: () => void }) {

  const loading = !asrInfo;

  return (
    <div className="rounded-xl border border-black/5 bg-white">
      <div className="px-4 py-3 flex items-center justify-between border-b border-black/5">
        <div className="text-[14px] font-medium inline-flex items-center gap-2">
          <Mic size={14} className="text-[#ff2442]"/> 视频字幕合规审查
          {asrInfo && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-black text-white inline-flex items-center gap-1">
              {asrInfo.source === "openai" ? `OpenAI · ${asrInfo.model || "whisper-1"}` : "Mock ASR"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {asrInfo && (
            <span className="text-[11px] text-ink-500">已识别 {asrInfo.charCount} 字 · 置信度 {asrInfo.confidence}%</span>
          )}
          <button onClick={onReTranscribe} className="text-[11px] text-ink-700 hover:text-[#ff2442] inline-flex items-center gap-1">
            <RefreshCw size={11}/> 重新识别
          </button>
        </div>
      </div>

      {/* ASR 状态条 */}
      {loading && (
        <div className="px-4 py-3">
          <div className="text-[12px] inline-flex items-center gap-2 text-ink-700">
            <Loader2 size={12} className="animate-spin text-[#ff2442]"/>
            {asrProgress?.message || "AI 正在识别视频中的字幕与口播内容..."}
            <span className="ml-auto tabular-nums text-ink-500">{asrProgress?.percent ?? 0}%</span>
          </div>
          <div className="mt-2 h-1 rounded-full bg-black/5 overflow-hidden">
            <motion.div animate={{ width: `${asrProgress?.percent ?? 0}%` }} transition={{ ease: "easeOut", duration: 0.3 }}
              className="h-full bg-gradient-to-r from-[#ff2442] to-[#ff7e8a]"/>
          </div>
        </div>
      )}

      {/* 字幕风险列表 */}
      {!loading && (
        <div className="px-4 py-3">
          {findings.length === 0 && (
            <div className="text-[13px] text-emerald-600 inline-flex items-center gap-1.5">
              <CheckCircle2 size={14}/> 视频字幕未检测到风险内容
            </div>
          )}
          {findings.length > 0 && (
            <div className="space-y-2">
              {findings.map((f, i) => (
                <div key={i} className="rounded-lg bg-[#fafafa] border border-black/5 p-3">
                  <div className="flex items-center gap-2 text-[12px]">
                    <button onClick={() => onJump(f.seg.startSec)}
                      className="px-2 py-0.5 rounded bg-black text-white tabular-nums inline-flex items-center gap-1 hover:bg-[#ff2442]">
                      <Play size={10}/> {f.seg.time}
                    </button>
                    <span className="text-ink-500">位置：视频第 {Math.floor(f.seg.startSec)}–{Math.floor(f.seg.endSec)} 秒 ·</span>
                    <span className="text-ink-500">
                      {f.seg.source === "speech" ? "口播" : f.seg.source === "subtitle" ? "字幕" : "画面文字"}
                    </span>
                  </div>
                  {f.matches.some(m => m.visibility === "blackbox") ? (
                    <div className="mt-2 rounded-lg border border-red-100 bg-red-50 p-3 text-[12px] text-red-700">
                      <div className="font-medium">严重社区安全风险</div>
                      <div className="mt-1 leading-5">{BLACKBOX_MESSAGE}</div>
                      <div className="mt-1 text-[11px] text-red-500">为避免规则绕行，不展示具体命中词和绕行建议。</div>
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[13px] leading-6">
                      {renderHighlight(f.seg.text, f.matches)}
                    </div>
                  )}
                  <div className="mt-2 space-y-1.5">
                    {f.matches.filter(m => m.visibility === "transparent").map((m, j) => (
                      <div key={j} className="text-[12px] flex items-start gap-2">
                        <span className={`shrink-0 mt-0.5 text-[10px] px-1.5 py-0.5 rounded-full border
                          ${m.level === "HIGH" ? "bg-red-50 text-red-600 border-red-100"
                          : m.level === "MID" ? "bg-amber-50 text-amber-600 border-amber-100"
                          :                      "bg-emerald-50 text-emerald-600 border-emerald-100"}`}>
                          {CATEGORY_META[m.category].label}
                        </span>
                        <span>
                          <span className="line-through text-ink-500">{m.text}</span>
                          <span className="mx-1">→</span>
                          <span className="font-medium">{m.suggestion}</span>
                          <span className="ml-2 text-ink-500">· {m.platformNote}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-amber-600 inline-flex items-center gap-1">
                    <Lightbulb size={11}/> 视频中的口播 / 字幕需要在拍摄或剪辑端修改，无法一键替换
                  </div>
                </div>
              ))}
            </div>
          )}
          {summary && summary.matches.length > 0 && (
            <div className="mt-3 text-[12px] text-ink-500 inline-flex items-start gap-2"><Gavel size={12} className="mt-0.5"/> {summary.summary}</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 正文审查卡片（一键修改） ---------- */
function BodyComplianceCard({ label, fieldName, analyzing, result, bodyText, onApplyAll, onApplyOne, rewriting }:
  { label: string; fieldName: "标题" | "正文"; analyzing: boolean; result: AnalyzeResult; bodyText: string; rewriting: boolean;
    onApplyAll: () => void | Promise<void>; onApplyOne: (m: RiskMatch) => void | Promise<void> }) {
  const [showAllRisks, setShowAllRisks] = useState(false);
  const visibleTransparentMatches = showAllRisks ? result.transparentMatches : result.transparentMatches.slice(0, 6);
  const hiddenRiskCount = Math.max(0, result.transparentMatches.length - visibleTransparentMatches.length);

  return (
    <div className="rounded-xl border border-black/5 bg-white">
      <div className="px-4 py-3 flex items-center justify-between border-b border-black/5">
        <div className="text-[14px] font-medium inline-flex items-center gap-2">
          <Radio size={14} className="text-[#ff2442]"/> {label}
        </div>
        <span className="text-[11px] text-ink-500">
          {rewriting ? "AI 正在根据上下文改写..." : analyzing ? "AI 正在分析..." : `安全分 ${result.score} · 高 ${result.high} 中 ${result.mid} 低 ${result.low}`}
        </span>
      </div>

      <div className="px-4 py-3">
        <div className="rounded-lg bg-[#fafafa] border border-black/5 p-3 text-[13px] leading-7 min-h-[80px] whitespace-pre-wrap relative">
          {(analyzing || rewriting) && (
            <div className="absolute inset-0 grid place-items-center bg-white/60 backdrop-blur-sm rounded-lg text-[12px] text-ink-500">
              <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin"/> {rewriting ? `AI 正在根据上下文改写${fieldName}...` : "AI 正在扫描违禁词与平台规则..."}</span>
            </div>
          )}
          {bodyText.trim() === "" && <span className="text-ink-500">在上面填写{fieldName}后，这里会显示风险高亮预览</span>}
          {bodyText.trim() !== "" && renderHighlight(bodyText, result.matches)}
        </div>

        {result.hasBlackbox && (
          <div className="mt-3 rounded-xl border border-red-100 bg-red-50 p-3 text-red-700">
            <div className="text-[13px] font-medium inline-flex items-center gap-1.5"><Gavel size={13}/> 严重社区安全风险</div>
            <div className="mt-1 text-[12px] leading-5">{BLACKBOX_MESSAGE}</div>
            <div className="mt-1 text-[11px] text-red-500">为避免规则绕行，不展示具体命中词、具体规则和绕行建议。</div>
          </div>
        )}

        {result.transparentMatches.length > 0 && (
          <>
            <div className="mt-3 grid md:grid-cols-2 gap-2">
              {visibleTransparentMatches.map((m, i) => (
                <div key={i} className="rounded-lg border border-black/5 bg-white p-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full border
                      ${m.level === "HIGH" ? "bg-red-50 text-red-600 border-red-100"
                      : m.level === "MID" ? "bg-amber-50 text-amber-600 border-amber-100"
                      :                      "bg-emerald-50 text-emerald-600 border-emerald-100"}`}>
                      {CATEGORY_META[m.category].label}
                    </span>
                    <span className="text-[11px] text-ink-500">{m.level}</span>
                  </div>
                  <div className="mt-1.5 text-[12px] leading-5">
                    <span className="line-through text-ink-500">{m.text}</span>
                    <span className="mx-1">→</span>
                    <span className="font-medium">{m.suggestion}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-ink-500">{m.platformNote}</div>
                  <button onClick={() => onApplyOne(m)} disabled={rewriting}
                    className="mt-1.5 text-[11px] text-[#ff2442] inline-flex items-center gap-1 disabled:opacity-50">{rewriting ? <Loader2 size={11} className="animate-spin"/> : <Wand2 size={11}/>} 应用此改写</button>
                </div>
              ))}
            </div>
            {result.transparentMatches.length > 6 && (
              <button
                onClick={() => setShowAllRisks(v => !v)}
                className="mt-2 w-full py-2 rounded-full border border-black/5 bg-[#fafafa] text-ink-600 text-[12px] inline-flex items-center justify-center gap-1.5 hover:bg-black/[0.03]">
                {showAllRisks ? <ChevronUp size={13}/> : <ChevronDown size={13}/>} 
                {showAllRisks ? "收起部分风险" : `展开更多风险（还有 ${hiddenRiskCount} 条）`}
              </button>
            )}
            <button onClick={onApplyAll} disabled={rewriting}
              className="mt-3 w-full py-2 rounded-full bg-[#ff2442] text-white text-[13px] inline-flex items-center justify-center gap-2 disabled:opacity-60">
              {rewriting ? <Loader2 size={13} className="animate-spin"/> : <CheckCircle2 size={13}/>} {rewriting ? `AI 正在根据上下文改写${fieldName}...` : `一键应用全部${fieldName}改写`}
            </button>
          </>
        )}
        {result.matches.length === 0 && bodyText.trim() !== "" && !analyzing && (
          <div className="mt-2 text-[12px] text-emerald-600 inline-flex items-center gap-1.5">
            <CheckCircle2 size={13}/> {fieldName}未检测到风险内容
          </div>
        )}
      </div>
    </div>
  );
}




function getFieldTransparentRisks(text: string): RiskMatch[] {
  const result = analyzeContent(text);
  return result.transparentMatches.filter(m => {
    if (m.visibility !== "transparent") return false;
    if (m.sentence && text.includes(m.sentence)) return true;
    return text.includes(m.text);
  });
}

function getBodyTransparentRisks(body: string, title: string): RiskMatch[] {
  // Backward-compatible wrapper. Title is intentionally ignored now because title/body are audited separately.
  return getFieldTransparentRisks(stripHashtagsForAudit(body));
}

function applyLocalSentenceCleanup(body: string, risks: RiskMatch[]): string {
  let out = body;
  const bySentence = new Map<string, RiskMatch[]>();
  for (const r of risks.filter(x => x.visibility === "transparent")) {
    const key = r.sentence && out.includes(r.sentence) ? r.sentence : r.text;
    if (!key) continue;
    bySentence.set(key, [...(bySentence.get(key) || []), r]);
  }

  for (const [target, targetRisks] of Array.from(bySentence.entries()).sort((a, b) => b[0].length - a[0].length)) {
    if (!target || !out.includes(target)) continue;
    const replacement = localSentenceFallback(target, targetRisks);
    const cleaned = hasRemainingTransparentRisk(replacement, targetRisks)
      ? forceClearTransparentRisks(replacement, targetRisks)
      : replacement;
    if (isSafeRewrite(target, cleaned)) out = out.replace(target, cleaned);
  }
  return cleanRewriteText(out);
}

function getSingleLocalReplacement(body: string, m: RiskMatch): string | null {
  if (m.visibility !== "transparent") return null;
  const suggestion = normalizeReplacement(m.suggestion || safeReplacementForRisk(m, body));
  if (!suggestion) return null;

  if (m.sentence && body.includes(m.sentence) && shouldReplaceSentence(m, suggestion)) {
    return body.replace(m.sentence, normalizeSentenceReplacement(m.sentence, suggestion));
  }
  if (m.text && body.includes(m.text)) {
    return body.replace(m.text, suggestion);
  }
  return null;
}

function getDirectReplacement(body: string, m: RiskMatch): string | null {
  if (!m.suggestion || m.visibility !== "transparent") return null;
  const suggestion = normalizeReplacement(m.suggestion);
  if (!suggestion || !body.includes(m.text)) return null;

  // 关键修复：有些卡片里的 suggestion 已经是“整句改写”（例如：
  // 原句「这是国家级的，最牛的，最好的。」；卡片建议「这是相关资料可参考的，最牛的，最好的。」）。
  // 这种情况下不能把整句建议塞回单个风险词位置，否则会变成
  // 「这是这是相关资料可参考的...的，最牛的，最好的」这种重复扩写。
  // 如果建议看起来像句子级改写，就用它覆盖原句；否则才做短语替换。
  if (m.sentence && body.includes(m.sentence) && shouldReplaceSentence(m, suggestion)) {
    return body.replace(m.sentence, normalizeSentenceReplacement(m.sentence, suggestion));
  }

  // 导流类建议通常是一个完整安全表达。直接替换整句，避免 “可以可以...” 或重复出现。
  if (m.category === "站外引流" && m.sentence && body.includes(m.sentence)) {
    return body.replace(m.sentence, ensurePunctuation(suggestion));
  }

  // 对真正的词义替换，直接使用卡片中展示的推荐替换，不再二次调用 GPT。
  return body.replace(m.text, suggestion);
}

function shouldReplaceSentence(m: RiskMatch, suggestion: string): boolean {
  if (!m.sentence) return false;
  if (m.category === "站外引流") return true;
  const sentence = m.sentence.trim();
  const s = suggestion.trim();
  // 建议里已经带有句子结构/标点/上下文词，通常说明它不是一个词，而是整句改写。
  if (/[，,。！？!?；;]/.test(s)) return true;
  if (s.length >= Math.max(m.text.length + 8, m.text.length * 2.2)) return true;
  // suggestion 与原句共享较多上下文，也应覆盖整句而不是插入风险词位置。
  const contextTokens = sentence
    .replace(m.text, "")
    .split(/[，,。！？!?；;\s]+/)
    .map(x => x.trim())
    .filter(x => x.length >= 2);
  return contextTokens.some(token => s.includes(token));
}

function normalizeSentenceReplacement(originalSentence: string, suggestion: string): string {
  let t = cleanRewriteText(suggestion);
  if (!t) return t;
  const originalEndsWithPunctuation = /[。！？.!?]$/.test(originalSentence.trim());
  if (originalEndsWithPunctuation && !/[。！？.!?]$/.test(t)) t += "。";
  return t;
}

function normalizeReplacement(text: string): string {
  return cleanRewriteText(text)
    .replace(/可以可以/g, "可以")
    .replace(/交流交流/g, "交流");
}

function ensurePunctuation(text: string): string {
  const t = cleanRewriteText(text);
  if (!t) return t;
  return /[。！？.!?]$/.test(t) ? t : `${t}。`;
}

function hasRemainingTransparentRisk(text: string, risks?: RiskMatch[]): boolean {
  const result = analyzeContent(text);
  const transparent = result.transparentMatches.filter(m => m.visibility === "transparent");
  if (!risks || risks.length === 0) return transparent.length > 0;
  const categories = new Set(risks.map(r => r.category));
  const phrases = new Set(risks.map(r => r.text));
  return transparent.some(m => categories.has(m.category) || phrases.has(m.text));
}

function forceClearAllTransparentRisks(text: string, title: string): string {
  let out = text;
  for (let i = 0; i < 4; i++) {
    const r = analyzeContent(title ? `${title}
${out}` : out);
    const bodyRisks = r.transparentMatches.filter(m => m.visibility === "transparent" && out.includes(m.text));
    if (bodyRisks.length === 0) break;
    out = forceClearTransparentRisks(out, bodyRisks);
  }
  return cleanRewriteText(out);
}

function forceClearTransparentRisks(text: string, risks: RiskMatch[]): string {
  let out = text;
  const sorted = [...risks]
    .filter(r => r.visibility === "transparent")
    .sort((a, b) => b.text.length - a.text.length);

  for (const r of sorted) {
    if (!r.text || !out.includes(r.text)) continue;
    const replacement = safeReplacementForRisk(r, out);
    out = out.split(r.text).join(replacement);
  }

  return cleanRewriteText(out)
    .replace(/可以在评论区交流使用体验。可以在评论区交流使用体验。/g, "可以在评论区交流使用体验。")
    .replace(/大家可以在评论区交流使用体验。大家可以在评论区交流使用体验。/g, "大家可以在评论区交流使用体验。")
    .replace(/体验还不错的，是体验还不错的/g, "整体体验还不错")
    .replace(/体验还不错，体验还不错/g, "体验还不错")
    .replace(/相关资料可参考的/g, "相关资料可参考")
    .replace(/相关资料可参考，相关资料可参考/g, "相关资料可参考");
}

function safeReplacementForRisk(r: RiskMatch, context: string): string {
  if (r.category === "站外引流") {
    if (/私信|私我|小窗|微信|vx|V信|加V|家V|扣1|滴滴|进群|二维码|扫码/i.test(r.text)) return "评论区交流";
    return "";
  }
  if (r.category === "医疗功效") {
    if (/7天瘦10斤|三天瘦|暴瘦|快速瘦|瘦|减肥神器/.test(r.text)) return "近期体验";
    if (/无副作用|所有人都能用|根治|立刻见效|彻底解决/.test(r.text)) return "具体体验因人而异";
    return "个人体验";
  }
  if (r.category === "承诺保证") {
    if (/保证/.test(r.text) && /没有广|不是广告|不是广|无广/.test(context)) return "纯分享";
    if (/保证/.test(r.text) && /没有问题|没问题/.test(context)) return "个人体验下来";
    return "个人感觉";
  }
  if (r.category === "国家级权威") return "相关资料可参考";
  if (["最类词", "极限词", "夸张宣传", "第一唯一", "品牌权威"].includes(r.category)) return "体验还不错";
  if (r.category === "诱导消费" || r.category === "社区营销感") return "个人体验分享";
  if (r.category === "金融投资") return "仅作个人观察";
  return r.suggestion && r.suggestion.length <= 24 ? r.suggestion : "个人体验";
}

function isSafeRewrite(original: string, rewritten: string): boolean {
  if (!rewritten) return false;
  if (rewritten.length > Math.max(original.length * 2.2, original.length + 80)) return false;
  if (/(.{2,12})\1\1/.test(rewritten)) return false;
  if (/这是这是|的的|可参考可参考|体验很不错的的|很不错的的/.test(rewritten)) return false;
  return true;
}

function localSentenceFallback(sentence: string, risks: RiskMatch[]): string {
  const categories = new Set(risks.map(r => r.category));
  let out = sentence;

  if (/保证.*?(没有广|不是广告|没有广告|不是广|无广)/.test(out)) {
    return cleanRewriteText(out.replace(/保证.*?(没有广|不是广告|没有广告|不是广|无广)/g, "真的不是广告，纯分享，大家理性参考"));
  }
  if (/保证.*?(没有问题|没问题)/.test(out)) {
    return cleanRewriteText(out.replace(/保证.*?(没有问题|没问题)/g, "我个人体验下来暂时没遇到明显问题"));
  }

  if (categories.has("站外引流")) {
    out = out.replace(/(想买|购买|下单|领券|优惠|链接|内部价|私我|私聊|小窗|微信|vx|V信|加V|家V|扣1|滴滴|进群|联系方式|二维码|扫码)[，,、\s]*/gi, "");
    out = cleanRewriteText(out);
    return out ? `${out} 大家可以在评论区交流使用体验。` : "大家可以在评论区交流使用体验。";
  }

  if (categories.has("医疗功效") || categories.has("承诺保证")) {
    if (/(减肥|瘦|掉秤|体重|代餐)/.test(out)) return "这是我近期的个人体验分享，状态变化因人而异，大家理性参考。";
    out = out
      .replace(/无副作用|100%有效|永久|根治|立刻见效|彻底解决|所有人都能用/g, "具体体验因人而异")
      .replace(/保证/g, "我个人感觉");
  }

  if (categories.has("国家级权威")) out = out.replace(/国家级|国家认证|权威认证|免检|国家免检|老字号/g, "相关信息可参考");
  if (categories.has("最类词") || categories.has("极限词") || categories.has("夸张宣传") || categories.has("第一唯一") || categories.has("品牌权威")) {
    out = out.replace(/最好的?|最牛的?|最强的?|最高级|全网第一|销量第一|排名第一|第一|唯一|顶级|无敌|天花板|绝了/g, "体验还不错");
  }

  return cleanRewriteText(out) || "这是我的个人体验分享，大家可以理性参考。";
}

function cleanRewriteText(text: string): string {
  return text
    .replace(/这是这是/g, "这是")
    .replace(/的的+/g, "的")
    .replace(/，，+/g, "，")
    .replace(/。。+/g, "。")
    .replace(/，。/g, "。")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/* ---------- 工具:把 matches 在文本上做高亮 ---------- */
function renderHighlight(text: string, matches: RiskMatch[]) {
  const visibleMatches = matches.filter(m => m.visibility === "transparent");
  if (visibleMatches.length === 0) return <>{text}</>;
  const ordered = [...visibleMatches].sort((a, b) => a.start - b.start);
  const segs: { t: string; m?: RiskMatch }[] = [];
  let cursor = 0;
  for (const m of ordered) {
    if (m.start < cursor) continue;
    if (m.start > cursor) segs.push({ t: text.slice(cursor, m.start) });
    segs.push({ t: text.slice(m.start, m.end), m });
    cursor = m.end;
  }
  if (cursor < text.length) segs.push({ t: text.slice(cursor) });
  return <>{segs.map((s, i) => s.m ? (
    <span key={i} className={`risk-${s.m.level.toLowerCase()}`}
      title={`${CATEGORY_META[s.m.category].label} · ${s.m.platformNote}`}>{s.t}</span>
  ) : <span key={i}>{s.t}</span>)}</>;
}

/* ---------- 折叠卡 ---------- */
function CollapsibleCard({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="xhs-card">
      <button onClick={() => setOpen(v => !v)} className="w-full px-5 py-4 flex items-center justify-between text-[15px] font-medium">
        {title}<span className="text-[12px] text-ink-500">{open ? "收起 ∧" : "展开 ∨"}</span>
      </button>
      {open && <div className="px-5 pb-4 space-y-3">{children}</div>}
    </div>
  );
}
function Row({ label, right }: { label: string; right: string }) {
  return (<div className="flex items-center justify-between bg-[#fafafa] rounded-xl px-4 py-3 text-[14px]"><span>{label}</span><span className="text-ink-500 text-[12px]">{right}</span></div>);
}
function Toggle({ label, defaultOn }: { label: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(!!defaultOn);
  return (
    <div className="flex items-center justify-between bg-[#fafafa] rounded-xl px-4 py-3 text-[14px]">
      <span>{label}</span>
      <button onClick={() => setOn(v => !v)} className={`w-9 h-5 rounded-full relative transition ${on ? "bg-[#ff2442]" : "bg-black/20"}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition ${on ? "left-[18px]" : "left-0.5"}`}/>
      </button>
    </div>
  );
}
