# 구형 폰 성능 최적화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 링크나무 페이지를 구형 폰(Galaxy Note20, Android 13)에서 더 빨리 뜨게 하고, push마다 구형 폰 조건 속도 검사로 그 상태를 지킨다.

**Architecture:** Pretendard를 npm 패키지에서 번들해 같은 출처로 제공하고, backdrop-filter는 색 보정으로 대신한다. 클릭 수는 Suspense 안의 서버 컴포넌트가 요청 시점에 읽어 HTML 스트림에 싣는다(Partial Prerender). Lighthouse CI가 GitHub Actions에서 속도 기준을 검사한다.

**Tech Stack:** Next.js 16.4.6(App Router, cacheComponents), React 19.3, Tailwind CSS 4.3, mongodb 7, pretendard 1.3.9, @lhci/cli 0.18.0

**Spec:** docs/superpowers/specs/2026-12-20-old-phone-performance-design.md

## Global Constraints
- TypeScript. 컴포넌트는 `src/components/` 아래에 둔다.
- `npm run build`는 MONGODB_URI 없이 성공해야 한다.
- 클릭 수를 모를 때는 "–"(U+2013)만 보인다. 모르는 값을 "0회"로 보이지 않는다.
- 색 값: `--glass: rgb(255 252 245 / 0.42)`, `--glass-hover: rgb(255 254 250 / 0.62)`.
- 클릭 수 대기 한도: `COUNTS_TIMEOUT_MS = 3000`.
- 속도 기준(모두 error): `categories:performance` minScore 0.85, `largest-contentful-paint` ≤ 2500, `cumulative-layout-shift` ≤ 0.1, `total-blocking-time` ≤ 600, `resource-summary:script:size` ≤ 200000, `resource-summary:third-party:count` ≤ 0.
- `.env*`, `.lighthouseci/`는 커밋하지 않는다.

## Review Focus
1. DB가 응답하지 않음(Atlas 장애, 콜드스타트 지연): 페이지 스트림이 30초(드라이버 기본 대기) 동안 매달리면 안 된다. 3초 뒤 "–"로 마감한다. → Task 3 케이스 f
2. DB에 기록이 없는 링크(새로 추가한 링크): "–"가 아니라 "0회". → Task 3 케이스 a
3. 클릭 기록 실패: 미리 올린 +1을 되돌린다. → Task 3 케이스 c
4. 숫자를 모르는 상태에서 클릭: +1을 미리 올리지 않고, 응답이 오면 그 숫자를, 실패하면 "–"를 유지한다. → Task 3 케이스 e
5. 자바스크립트가 돌지 않는 환경: 링크는 그대로 열린다. → Task 3 케이스 d

---

### Task 1: Pretendard를 같은 출처에서 제공

**Files:**
- Modify: `package.json`, `package-lock.json`, `src/app/layout.tsx`

- [ ] **Step 1: 실패 확인** — `npm run build` 후 `npx next start -p 3100`을 띄우고 `curl -s localhost:3100/ | grep -c "cdn.jsdelivr.net"` → 지금은 1 이상(실패).
- [ ] **Step 2:** `npm install --save-exact pretendard@1.3.9`
- [ ] **Step 3:** `src/app/layout.tsx` — `./globals.css` 위에 `import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";`를 넣고, `PRETENDARD_CSS` 상수와 `<head>` 블록(preconnect, stylesheet)을 지운다. 이유를 한 줄 주석으로 남긴다.
- [ ] **Step 4: 통과 확인** — 다시 빌드·실행 후 같은 curl 결과 0, `ls .next/static/media/PretendardVariable.subset.*.woff2 | wc -l` → 92.
- [ ] **Step 5:** 커밋 `perf: Pretendard 글꼴을 사이트에서 직접 제공`

### Task 2: 유리 흐림 효과 제거, 색 보정, 프로필 사진 설정

**Files:**
- Modify: `src/components/LinkCard.tsx`, `src/components/ProfileHeader.tsx`, `src/app/globals.css`

- [ ] **Step 1: 기준 색 확보** — 현재 코드 서버(before)와 작업 트리 서버(after)를 같은 Galaxy S9+ 화면(deviceScaleFactor 1)으로 캡처해 카드 3개 안쪽 평균색을 비교하는 Playwright 스크립트를 준비한다(스크래치패드 `tools/cards.js`).
- [ ] **Step 2:** LinkCard에서 ` backdrop-blur-xl backdrop-saturate-150`, ProfileHeader에서 ` backdrop-blur-md`를 지운다. globals.css의 `--glass`, `--glass-hover`를 Global Constraints 값으로 바꾼다. ProfileHeader의 `priority`를 `loading="eager"`와 `fetchPriority="high"`로 바꾼다.
- [ ] **Step 3: 통과 확인** — `grep -rn backdrop src/` 결과 없음, 빌드 CSS에서 `grep -c backdrop-filter` → 0, 카드 3개 평균색 차이가 채널당 3 이하.
- [ ] **Step 4:** 커밋 `perf: 유리 흐림 효과를 색 보정으로 대체`

