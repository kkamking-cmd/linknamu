"use client";

import { Suspense, useState } from "react";
import ClickCount, { CountBadge } from "@/components/ClickCount";
import LinkCard from "@/components/LinkCard";
import type { LinkItem } from "@/data/profile";

type Counts = Record<string, number>;

const get = (counts: Counts, id: string) => (Object.hasOwn(counts, id) ? counts[id] : undefined);

type Props = {
  links: LinkItem[];
  /** 서버가 페이지와 함께 이어서 보내는 클릭 수(실패·시간 초과면 null) */
  countsPromise: Promise<Counts | null>;
};

export default function LinkList({ links, countsPromise }: Props) {
  // 카드는 숫자를 기다리지 않고 바로 눌리게 두고, 숫자 칸만 서버 값이 오는 대로 채웁니다.
  const [confirmed, setConfirmed] = useState<Counts>({});
  const [pending, setPending] = useState<Counts>({});

  function handleClick(id: string) {
    // 화면에는 응답 전에 +1 해 두고(숫자를 알 때만 보임), 서버 기록은 뒤에서 보냅니다(링크는 새 탭에서 그대로 열림).
    setPending((prev) => ({ ...prev, [id]: (get(prev, id) ?? 0) + 1 }));
    const settle = () => setPending((prev) => ({ ...prev, [id]: Math.max(0, (get(prev, id) ?? 0) - 1) }));
    fetch(`/api/clicks/${encodeURIComponent(id)}`, { method: "POST", keepalive: true })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { count: number }) => {
        // 늦게 도착한 응답이 더 작은 값으로 덮어쓰지 않도록 큰 값을 남깁니다.
        setConfirmed((prev) => ({ ...prev, [id]: Math.max(get(prev, id) ?? 0, data.count) }));
        settle();
      })
      .catch((err) => {
        console.error("클릭 수를 기록하지 못했습니다.", err);
        settle(); // 실패하면 미리 올린 1을 되돌립니다.
      });
  }

  return (
    <ul className="mt-12 flex flex-col gap-4.5 sm:gap-5">
      {links.map((link) => (
        <li key={link.id}>
          <LinkCard link={link} onClick={() => handleClick(link.id)}>
            <Suspense fallback={<CountBadge count={null} loading />}>
              <ClickCount
                countsPromise={countsPromise}
                id={link.id}
                confirmed={get(confirmed, link.id)}
                pending={get(pending, link.id) ?? 0}
              />
            </Suspense>
          </LinkCard>
        </li>
      ))}
    </ul>
  );
}
