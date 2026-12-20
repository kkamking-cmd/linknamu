"use client";

import { useState } from "react";
import LinkCard from "@/components/LinkCard";
import type { LinkItem } from "@/data/profile";

type Counts = Record<string, number>;

const has = (counts: Counts, id: string) => Object.hasOwn(counts, id);

// 클릭 수는 늘기만 하므로, 늦게 도착한 응답이 더 작은 값으로 덮어쓰지 않도록 큰 값을 남깁니다.
function mergeMax(prev: Counts, next: Counts): Counts {
  const merged = { ...prev };
  for (const [id, n] of Object.entries(next)) merged[id] = Math.max(has(merged, id) ? merged[id] : 0, n);
  return merged;
}

type Props = {
  links: LinkItem[];
  /** 서버가 페이지와 함께 보낸 클릭 수. 아직 모르면 null 이고, 카드에는 "–"가 보입니다. */
  initialCounts: Counts | null;
};

export default function LinkList({ links, initialCounts }: Props) {
  const [counts, setCounts] = useState<Counts>(() => initialCounts ?? {});

  function handleClick(id: string) {
    // 숫자를 알 때만 화면에 바로 +1 합니다(모르는 숫자에 1을 더하면 틀린 값이 됩니다).
    // 서버 기록은 뒤에서 보냅니다(링크는 새 탭에서 그대로 열림).
    const known = has(counts, id);
    if (known) setCounts((prev) => ({ ...prev, [id]: prev[id] + 1 }));
    fetch(`/api/clicks/${encodeURIComponent(id)}`, { method: "POST", keepalive: true })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { count: number }) => setCounts((prev) => mergeMax(prev, { [id]: data.count })))
      .catch((err) => {
        console.error("클릭 수를 기록하지 못했습니다.", err);
        // 기록에 실패하면 화면에 미리 올린 1을 되돌립니다.
        if (known) setCounts((prev) => ({ ...prev, [id]: Math.max(0, prev[id] - 1) }));
      });
  }

  return (
    <ul className="mt-12 flex flex-col gap-4.5 sm:gap-5">
      {links.map((link) => (
        <li key={link.id}>
          <LinkCard
            link={link}
            count={has(counts, link.id) ? counts[link.id] : null}
            onClick={() => handleClick(link.id)}
          />
        </li>
      ))}
    </ul>
  );
}