### Task 3: 클릭 수를 HTML 스트림에 실어 보내기

**Files:**
- Create: `src/components/LinkListWithCounts.tsx`
- Modify: `src/components/LinkList.tsx`, `src/components/LinkCard.tsx`, `src/app/page.tsx`
- Test: 스크래치패드 `tools/e2e-counts.js`(Playwright, 로컬 MongoDB 컨테이너 `lk-mongo` 사용)

**Interfaces:**
- `LinkList({ links, initialCounts }: { links: LinkItem[]; initialCounts: Record<string, number> | null })` — "use client". 페이지 열릴 때의 GET 요청(useEffect)은 없앤다.
- `LinkCard`의 `count: number | null` — null이면 "–", aria-label "클릭 수 불러오는 중".
- `LinkListWithCounts({ links }: { links: LinkItem[] })` — async 서버 컴포넌트. `await connection()` 후 `getClickCounts`를 `COUNTS_TIMEOUT_MS`와 경쟁시켜, 실패·시간 초과면 로그를 남기고 `initialCounts={null}`.
- `page.tsx`: `<Suspense fallback={<LinkList links={links} initialCounts={null} />}><LinkListWithCounts links={links} /></Suspense>`
- 클릭 동작: 숫자를 알면 즉시 +1 → POST → 응답과 큰 값 병합(mergeMax), 실패하면 -1. 숫자를 모르면 미리 올리지 않고 응답 숫자를 넣는다.

- [ ] **Step 1: 실패하는 테스트 작성** — `e2e-counts.js` 케이스:
  - a. DB에 `{github:12, linkedin:5}`만 넣고(blog 없음) 받은 HTML 원문에 "12회", "5회", "0회"와 대기 표시 "–"가 있다.
  - b. GitHub 카드를 누르면 "13회"가 보이고 DB 값이 13이 된다.
  - c. `POST /api/clicks/github`를 막고 누르면 잠깐 "14회" 후 "13회"로 돌아온다.
  - d. 자바스크립트를 끈 상태에서도 카드 3개의 href가 `src/data/profile.ts` 주소와 같다.
  - e. MONGODB_URI 없이 띄운 서버(포트 3103): 응답 200, "–"가 있고 "0회"는 없다. 눌러도 "–" 유지.
  - f. `docker pause lk-mongo` 상태(서버 재시작 후 첫 요청): 응답 완료까지 5초 미만, 최종 HTML에 "–".
- [ ] **Step 2: 실패 확인** — 현재 코드에 대해 실행 → 케이스 a가 실패("0회"만 있음).
- [ ] **Step 3:** 위 Interfaces대로 구현한다.
- [ ] **Step 4: 통과 확인** — `npm run build` 경로 표에 `◐ /`, `e2e-counts.js` 모든 케이스 통과.
- [ ] **Step 5:** 커밋 `perf: 클릭 수를 페이지와 함께 스트리밍`

### Task 4: 구형 폰 속도 검사 자동화

**Files:**
- Create: `lighthouserc.json`, `.github/workflows/lighthouse.yml`
- Modify: `.gitignore`(`.lighthouseci/` 추가), `README.md`(속도 검사 안내 2~4줄)

- `lighthouserc.json`: collect — `startServerCommand: "npm run start"`, `startServerReadyPattern: "Ready"`, url `http://localhost:3000/`, `numberOfRuns: 3`, `settings.chromeFlags: "--no-sandbox"`. assert — Global Constraints 기준 6개. upload — `target: "filesystem"`, `outputDir: ".lighthouseci/reports"`.
- 워크플로: 이름 "구형 폰 속도 검사", `on: push`, `workflow_dispatch`. ubuntu-latest, timeout 15분. 단계: `actions/checkout@v7` → `actions/setup-node@v7`(node 22, npm 캐시) → `npm ci` → `npm run build` → `npx --yes @lhci/cli@0.18.0 autorun` → `actions/upload-artifact@v7`(`if: always()`, 이름 lighthouse-reports, 경로 `.lighthouseci/reports`).

- [ ] **Step 1: 통과 확인** — `env -u MONGODB_URI CHROME_PATH=/opt/pw-browsers/chromium npx --yes @lhci/cli@0.18.0 autorun` → 종료 코드 0.
- [ ] **Step 2: 실패 확인** — 스크립트 기준을 100000으로 낮춘 임시 설정으로 `lhci assert` → 종료 코드 1.
- [ ] **Step 3:** 커밋 `ci: push마다 구형 폰 조건 속도 검사`

### Task 5: 마무리 검증과 푸시

- [ ] `npm run lint` 오류 없음, `npm run build` 성공.
- [ ] 구형 폰 조건 측정(`tools/measure2.js`)으로 현재 코드 대비 FCP·클릭 수 표시 시점을 기록한다.
- [ ] 브랜치 `claude/brave-rubin-gzf9kl` 푸시 후 GitHub Actions 실행 결과가 success인지 `gh api`로 확인한다.
