import { connection } from "next/server";
import LinkList from "@/components/LinkList";
import ProfileHeader from "@/components/ProfileHeader";
import { links, profile } from "@/data/profile";
import { getClickCountsOrNull } from "@/lib/clicks";

// DB가 이 시간 안에 답하지 않으면 클릭 수 없이("–") 마무리합니다.
const COUNTS_TIMEOUT_MS = 3000;

async function loadClickCounts() {
  await connection(); // 빌드 때 미리 만들지 않고, 요청마다 DB에서 읽습니다.
  return getClickCountsOrNull(
    links.map((link) => link.id),
    COUNTS_TIMEOUT_MS,
  );
}

export default function Home() {
  // 기다리지 않고 시작만 합니다. 카드는 바로 보이고 눌리며, 숫자만 도착하는 대로 채워집니다.
  const countsPromise = loadClickCounts();

  return (
    <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col px-7 pt-20 pb-16 sm:px-8 sm:pt-28">
      <ProfileHeader profile={profile} />
      <LinkList links={links} countsPromise={countsPromise} />
    </main>
  );
}
