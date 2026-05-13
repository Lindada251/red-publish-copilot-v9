"use client";
import { useRef, useState } from "react";
import { Upload, Sparkles, X, ShieldCheck, TrendingUp } from "lucide-react";
import { DEMO_ASSET_LIBRARY, DemoAsset, VisualInsight, classifyVisual } from "@/lib/visualClassifier";

export default function UploadVideo({ onUploaded, onSwitchMode }: { onUploaded: (file: File, url: string, visual?: VisualInsight) => void; onSwitchMode?: (mode: "video" | "image") => void }) {
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | null) => {
    if (!f) return;
    // 接受 mp4 / mov / m4v / webm / quicktime
    const name = f.name.toLowerCase();
    const okExt = /\.(mp4|mov|m4v|webm|qt)$/i.test(name);
    const okMime = (f.type || "").startsWith("video/") || f.type === "video/quicktime" || f.type === "";
    if (!okExt && !okMime) {
      setErr("仅支持 mp4 / mov / m4v / webm 格式");
      return;
    }
    if (f.size > 100 * 1024 * 1024) {
      setErr("视频不能超过 100MB，请压缩后再试");
      return;
    }
    setErr(null);
    const url = URL.createObjectURL(f);
    onUploaded(f, url, classifyVisual({ fileNames: [f.name], mediaKind: "video" }));
  };

  return (
    <div className="xhs-card min-h-[560px] p-6">
      <Tabs active="video" onSwitchMode={onSwitchMode}/>
      {showGuide && <FeatureGuide onClose={() => setShowGuide(false)} />}
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0] || null); }}
        onClick={() => inputRef.current?.click()}
        className={`mt-4 rounded-2xl border border-dashed cursor-pointer transition flex flex-col items-center justify-center
          ${drag ? "border-[#ff2442] bg-[#fff0f2]" : "border-black/10 bg-[#f3f3f3] hover:bg-[#eee]"} py-28`}>
        <input ref={inputRef} type="file"
          accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0] || null)}/>
        <div className="w-16 h-16 rounded-full bg-white/70 grid place-items-center text-ink-500"><Upload size={28}/></div>
        <div className="mt-4 text-[15px] text-ink-700">拖拽视频到此或点击上传</div>
        <button className="mt-4 px-6 py-2 rounded-full bg-[#ff2442] text-white text-sm">上传视频</button>
        {err && <div className="mt-3 text-[12px] text-red-500">{err}</div>}
      </div>

      <DemoAssetShelf
        title="还没想好发什么？使用演示视频库感受 RED Copilot Pro 新功能"
        assets={DEMO_ASSET_LIBRARY.slice(0, 4)}
        onPick={(asset) => {
          const file = new File([`demo video cover: ${asset.title}`], `${asset.id}-demo-video.mp4`, { type: "video/mp4" });
          const visual = classifyVisual({ demoAssetId: asset.id, mediaKind: "video" });
          onUploaded(file, asset.image, visual);
        }}
      />

      <div className="mt-6 grid grid-cols-3 gap-6 text-[12px] text-ink-500">
        <Field title="视频大小" desc="Demo 环境建议上传 5MB 以内视频进行 AI 内容检测与识别；超出后可能切换为 Mock 展示。"/>
        <Field title="视频格式" desc="支持 mp4、mov、m4v、webm，推荐 mp4 / mov"/>
        <Field title="视频分辨率" desc="超过1080P的视频用网页端上传画质更清晰"/>
      </div>
    </div>
  );
}

export function UploadImage({ onUploaded, onSwitchMode }: { onUploaded: (files: File[], urls: string[], visual?: VisualInsight) => void; onSwitchMode?: (mode: "video" | "image") => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showGuide, setShowGuide] = useState(true);
  const pick = (fs: FileList | null) => {
    if (!fs) return;
    const arr = Array.from(fs);
    onUploaded(arr, arr.map(f => URL.createObjectURL(f)), classifyVisual({ fileNames: arr.map(f => f.name), mediaKind: "image" }));
  };
  return (
    <div className="xhs-card min-h-[560px] p-6">
      <Tabs active="image" onSwitchMode={onSwitchMode}/>
      {showGuide && <FeatureGuide onClose={() => setShowGuide(false)} />}
      <div onClick={() => inputRef.current?.click()}
        className="mt-4 rounded-2xl bg-[#f3f3f3] hover:bg-[#eee] cursor-pointer flex flex-col items-center justify-center py-28">
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/jpg,image/webp" multiple className="hidden"
          onChange={(e) => pick(e.target.files)}/>
        <div className="w-16 h-16 rounded-md bg-white grid place-items-center text-ink-500 text-2xl">🖼️</div>
        <div className="mt-4 text-[15px] text-ink-700">上传图片，或写文字生成图片</div>
        <div className="mt-4 flex gap-2">
          <button className="px-5 py-2 rounded-full bg-[#ff2442] text-white text-sm">上传图片</button>
          <button className="px-5 py-2 rounded-full bg-white border border-black/10 text-sm">✦ 文字配图</button>
        </div>
      </div>

      <DemoAssetShelf
        title="还没想好发什么？使用演示图片库感受 RED Copilot Pro 新功能"
        assets={DEMO_ASSET_LIBRARY}
        onPick={(asset) => {
          const file = new File([`demo image: ${asset.title}`], `${asset.id}.png`, { type: "image/png" });
          const visual = classifyVisual({ demoAssetId: asset.id, mediaKind: "image" });
          onUploaded([file], [asset.image], visual);
        }}
      />
      <div className="mt-6 grid grid-cols-3 gap-6 text-[12px] text-ink-500">
        <Field title="图片大小" desc="支持上传的图片大小，最大32MB的图片文件"/>
        <Field title="图片格式" desc="推荐使用png、jpg、jpeg、webp"/>
        <Field title="图片分辨率" desc="推荐3:4至2:1，分辨率不低于720*960"/>
      </div>
    </div>
  );
}

