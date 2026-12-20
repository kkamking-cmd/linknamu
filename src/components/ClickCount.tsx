"use client";

import { use } from "react";

type Counts = Record<string, number>;

type BadgeProps = {
  /** 보여 줄 클릭 수. 모르면 null — "0회"로 잘못 보이지 않게 "–"를 표시합니다. */
  count: number | null;
  /** 서버에서 숫자가 아직 오는 중이면 true */
  loading?: boolean;
};

/** 카드 오른쪽 끝의 작은 클릭 수 표시. 누름은 카드(링크)가 받도록 pointer-events 를 끕니다. */
export function CountBadge({ count, loading = false }: BadgeProps) {
  const label = loading ? "클릭 수 불러오는 중" : count === null ? "클릭 수 정보 없음" : `클릭 ${count}회`;
  return (
    <span
      aria-label={label}
      className="pointer-events-none absolute top-1/2 right-6 -translate-y-1/2 text-xs font-medium text-ink-muted tabular-nums"
    >
      {count === null ? "–" : `${count}회`}
    </span>
  );
}

type Props = {
  /** 서버가 페이지와 함께 이어서 보내는 클릭 수(실패·시간 초과면 null) */
  countsPromise: Promise<Counts | null>;
  id: string;
  /** 이 브라우저에서 보낸 클릭 기록 요청의 응답 중 가장 큰 값 */
  confirmed: number | undefined;
  /** 응답을 기다리는 클릭 수(숫자를 알 때만 화면에 미리 더함) */
  pending: number;
};

export default function ClickCount({ countsPromise, id, confirmed, pending }: Props) {
  const counts = use(countsPromise);
  const fromServer = counts !== null && Object.hasOwn(counts, id) ? counts[id] : undefined;
  // 클릭 수는 늘기만 하므로, 서버가 읽은 값과 클릭 응답 중 큰 값을 씁니다. 둘 다 모르면 "–".
  const known = fromServer !== undefined || confirmed !== undefined;
  const count = known ? Math.max(fromServer ?? 0, confirmed ?? 0) + pending : null;
  return <CountBadge count={count} />;
}
