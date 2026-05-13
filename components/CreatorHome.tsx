"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, TrendingUp, Sparkles, ChevronDown, Video, Image as ImageIcon, Zap, Eye } from "lucide-react";

export default function CreatorHome({ onPublish }: { onPublish: (mode: "video" | "image") => void }) {
  return (
    <div className="space-y-4">
      {/* 顶部账号卡 */}
      <div className="xhs-card p-5 flex items-center gap-5">
        <img src="https://i.pravatar.cc/96?u=momo" alt="" className="w-16 h-16 rounded-full"/>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <div className="text-[17px] font-semibold">momo</div>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">账号状态正常</span>
          </div>
          <div className="mt-1 text-[13px] text-ink-500">小红书号: 827364195 · 这个人很懒，什么都没留下</div>
          <div className="mt-2 text-[13px] flex gap-5 text-ink-700">
            <span><b>967</b> 关注数</span><span><b>398</b> 粉丝数</span><span><b>1657</b> 获赞与收藏</span>
          </div>
        </div>
      </div>

      {/* 新的创作 */}
      <div className="xhs-card p-5">
        <div className="flex items-center justify-between">
          <div className="text-[15px] font-medium">新的创作</div>
          <div className="text-[12px] text-ink-500">草稿箱中有未发布的作品 · <span className="text-[#ff2442]">编辑最新笔记 ›</span></div>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <NewCard tone="amber"  title="发布图文笔记" desc="支持图片格式 png、jpg、jpeg" onClick={() => onPublish("image")}/>
          <NewCard tone="blue"   title="发布视频笔记" desc="支持视频格式 mp4、mov"        onClick={() => onPublish("video")}/>
          <NewCard tone="rose"   title="去开播"       desc="使用直播助手开播"             disabled/>
        </div>
      </div>

      {/* 数据总览（静态展示，保持平台感） */}
      <div className="xhs-card p-5">
        <div className="flex items-center gap-4 text-[14px]">
          <span className="font-medium border-b-2 border-black pb-1">笔记数据总览</span>
          <span className="text-ink-500">直播数据总览</span>
          <span className="ml-auto text-[12px] text-ink-500">查看详情 ›</span>
        </div>
        <div className="mt-4 text-[12px] text-ink-500">统计周期 05-05 至 05-11 · <span className="bg-black/[.05] px-2 py-0.5 rounded">近7日</span> 近30日</div>
        <div className="mt-4 grid grid-cols-3 md:grid-cols-6 gap-4">
          {[
            ["曝光数", "663", "-42%"], ["观看数", "71", "-45%"], ["点赞数", "2", "-77%"],
            ["评论数", "0", "-"],      ["净涨粉", "-1", "-"],    ["新增关注", "0", "-"]
          ].map(([k, v, d]) => (
            <div key={k}>
              <div className="text-[12px] text-ink-500">{k}</div>
              <div className="text-[22px] font-semibold mt-0.5">{v}</div>
              <div className={`text-[11px] mt-0.5 ${d.startsWith("-") && d !== "-" ? "text-emerald-600" : "text-ink-500"}`}>环比 {d}</div>
            </div>
          ))}
        </div>
      </div>

      <AICopilotPromo onPublish={onPublish}/>
    </div>
  );
}

