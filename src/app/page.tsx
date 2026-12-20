import { Suspense } from "react";
import LinkList from "@/components/LinkList";
import LinkListWithCounts from "@/components/LinkListWithCounts";
import ProfileHeader from "@/components/ProfileHeader";
import { links, profile } from "@/data/profile";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col px-7 pt-20 pb-16 sm:px-8 sm:pt-28">
      <ProfileHeader profile={profile} />
      {/* 화면은 바로 보여 주고, 클릭 수는 서버가 DB에서 읽는 대로 이어서 보냅니다(그 전에는 "–"). */}
      <Suspense fallback={<LinkList links={links} initialCounts={null} />}>
        <LinkListWithCounts links={links} />
      </Suspense>
    </main>
  );
}