function FeatureGuide({ onClose }: { onClose: () => void }) {
  return (
    <div className="mt-4 rounded-2xl border border-[#ff2442]/10 bg-gradient-to-r from-[#fff7f8] via-white to-[#f8fbff] p-4 relative overflow-hidden">
      <button onClick={onClose} className="absolute right-3 top-3 text-ink-400 hover:text-ink-700" aria-label="关闭新手引导">
        <X size={14}/>
      </button>
      <div className="flex items-start gap-3 pr-6">
        <div className="mt-0.5 h-8 w-8 rounded-full bg-[#fff0f2] text-[#ff2442] grid place-items-center">
          <Sparkles size={16}/>
        </div>
        <div className="flex-1">
          <div className="text-[14px] font-medium">AI 创作者辅助工具 Pro 已接入发布流程</div>
          <div className="mt-1 text-[12px] text-ink-500">从发布前避坑到发布后增长，覆盖创作的低风险底线与高曝光上限。</div>
          <div className="mt-3 grid md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-white border border-black/5 p-3 shadow-sm">
              <div className="text-[12px] font-medium inline-flex items-center gap-1.5 text-ink-900">
                <ShieldCheck size={13} className="text-[#ff2442]"/> 合规预审 · 守住发布底线
              </div>
              <div className="mt-1 text-[11px] leading-5 text-ink-500">自动检查标题、正文与视频口播字幕的规则风险，提前降低限流、拦截和反复修改成本。</div>
            </div>
            <div className="rounded-xl bg-white border border-black/5 p-3 shadow-sm">
              <div className="text-[12px] font-medium inline-flex items-center gap-1.5 text-ink-900">
                <TrendingUp size={13} className="text-[#ff2442]"/> AI 话题推荐 · 拉高曝光上限
              </div>
              <div className="mt-1 text-[11px] leading-5 text-ink-500">结合内容识别与近 7 日增量热词，推荐更匹配、更有近期流量机会的 tag。</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DemoAssetShelf({ title, assets, onPick }: { title: string; assets: DemoAsset[]; onPick: (asset: DemoAsset) => void }) {
  return (
    <div className="mt-5 rounded-2xl border border-black/5 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[14px] font-medium inline-flex items-center gap-1.5"><Sparkles size={14} className="text-[#ff2442]"/> {title}</div>
          <div className="text-[12px] text-ink-500 mt-1">选择一个内置素材，立刻尝试 AI 内容识别、合规预审与增量话题推荐。</div>
        </div>
        <span className="shrink-0 text-[11px] px-2 py-1 rounded-full bg-[#fff0f2] text-[#ff2442]">Demo Library</span>
      </div>
      <div className="mt-3 flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {assets.map(asset => (
          <button key={asset.id} onClick={() => onPick(asset)}
            className="shrink-0 w-[150px] rounded-xl border border-black/5 bg-[#fafafa] hover:bg-[#fff7f8] hover:border-[#ff2442]/20 transition text-left overflow-hidden">
            <img src={asset.image} alt={asset.title} className="w-full h-[110px] object-cover"/>
            <div className="p-2">
              <div className="text-[13px] font-medium truncate">{asset.title}</div>
              <div className="mt-1 text-[11px] text-[#ff2442]">{asset.categoryLabel}</div>
              <div className="mt-1 text-[11px] text-ink-500 line-clamp-2">{asset.labels.slice(0, 3).join(" / ")}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Tabs({ active, onSwitchMode }: { active: "video" | "image"; onSwitchMode?: (mode: "video" | "image") => void }) {
  const itemClass = (isActive: boolean) => isActive ? "font-semibold border-b-2 border-black pb-1" : "text-ink-500 hover:text-ink-900";
  return (
    <div className="flex items-center gap-6 text-[15px]">
      <button type="button" onClick={() => onSwitchMode?.("video")} className={itemClass(active === "video")}>上传视频</button>
      <button type="button" onClick={() => onSwitchMode?.("image")} className={itemClass(active === "image")}>上传图文</button>
      <span className="inline-flex items-center gap-1 text-ink-400 cursor-not-allowed">写长文 <em className="not-italic rounded-full bg-black/[.04] px-1.5 py-0.5 text-[10px] text-ink-500">尚未开通</em></span>
      <span className="inline-flex items-center gap-1 text-ink-400 cursor-not-allowed">发播客 <em className="not-italic rounded-full bg-black/[.04] px-1.5 py-0.5 text-[10px] text-ink-500">尚未开通</em></span>
      <span className="ml-auto text-[13px] text-ink-500">📁 草稿箱(2)</span>
    </div>
  );
}
function Field({ title, desc }: { title: string; desc: string }) {
  return (<div><div className="font-medium text-ink-900">{title}</div><div className="mt-1 leading-5">{desc}</div></div>);
}
