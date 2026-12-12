import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "川大导师速查 | 离线候选工作台",
  description:
    "在本机筛选研究方向，跨学院比较候选，导出 Markdown 核对表。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
