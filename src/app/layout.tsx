import type { Metadata } from "next";
// Pretendard(가변 굵기, 동적 서브셋) — 화면에 쓰인 글자 묶음만 내려받습니다.
// 외부 CDN 대신 우리 사이트에서 직접 보내서, 첫 화면이 다른 서버 연결을 기다리지 않습니다.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "링크 나무",
  description: "내 모든 링크를 한 페이지에 모아 두고, 하나의 URL로 공유하는 서비스",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
