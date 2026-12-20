// 클릭 수를 서버에서 읽어 링크 목록과 함께 보냅니다(페이지 HTML 스트림에 이어서 실려 감).
// 브라우저가 자바스크립트를 다 실행한 뒤 따로 물어보지 않아도 되어, 구형 폰에서 숫자가 더 빨리 보입니다.
import { connection } from "next/server";
import LinkList from "@/components/LinkList";
import type { LinkItem } from "@/data/profile";
import { getClickCounts } from "@/lib/clicks";

// DB가 이 시간 안에 답하지 않으면 숫자 없이("–") 마무리합니다.
// (드라이버 기본 대기 30초 동안 페이지 로딩이 매달리지 않게 하는 한도)
const COUNTS_TIMEOUT_MS = 3000;

async function readCounts(ids: string[]): Promise<Record<string, number> | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${COUNTS_TIMEOUT_MS}ms 안에 응답이 없습니다.`)), COUNTS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([getClickCounts(ids), timeout]);
  } catch (err) {
    console.error("[clicks] 클릭 수 조회 실패", err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function LinkListWithCounts({ links }: { links: LinkItem[] }) {
  await connection(); // 빌드 때 미리 만들지 않고, 요청마다 DB에서 읽습니다.
  const counts = await readCounts(links.map((link) => link.id));
  return <LinkList links={links} initialCounts={counts} />;
}
