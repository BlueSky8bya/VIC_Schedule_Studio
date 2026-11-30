import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// 늦게 불러오는 부품은 제 스타일 파일을 달고 오지 않는다(components/lazy-styles.ts).
// 달고 오면 그 부품이 처음 뜨는 순간, 스타일이 내려올 때까지 화면 갱신 전체가 붙잡힌다 — 방금 누른 버튼도 안 바뀐다
// (2026-11-30 실측: 그림판에서 도구를 바꾼 직후 그은 획이 이전 도구로 그려졌다).
// 빌드 결과로 본다: '늦게 불러오는 묶음'이 요구하는 스타일 파일은 전부 그 화면의 첫 화면 스타일에 이미 들어 있어야 한다.
// 새 화면(경로)을 만들면 표에 한 줄.
const ROUTES: { page: string; layouts: string[] }[] = [
  { page: "/page", layouts: ["/layout"] },
  { page: "/onair/page", layouts: ["/layout"] },
  { page: "/(studio)/studio/(home)/page", layouts: ["/layout", "/(studio)/layout"] },
  { page: "/(studio)/studio/calendar/[year]/[month]/page", layouts: ["/layout", "/(studio)/layout"] },
  { page: "/visual-fixture/studio/page", layouts: ["/layout"] },
  { page: "/visual-fixture/poster/page", layouts: ["/layout"] }
];

test("늦게 불러오는 부품의 스타일은 첫 화면 스타일에 이미 실려 있다", () => {
  const read = (name: string) => JSON.parse(readFileSync(join(process.cwd(), ".next", name), "utf8"));
  const pages = read("app-build-manifest.json").pages as Record<string, string[]>;
  const loadable = read("react-loadable-manifest.json") as Record<string, { files: string[] }>;
  const lazy = new Map<string, string>();
  for (const [from, entry] of Object.entries(loadable)) for (const f of entry.files) if (f.endsWith(".css")) lazy.set(f, from);
  expect(lazy.size, "늦게 불러오는 묶음이 하나도 없으면 빈 검사다").toBeGreaterThan(0);
  const late: string[] = [];
  for (const r of ROUTES) {
    expect(pages[r.page], `${r.page} 경로가 빌드에 있어야 한다`).toBeTruthy();
    const first = new Set([r.page, ...r.layouts].flatMap((k) => pages[k] ?? []).filter((f) => f.endsWith(".css")));
    for (const [file, from] of lazy) if (!first.has(file)) late.push(`${r.page}: ${file} ← ${from.split("\\").join("/")}`);
  }
  expect(late, `늦게 오는 스타일 파일이 있다 — 그 CSS를 components/lazy-styles.ts에 더한다\n${late.join("\n")}`).toEqual([]);
});
