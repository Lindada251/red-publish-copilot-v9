import "./globals.css";
export const metadata = {
  title: "小红书 · 创作服务平台",
  description: "RED Publish Copilot 嵌入版"
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
