"use client";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import {
  Plus, ChevronUp, Home, FileText, BarChart3, Calendar, Lightbulb, GraduationCap, BookOpen,
  Video, Image as ImageIcon, PenLine, Headphones, X, Sparkles
} from "lucide-react";

export type PublishMode = null | "video" | "image" | "longtext" | "podcast";

const MENU = [
  { icon: Home,         label: "首页" },
  { icon: FileText,     label: "笔记管理" },
  { icon: BarChart3,    label: "数据看板", children: ["账号概览", "内容分析", "粉丝数据"] },
  { icon: Calendar,     label: "活动中心" },
  { icon: Lightbulb,    label: "笔记灵感" },
  { icon: GraduationCap,label: "创作学院" },
  { icon: BookOpen,     label: "创作百科" }
];

export default function Sidebar({ active, mode, onSelectMode, onHome }:
  { active: string; mode: PublishMode; onSelectMode: (m: PublishMode) => void; onHome?: () => void }) {
  const [open, setOpen] = useState(true);
  const [showPromo, setShowPromo] = useState(true);

  return (
    <aside className="w-[200px] shrink-0 border-r border-black/5 bg-white min-h-[calc(100vh-56px)] px-3 py-4">
      <div className="relative">
        <button onClick={() => setOpen(v => !v)}
          className="w-full inline-flex items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-[#ff2442] text-white font-medium shadow-sm hover:brightness-105">
          <span className="inline-flex items-center gap-2"><Plus size={16}/> 发布笔记</span>
          <ChevronUp size={16} className={`transition ${open ? "" : "rotate-180"}`}/>
        </button>
        <AnimatePresence>
          {showPromo && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              className="absolute -top-2 left-[118px] z-20 w-[218px] rounded-2xl border border-[#ff2442]/15 bg-white shadow-[0_12px_32px_rgba(255,36,66,0.18)] p-3"
            >
              <button onClick={(e) => { e.stopPropagation(); setShowPromo(false); }}
                className="absolute right-2 top-2 text-ink-400 hover:text-ink-700" aria-label="关闭提示">
                <X size={12}/>
              </button>
              <div className="flex items-start gap-2 pr-4">
                <span className="mt-0.5 grid h-6 w-6 place-items-center rounded-full bg-[#fff0f2] text-[#ff2442]"><Sparkles size={13}/></span>
                <div>
                  <div className="text-[12px] font-medium text-ink-900 leading-5">限时免费体验 AI 创作者辅助工具 Pro</div>
                  <div className="mt-0.5 text-[11px] text-ink-500 leading-4">发布前合规护航 + 热度话题推荐，帮你从降低风险到提升曝光。</div>
                </div>
              </div>
              <div className="absolute left-[-6px] top-5 h-3 w-3 rotate-45 border-l border-b border-[#ff2442]/15 bg-white"/>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="mt-2 xhs-card p-1 shadow-sm">
              <DropdownItem icon={<Video size={14}/>}      label="上传视频"  active={mode === "video"}    onClick={() => onSelectMode("video")}/>
              <DropdownItem icon={<ImageIcon size={14}/>}  label="上传图文"  active={mode === "image"}    onClick={() => onSelectMode("image")}/>
              <DropdownItem icon={<PenLine size={14}/>}    label="写长文"    disabled/>
              <DropdownItem icon={<Headphones size={14}/>} label="发播客"    disabled/>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav className="mt-4">
        {MENU.map((m, i) => (
          <div key={i}>
            <button
              type="button"
              onClick={() => { if (m.label === "首页") onHome?.(); }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[14px] cursor-pointer text-left
              ${active === m.label ? "bg-black/[.05] font-medium" : "hover:bg-black/[.03] text-ink-700"}`}>
              <m.icon size={16} className="text-ink-700"/> {m.label}
            </button>
            {m.children && (
              <div className="ml-7 mt-1 mb-1 space-y-0.5">
                {m.children.map((c) => (
                  <div key={c} className="px-3 py-1.5 text-[13px] text-ink-500 hover:text-ink-900 cursor-pointer">{c}</div>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>

      <div className="absolute bottom-4 left-4 text-xs text-ink-500 hidden lg:block">≡ 收起侧边栏</div>
    </aside>
  );
}

function DropdownItem({ icon, label, onClick, active, disabled }:
  { icon: React.ReactNode; label: string; onClick?: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[14px] text-left
        ${disabled ? "text-ink-500 cursor-not-allowed opacity-50" :
          active ? "bg-[#fff0f2] text-[#ff2442] font-medium" : "hover:bg-black/[.04]"}`}>
      {icon}<span className="flex-1">{label}</span>{disabled && <span className="rounded-full bg-black/[.04] px-1.5 py-0.5 text-[10px] text-ink-500">尚未开通</span>}
    </button>
  );
}
