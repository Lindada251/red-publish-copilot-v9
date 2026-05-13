"use client";
import { useState } from "react";
import TopBar from "@/components/TopBar";
import Sidebar, { PublishMode } from "@/components/Sidebar";
import CreatorHome from "@/components/CreatorHome";
import UploadVideo, { UploadImage } from "@/components/UploadVideo";
import NoteEditor from "@/components/NoteEditor";
import type { VisualInsight } from "@/lib/visualClassifier";

type Media =
  | { kind: "video"; file: File; url: string; visual?: VisualInsight }
  | { kind: "image"; files: File[]; urls: string[]; visual?: VisualInsight }
  | null;

export default function Page() {
  const [mode, setMode] = useState<PublishMode>(null);
  const [media, setMedia] = useState<Media>(null);

  const reset = () => { setMedia(null); setMode(null); };
  const selectMode = (m: PublishMode) => { setMode(m); setMedia(null); };

  // 发布流程中不高亮「笔记管理」，避免误以为仍停留在管理页；仅首页态高亮首页。
  const active = !mode && !media ? "首页" : "";

  return (
    <main className="min-h-screen">
      <TopBar onHome={reset}/>
      <div className="flex">
        <Sidebar active={active} mode={mode} onSelectMode={selectMode} onHome={reset}/>
        <div className="flex-1 p-6 max-w-[1280px]">
          {!mode && !media && (
            <CreatorHome onPublish={(m) => setMode(m)}/>
          )}
          {mode === "video" && !media && (
            <UploadVideo onSwitchMode={selectMode} onUploaded={(file, url, visual) => setMedia({ kind: "video", file, url, visual })}/>
          )}
          {mode === "image" && !media && (
            <UploadImage onSwitchMode={selectMode} onUploaded={(files, urls, visual) => setMedia({ kind: "image", files, urls, visual })}/>
          )}
          {media && (
            <NoteEditor media={media} onExit={reset}/>
          )}
        </div>
      </div>
    </main>
  );
}