function AICopilotPromo({ onPublish }: { onPublish: (mode: "video" | "image") => void }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-black/5 bg-white shadow-sm">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,.035)_1px,transparent_1px)] bg-[size:28px_28px] opacity-60"/>
      <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#ff2442]/15 blur-3xl"/>
      <div className="absolute right-16 bottom-8 h-40 w-40 rounded-full bg-emerald-200/25 blur-3xl"/>
      <div className="relative p-7 md:p-9">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#ff2442]/10 bg-white/80 px-3 py-1 text-[12px] text-ink-700 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ff2442]"/> AI-native · 发布前全链路提效
        </div>
        <div className="mt-5 grid lg:grid-cols-[1.1fr_.9fr] gap-8 items-center">
          <div>
            <h2 className="text-[34px] md:text-[42px] font-semibold leading-tight tracking-[-0.04em] text-ink-900">
              发布前 10 秒，<br/>让 AI 同时帮你<span className="text-[#ff2442]">避开限流</span>、抓住流量。
            </h2>
            <p className="mt-4 max-w-[640px] text-[15px] leading-7 text-ink-500">
              RED Copilot Pro · 小红书 AI 创作者助手已嵌入发布流程：从合规预审到增量话题推荐，让每篇笔记从「能安全上线」到「更容易被看见」。
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="relative">
                <button onClick={() => setOpen(v => !v)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#ff2442] px-5 py-3 text-sm font-medium text-white shadow-[0_14px_32px_rgba(255,36,66,.22)] hover:brightness-105">
                  立即试用 <ChevronDown size={15} className={`transition ${open ? "rotate-180" : ""}`}/>
                </button>
                <AnimatePresence>
                  {open && (
                    <motion.div initial={{ opacity: 0, y: 8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98 }}
                      className="absolute left-0 top-[48px] z-20 w-[190px] rounded-2xl border border-black/5 bg-white p-1 shadow-xl">
                      <PromoOption icon={<Video size={15}/>} title="上传视频" desc="识别口播字幕 + 推荐话题" onClick={() => onPublish("video")}/>
                      <PromoOption icon={<ImageIcon size={15}/>} title="上传图文" desc="识别图片内容 + 推荐话题" onClick={() => onPublish("image")}/>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>
          </div>

          <div className="grid gap-3">
            <FeatureCard icon={<ShieldCheck size={18}/>} title="合规预审：守住发布底线" desc="发布前自动扫描标题、正文与视频口播字幕，提前发现可能造成限流、拦截或反复修改的风险。" badge="安全上线"/>
            <FeatureCard icon={<TrendingUp size={18}/>} title="增量话题推荐：拉高曝光上限" desc="结合素材垂类、内容语义与动态 7 日榜单，推荐更匹配、更有近期流量机会的 tag。" badge="提升曝光"/>
            <FeatureCard icon={<Sparkles size={18}/>} title="全链路提效" desc="从合规底线到曝光上限，帮助创作者在发布前更高效地完成内容优化，并更好地与社区互动。" badge="从低到高"/>
          </div>
        </div>

        <div className="mt-7 grid md:grid-cols-3 gap-3">
          <MetricCard icon={<Eye size={15}/>} title="发布安全分" value="0–100 分" desc="直观呈现当前内容的发布安全级别"/>
          <MetricCard icon={<Zap size={15}/>} title="话题增长池" value="动态 7 日榜单" desc="优先推荐近期活跃而非只看总浏览"/>
          <MetricCard icon={<Sparkles size={15}/>} title="内容识别" value="图文 / 视频" desc="基于素材垂类匹配更适合的标签和修改建议"/>
        </div>
      </div>
    </section>
  );
}

function PromoOption({ icon, title, desc, onClick }: { icon: React.ReactNode; title: string; desc: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl px-3 py-2 text-left hover:bg-[#fff0f2] transition">
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink-900">{icon}{title}</div>
      <div className="mt-0.5 pl-6 text-[11px] text-ink-500">{desc}</div>
    </button>
  );
}

function FeatureCard({ icon, title, desc, badge }: { icon: React.ReactNode; title: string; desc: string; badge: string }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white/80 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fff0f2] text-[#ff2442]">{icon}</span>
        <span className="rounded-full bg-black/[.04] px-2 py-1 text-[11px] text-ink-500">{badge}</span>
      </div>
      <div className="mt-3 text-[14px] font-semibold text-ink-900">{title}</div>
      <div className="mt-1.5 text-[12px] leading-5 text-ink-500">{desc}</div>
    </div>
  );
}

function MetricCard({ icon, title, value, desc }: { icon: React.ReactNode; title: string; value: string; desc: string }) {
  return (
    <div className="rounded-2xl bg-white/75 border border-black/5 p-4 shadow-sm">
      <div className="flex items-center gap-2 text-[12px] text-ink-500">{icon}{title}</div>
      <div className="mt-2 text-[22px] font-semibold text-ink-900">{value}</div>
      <div className="mt-1 text-[11px] text-ink-500">{desc}</div>
    </div>
  );
}

function NewCard({ tone, title, desc, onClick, disabled }:
  { tone: "amber" | "blue" | "rose"; title: string; desc: string; onClick?: () => void; disabled?: boolean }) {
  const bg = tone === "amber" ? "bg-[#fff6ec]" : tone === "blue" ? "bg-[#eaf3ff]" : "bg-[#ffeef0]";
  return (
    <button onClick={onClick} disabled={disabled}
      className={`text-left rounded-2xl p-4 transition ${bg} ${disabled ? "opacity-60 cursor-not-allowed" : "hover:brightness-95"}`}>
      <div className="text-[15px] font-medium">{title}</div>
      <div className="text-[12px] text-ink-500 mt-1">{desc}</div>
    </button>
  );
}
