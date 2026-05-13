"use client";
import { ChevronDown } from "lucide-react";

export default function TopBar({ onHome }: { onHome?: () => void }) {
  return (
    <header className="h-14 border-b border-black/5 bg-white sticky top-0 z-30">
      <div className="h-full px-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onHome}
          className="flex items-center gap-3 rounded-xl pr-3 -ml-1 p-1 hover:bg-black/[.03] transition text-left"
          aria-label="返回创作服务平台首页"
        >
          <div className="px-2 py-1 rounded-md bg-[#ff2442] text-white text-[13px] font-semibold tracking-wide">小红书</div>
          <span className="text-[15px] text-ink-900 font-medium">创作服务平台</span>
        </button>
        <div className="flex items-center gap-2 cursor-pointer">
          <img src="https://i.pravatar.cc/40?u=momo" alt="" width={28} height={28} className="rounded-full"/>
          <span className="text-sm">momo</span>
          <ChevronDown size={14} className="text-ink-500"/>
        </div>
      </div>
    </header>
  );
}
