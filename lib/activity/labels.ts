// 행동 기록의 target(버튼 id·라우트·패널 키)을 **코드를 모르는 사람이 읽을 수 있는 말**로 푼다.
//
// 이 화면을 보는 사람은 대부분 개발자가 아니다(관리자·매니저). `.stf-btn` 같은 값은 물론이고
// "마크업에서 유추한 이름" 같은 말도 통하지 않는다. 그래서 세 가지를 지킨다:
//   1) 이름은 **화면에 실제로 쓰인 문구**로 (코드 이름 broadcast-panel ✗ → '일정 그림판' ✓)
//   2) **어디에 있는 버튼인지(area)** 를 함께 준다 — 이름만으로는 찾아갈 수 없다
//   3) 기계용 id는 기본으로 숨긴다(개발자 전환 시에만 표시·복사에 포함)
//
// 사전에 없으면 이름을 지어내지 않는다. 대신 "아직 이름을 안 붙인 버튼"으로 표시하고
// 원래 값은 개발자 모드/복사본에만 남긴다.

import { FONT_OPTIONS } from "@/lib/ui/font-prefs";
import { COMPANION_PERSONALITY_NAMES } from "@/lib/ui/viewer-companion/preferences";

export type TargetLabel = {
  name: string;
  /** 어디에 있는 것인지 — 코드를 몰라도 찾아갈 수 있게. */
  area?: string;
  /** 한 줄 부연(무슨 버튼인지, 합쳐진 값인지). */
  hint?: string;
  /** true면 아직 이름을 안 붙인 것 — 화면에서 그렇게 안내한다. */
  unnamed?: boolean;
  /** 값 고르개(세그먼트·칩·드롭다운)의 값 이름. 전역 이름(OPTION_NAME)과 다르게 부를 때만 쓴다. */
  opts?: Record<string, string>;
  /** true면 이미 철수한 기능 — 기록만 남는다. '적게 쓰인 기능'은 없앨 후보를 찾는 화면이라
   *  이미 없앤 것이 후보 사이에 끼면 목록이 거짓말을 한다(따로 갈라 보여준다). */
  retired?: boolean;
};

// ── 이미 철수한 기능들(2026-08-27) — 여기 한 곳에서만 관리한다 ──
//  · ADR-0009 Superseded: 월드컵/축구 시뮬 전부 삭제
//  · ADR-0014: 편집실 비공개 레이어 UI 철수(보기 토글·공개 범위 피커·경고 띠)
//  · ADR-0015: 달력 꾸미기(스티커)·작업자 역할 철수
// 기록 보존이 90일이라 당분간 집계에 계속 나타난다. 사전 항목 자체는 지우지 않는다 —
// 지우면 옛 기록이 '이름 미등록'으로 떨어져 더 못 읽게 된다.
const RETIRED_TARGETS = new Set([
  "art-view-codex", "art-prompt-copy-1", "art-prompt-copy-2",
  // 2026-10-26 human removal: readable history, excluded from active candidates.
  "share-public-event", "detail-previous-event", "detail-next-event",
  // 2026-10-23: historical map actions stay readable, never unused-feature suggestions.
  "biome-move", "biome-map-pick", "biome-map-fold",
  "companion-radio-mood", // All moods now play; personality decides reaction.
  // 2026-09-19 점검 — 코드 어디서도 더는 기록되지 않는 값들(스캐너로 대조). 남겨 두면 '한 번도 안 쓴
  // 기능'처럼 후보 목록에 끼어 목록이 거짓말을 한다. 이름은 옛 기록을 읽기 위해 그대로 둔다.
  "agenda-legend-insights",
  "agenda-legend-search",
  // 2026-10-10 점검 — 코드에서 사라진 값: 다크 모드 스위치(→ '화면 모드' 세그먼트), 이용 기록 '지금 갱신', 잠금해제 즉시 만료
  "다크 모드 켜기/끄기",
  "dayvisit-refresh-now",
  "access-expire",
  // 기능은 살아 있고 **id만 바뀐** 것(지금은 'insight-change-passcode') — 위 renamed 무리와 같은 처리.
  "change-passcode",
  "역할 권한 보기", // 이전 모바일 설정 진입 ID; 현재 settings-open 경로로 대체됨.
  "decorate",
  "editor",
  "editor-save",
  "m-del",
  "m-io-today",
  "관심 일정만 보기",
  "달력 확대",
  "달력 축소",
  "달력 확대 초기화",
  "확대 초기화",
  // 꾸미기(스티커) — ADR-0015
  "sticker-duplicate",
  "sticker-delete",
  "sticker-duplicate-all",
  "sticker-delete-all",
  "sticker-lock",
  "sticker-italic",
  "sticker-highlight",
  "sticker-flip-x",
  "sticker-flip-y",
  "sticker-shadow",
  "sticker-front",
  "sticker-back",
  "sticker-add-text",
  "sticker-font-weight",
  "stf-btn",
  "stf-collapse",
  "emoji-chip",
  "shortcut-help-title",
  "back-to-decorate",
  "go-decorate",
  "decorate-preview",
  "실행 취소",
  "다시실행 (Ctrl+Y)",
  // 월드컵 — ADR-0009
  "wc-toggle",
  "wc-tac-btn",
  "wc-tac-chip",
  "io-worldcup",
  "day-wc-match",
  // 비공개 레이어 UI — ADR-0014 (비밀번호 변경은 최초공개 게이트용으로 살아 있다)
  "private-toggle",
  "private-warning-btn",
  "m-io-private",
  "scope-opt",
  // 작업자 역할 — ADR-0015
  "role-preview-worker",
  "role-preview-dual",
  // 매니저·멤버 관리 — ADR-0018(2026-09-04)
  "role-preview-manager",
  "manage-members",
  "mobile-open-members",
  "m-io-members",
  "modal:members",
  "member-role-toggle",
  "member-add",
  // 2026-09-04 철수: 휴식 넛지 · 차분한 편집실 토글 · 인사이트 새로고침 버튼 · 세션 로그 역할 칩
  "rest-nudge",
  "rest-nudge-ok",
  "rest-nudge-later",
  "studio-calm-toggle",
  "insights-refresh",
  "vlog-chip",
  // 2026-09-05 최신화 — 더 이상 찍히지 않는 id들. 기능이 사라졌거나(월드 날짜·관리 ▾ 드롭다운)
  // 이름이 바뀌었다(아래 renamed). 사전 항목은 지우지 않는다: 지우면 90일 치 옛 기록이
  // '이름 미등록'으로 떨어져 더 못 읽는다. 대신 후보 목록에서 빼 '기록만 남음' 칸으로 보낸다.
  "dev-world-day",
  "manage-menu",
  "manage-dd-trigger",
  "mobile-open-tags",
  "delete-event",
  "enter-preview",
  "go-today",
  "support-edit-open",
  "support-sheet-save",
  "support-sheet-cancel",
  "support-visit-link",
  "닫기",
  "이전",
  "다음"
]);
const RETIRED_ROUTES = new Set(["/studio/decorate", "/studio/private-layer"]);
/**
 * 2026-09-11 값별로 갈라진 고르개들(세그먼트·칩). 지금은 "<id>#<고른 값>"으로만 찍히므로
 * **값 없는 옛 줄**은 더 늘지 않는다 — 후보 목록에서 빼고 '기록만 남음' 칸으로 보낸다.
 * (드롭다운은 여기 없다: 트리거를 누른 것 자체가 '고르개를 열었다'로 계속 찍힌다.)
 */
const SPLIT_BASES = new Set([
  "ambient-mode-select",
  "ambient-toggle-viewer",
  "showcase-season",
  "showcase-band",
  "showcase-weather",
  "showcase-sky-event",
  "showcase-gfx"
]);
const RETIRED_SECTIONS = new Set(["decorate"]);

// 동적 조각이 든 화면 주소는 **하나의 화면**으로 접는다(2026-09-27 소유자: 적게 쓰인 기능에 /replay/2026-03-22,
// /replay/2026-04-13 …이 날짜마다 1건씩 흩어져 목록을 덮었다). 집계(query.ts)와 이름 풀기가 같은 함수를 쓴다.
export function canonRouteTarget(target: string): string {
  if (/^\/replay\/\d{4}-\d{2}-\d{2}(?:[/?#].*)?$/.test(target)) return "/replay/[date]";
  // 저장 단계(registeredActivityTarget)가 날짜를 떼고 "/replay"로 남긴다 — 같은 화면이다.
  if (target === "/replay") return "/replay/[date]";
  if (/^\/studio\/calendar\/\d{4}\/\d{1,2}(?:[/?#].*)?$/.test(target)) return "/studio/calendar";
  if (/^\/studio\/ambient-art\/[^/?#]+(?:[/?#].*)?$/.test(target)) return "/studio/ambient-art/[id]";
  return target;
}

const ROUTE: Record<string, TargetLabel> = {
  // '공개 포스터 열기'는 무슨 기능인지 안 읽혔다(2026-09-28 소유자) — 사용자 말로는 '공개 일정'.
  "/": { name: "공개 일정", area: "시청자 화면", hint: "시청자가 보는 첫 화면" },
  "/replay/[date]": { name: "다시보기 페이지", area: "시청자 화면", hint: "/replay/<날짜> — 날짜마다 다른 주소지만 한 화면" },
  "/studio/ambient-art/[id]": { name: "아트 보드 항목 화면", area: "편집실", hint: "/studio/ambient-art/<자리> (개발자)" },
  "/studio": { name: "편집실", area: "편집실", hint: "일정을 짜는 달력 화면" },
  "/studio/calendar": { name: "편집실(달 바로가기)", area: "편집실", hint: "북마크로 특정 달에 바로 들어온 경우" },
  "/studio/decorate": { name: "꾸미기 화면", area: "옛 화면", hint: "스티커·배경을 꾸미는 화면" },
  "/studio/private-layer": { name: "비공개 설정 화면", area: "옛 화면" },
  "/studio/tags": { name: "태그 관리 화면", area: "태그 편집" },
  "/studio/trusted-members": { name: "멤버 관리 화면", area: "옛 화면", hint: "옛 기록(기능 철수 2026-09-04)" },
  "/login": { name: "로그인 화면", area: "계정" },
  // 2026-10-10 — 살아 있는데 이름이 없어 '(이름미등록)'으로 보이던 화면들.
  "/onair": { name: "뱅송 미리보기", area: "시청자 화면", hint: "방송 화면(OBS) 그대로 보기 — 로그인 없이 열림" },
  "/studio/timelines": { name: "팬 타임라인 관리 화면", area: "편집실", hint: "설정 → 팬 타임라인 관리" },
  "/studio/search-dictionary": { name: "은어 사전 화면", area: "편집실", hint: "설정 → 은어 사전 초안(개발자)" },
  "/studio/ambient-art": { name: "아트 보드 화면", area: "편집실", hint: "설정 → 아트 보드(개발자)" },
  // 화면 검사용 고정 화면 — 실제 사용자 화면이 아니라 자동 검사(Playwright)가 여는 곳이다.
  // 사람 기록에 섞이면 "이 화면은 뭐지"가 되므로 그렇다고 이름에 적어 준다.
  "/visual-fixture/poster": {
    name: "화면 검사용 포스터",
    area: "자동 검사",
    hint: "자동 화면 검사가 여는 고정 화면(사람 방문 아님)"
  },
  "/visual-fixture/studio": {
    name: "화면 검사용 편집실",
    area: "자동 검사",
    hint: "자동 화면 검사가 여는 고정 화면(사람 방문 아님)"
  }
};

const SECTION: Record<string, TargetLabel> = {
  "broadcast-panel": { name: "일정 그림판", area: "편집실", hint: "전체화면 판서 도구를 켜둔 시간" },
  "modal:tags": { name: "태그 편집 창", area: "태그 편집", hint: "관리 ▾ → 태그 편집" },
  "modal:members": { name: "멤버 관리 창", area: "옛 화면", hint: "도구 카드 설정(톱니) → 멤버 관리 '열기'" },
  "modal:developer": { name: "월별 인사이트 창", area: "인사이트", hint: "관리 ▾ → 월별 인사이트" },
  "modal:dayVisit": { name: "이용 기록 창", area: "이용 기록", hint: "지금 보고 있는 이 창" },
  "modal:settings": { name: "설정 창", area: "편집실", hint: "톱니 → 설정(테마·동작·배경)" },
  // 편집 카드 여닫기(2026-09-03 계측) — leave의 dur_ms=체류, meta.typed=입력 여부, meta.how=닫은 방법
  // (save/esc/outside/cell/collapse/other). "칸 361 vs 저장 176"이 둘러보기인지 포기인지 가르기 위함.
  editor: { name: "편집 카드", area: "편집실", hint: "날짜 칸·일정 카드를 눌러 연 편집 팝오버" },
  "rest-nudge": { name: "휴식 넛지", area: "편집실", hint: "옛 기록(2026-09-03~04에만 있던 50분 휴식 카드, 철수)" },
  // 2026-11-13 철수: 방문·실시간 탭, 역할 필터, 세션 로그(이용 기록은 개발자 본인만 — 시청자·방송인 기록 중단)
  "usage-role": { name: "역할 고르기", area: "이용 기록", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "usage-role-all": { name: "역할 필터: 전체", area: "이용 기록", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "visit-scope-viewer": { name: "범위: 시청자", area: "인사이트", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "visit-scope-operator": { name: "범위: 운영진", area: "인사이트", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "visit-scope-all": { name: "범위: 전체", area: "인사이트", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "vlog-role": { name: "세션 로그 역할", area: "이용 기록", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "vlog-stay": { name: "세션 로그 체류", area: "이용 기록", hint: "옛 기록(2026-11-13 철수)", retired: true },
  "visit-view": { name: "방문 일별/주별", area: "인사이트", opts: { day: "일별", week: "주별" }, hint: "옛 기록(2026-11-13 철수)", retired: true },
  "visit-dim": { name: "방문 역할별/기기별", area: "인사이트", opts: { role: "역할별", device: "기기별" }, hint: "옛 기록(2026-11-13 철수)", retired: true },
  // 꾸미기는 라우트로 잡히므로 섹션 계측을 뺐다 — 옛 기록만 남는다.
  decorate: { name: "꾸미기", area: "옛 화면", hint: "옛 기록(지금은 화면 진입으로 셈)" }
};

// 글꼴 id → 화면 이름. 기록 단계에서 숫자가 #로 접히므로(cafe24 → cafe#) 키도 같은 모양으로 접는다.
const FONT_OPT_NAMES: Record<string, string> = Object.fromEntries(
  FONT_OPTIONS.map((f) => [f.id.replace(/\d+/g, "#"), f.label])
);
// 금·은·동 = 지금 필터. warm~top은 2026-11-17 이전 기록을 읽기 위한 옛 이름.
const TIER_OPT_NAMES: Record<string, string> = { gold: "1위(금)", silver: "2위(은)", bronze: "3위(동)", warm: "관심", hot: "높은 관심", blaze: "폭발적", top: "이 달 1위" };

/** 버튼·컨트롤 사전. 테스트가 "코드에 없는 이름"을 잡으려고 함께 읽는다(2026-09-19). */
export const ACT: Record<string, TargetLabel> = {
  // 편집실 — 달력·편집 패널
  "open-day-visit": { name: "이용 기록 열기", area: "이용 기록", hint: "편집 패널의 '📈 이용 기록'" },
  "tag-help-toggle": { name: "태그 편집 도움말", area: "편집실", hint: "태그 이름·색상 창의 '?'" },
  "다크 모드 켜기/끄기": { name: "다크 모드", area: "편집실", hint: "설정 창 — 개발자에게만 보이는 줄" },
  "open-drawing-board": { name: "일정 그림판 열기", area: "편집실", hint: "미리보기의 '🖊️ 일정 그림판'" },
  "month-prev": { name: "이전 달", area: "편집실", hint: "월 이동 이전 버튼(모바일 하단)" },
  "month-next": { name: "다음 달", area: "편집실", hint: "월 이동 다음 버튼(모바일 하단)" },
  "go-today": { name: "오늘로", area: "편집실" , hint: "옛 기록 — 지금은 'm-io-pill'(오늘)로 셉니다"},
  "calendar-cell": { name: "달력 날짜 칸", area: "편집실", hint: "날짜를 고른 횟수(모든 칸 합계)" },
  "save-event": { name: "일정 저장", area: "편집실" },
  "delete-event": { name: "일정 삭제", area: "편집실" , hint: "옛 기록 — 지금은 '일정 삭제(편집 카드)'로 셉니다"},
  "enter-preview": { name: "미리보기 들어가기", area: "편집실", hint: "시청자 화면으로 보기" },
  "teaser-gate-submit": { name: "최초공개 비번 확인", area: "편집실" },
  "close-datetime-picker": { name: "날짜·시간 고르기 닫기", area: "편집실" },
  "close-sheet-grab": { name: "편집 시트 손잡이로 닫기", area: "편집실" },

  // 관리 묶음(액션바 왼쪽, 바로 노출). manage-menu/manage-dd-trigger는 옛 드롭다운 기록용.
  "manage-menu": { name: "관리 ▾ 메뉴 열기", area: "옛 화면" },
  "manage-tags": { name: "태그 편집", area: "태그 편집" },
  "stool-search": { name: "편집실 검색 열기", area: "편집실", hint: "도구 카드 '검색' 타일 또는 / 키(2026-09-18) — 시청자 검색 시트와 한 구현" },
  "search-replay-ext": { name: "검색 결과 다시보기 열기", area: "편집실", hint: "편집실 검색 결과의 ▶ — 시청자와 같은 다시보기 창(새 탭 아님, 2026-09-18)" },
  "dev-dictionary-open": { name: "은어 사전 초안 열기", area: "편집실", hint: "설정 모달 → /studio/search-dictionary(개발자) — 채팅에서 새로 배운 말에 뜻 달기(0090)" },
  "dict-note-save": { name: "은어 뜻 저장", area: "은어 사전" },
  "dict-ignore": { name: "은어 무시", area: "은어 사전" },
  "vod-strip-peak": { name: "반응 봉우리 단어 누르기", area: "다시보기 창", hint: "가로 띠 아래 봉우리 단어 알약 — 그 구간으로 점프(0090)" },
  "manage-members": { name: "멤버 관리", area: "옛 화면", hint: "2026-09-04부터 설정(톱니) 팝오버 맨 아래 '열기'" },
  "studio-settings": { name: "설정 열기", area: "편집실", hint: "설정 톱니(모바일 왼쪽 위·PC 헤더 왼쪽 끝, 2026-11-13 도구 타일에서 이사)" },
  "studio-theme-toggle": { name: "밝기 토글(헤더)", area: "편집실", hint: "설정 톱니 옆 해/달 — 밝게↔어둡게, 시청자 헤더와 같은 단추(2026-11-13)" },
  "stool-report": { name: "편집실 제보 열기", area: "편집실", hint: "도구 카드 '제보' 타일 — 사이트 제보 창과 한 구현(2026-11-13, 옛 설정 타일 자리)" },
  "manage-insights": { name: "월별 인사이트", area: "인사이트" },
  "mda-keep": { name: "태그 변경 계속 편집", area: "태그 편집" },
  "mda-discard": { name: "태그 변경 버리고 닫기", area: "태그 편집" },
  "mobile-open-tags": { name: "태그 편집(모바일)", area: "태그 편집" },
  "mobile-open-members": { name: "멤버 관리(모바일)", area: "옛 화면" },
  "open-insights": { name: "인사이트 열기", area: "인사이트" },
  "change-passcode": { name: "비공개 비밀번호 변경", area: "설정", hint: "옛 기록 — 지금은 'insight-change-passcode'로 셉니다" },
  "close-modal": { name: "창 닫기(X)", area: "기타", hint: "여러 창의 X 버튼 합계" },

  // 역할 미리보기(개발자 전용, 보기만 바뀜)
  "role-preview-dev": { name: "역할 미리보기: 원래대로", area: "편집실" },
  "role-preview-owner": { name: "역할 미리보기: 관리자", area: "편집실" },
  "role-preview-manager": { name: "역할 미리보기: 매니저", area: "편집실", hint: "옛 기록(매니저 역할 철수 2026-09-04)" },
  "role-preview-worker": { name: "역할 미리보기: 작업자", area: "편집실" },
  "role-preview-viewer": { name: "역할 미리보기: 시청자", area: "편집실" },
  "role-preview-dual": { name: "역할 미리보기: 매니저+작업자", area: "편집실" },

  // 시청자 화면
  "schedule-card": { name: "일정 카드 열기", area: "시청자 화면", hint: "일정을 눌러 자세히 본 횟수" },
  "teaser-card": { name: "최초공개 카드 열기", area: "시청자 화면" },
  login: { name: "로그인", area: "계정" },
  logout: { name: "로그아웃", area: "계정" },

  // 꾸미기 — 스티커 툴바
  "sticker-duplicate": { name: "스티커 복제", area: "옛 화면", hint: "툴바 (Ctrl+D)" },
  "sticker-delete": { name: "스티커 삭제", area: "옛 화면", hint: "툴바 (Delete)" },
  "sticker-duplicate-all": { name: "스티커 모두 복제", area: "옛 화면", hint: "여러 개 선택했을 때" },
  "sticker-delete-all": { name: "스티커 모두 삭제", area: "옛 화면", hint: "여러 개 선택했을 때" },
  "sticker-lock": { name: "스티커 잠금/해제", area: "옛 화면", hint: "이동·크기 변경 막기" },
  "sticker-italic": { name: "글자 기울임", area: "옛 화면" },
  "sticker-highlight": { name: "글자 배경(형광펜)", area: "옛 화면" },
  "sticker-flip-x": { name: "좌우 뒤집기", area: "옛 화면" },
  "sticker-flip-y": { name: "상하 뒤집기", area: "옛 화면" },
  "sticker-shadow": { name: "진한 그림자", area: "옛 화면" },
  "sticker-front": { name: "맨 앞으로", area: "옛 화면" },
  "sticker-back": { name: "맨 뒤로", area: "옛 화면" },

  // ── 클래스에서 딴 id들(정적 부착). 이름은 화면 문구로, 위치를 반드시 붙인다 ──
  // 시청자 화면
  "agenda-event": { name: "일정 카드", area: "시청자 화면" },
  "agenda-mark": { name: "날짜 기념 표시", area: "시청자 화면" },
  "agenda-gap": { name: "빈 날 접기", area: "시청자 화면" },
  "agenda-link": { name: "일정 링크 열기", area: "시청자 화면" },
  "agenda-support-select": { name: "기간·업도움 선택", area: "모바일 일정" },
  "agenda-support-follow-view": { name: "현재 화면 날짜 안내 따라가기", area: "모바일 일정" },
  "agenda-support-detail": { name: "기간·업도움 상세", area: "모바일 일정" },
  "agenda-legend-tag": { name: "태그 필터", area: "시청자 화면", hint: "태그별 합계" },
  "agenda-legend-clear": { name: "필터 해제", area: "시청자 화면" },
  "legend-clear": { name: "필터 해제", area: "시청자 화면" },
  "legend-mine": { name: "내 관심 필터", area: "시청자 화면" },
  "tag-legend-filter": { name: "태그 필터(편집실)", area: "편집실" },
  "event-heart": { name: "하트 누르기", area: "시청자 화면" },
  "dt-hope": { name: "기대돼요", area: "시청자 화면" },
  "tag-filter-fold": { name: "태그 필터", area: "시청자 화면", opts: { open: "펴기", close: "접기" } },
  "season-panel-fold": { name: "계절 배경", area: "시청자 화면", opts: { open: "펴기", close: "접기" } },
  "premiere-resume": { name: "최초공개 다시 보기", area: "시청자 화면" },
  "premiere-other-month": { name: "다른 달 최초공개 보러 가기", area: "시청자 화면" },
  "premiere-exit": { name: "최초공개 나가기", area: "시청자 화면", opts: { calendar: "일정표 보기", dismiss: "닫기" } },
  "premiere-read": { name: "최초공개 일정 상세 보기", area: "시청자 화면" },
  "premiere-cheer": { name: "최초공개 빅타민 응원하기", area: "시청자 화면" },
  "premiere-rehearsal": { name: "최초공개 무대 리허설", area: "시청자 화면" },
  "day-mark": { name: "기념일 표시", area: "시청자 화면" },
    "vod-tab": { name: "다시보기 부 탭", area: "시청자 화면", hint: "이전 부 탭 — 현재 영상 선택기로 통합", retired: true },
    "vod-part-select": { name: "다시보기 영상 선택", area: "시청자 화면", hint: "현재/전체 부 선택기 — 선택한 영상 정보는 기록하지 않음" },
    "detail-tags-toggle": { name: "상세 태그 펼치기·접기", area: "시청자 화면" },
  "title-input": { name: "제목 입력", area: "편집실" },
  "open-search": { name: "검색 열기", area: "시청자 화면", hint: "머리줄 가운데 알약(옛 '내 관심' 자리)" },
  "mb-search": { name: "검색 열기(모바일)", area: "시청자 화면", hint: "하단 알약 — 옛 '관심' 자리" },
  "close-public-search": { name: "검색 닫기", area: "시청자 화면" },
  "search-clear": { name: "검색어 지우기", area: "시청자 화면" },
  "search-retry": { name: "검색 다시 시도", area: "시청자 화면", hint: "검색 실패 줄의 단추 — 창을 닫지 않고 같은 말로 다시 찾는다" },
  "search-submit": { name: "검색 실행", area: "시청자 화면" },
  "search-tag-chip": { name: "검색 태그 제안", area: "시청자 화면" },
  "search-sort": { name: "검색 정렬", area: "시청자 화면", hint: "관련도·최신·오래된·인기" },
  "search-kind": { name: "검색 결과 종류", area: "시청자 화면", opts: { all:"전체",event:"일정",vod:"다시보기",chat:"채팅",timeline:"타임라인",chapter:"챕터(이전 통합 필터)" } },
  "search-month": { name: "불러온 검색 결과 연월", area: "시청자 화면", opts: { all: "전체 연월", filter: "연월 좁히기" }, hint: "선택한 날짜·검색어는 기록하지 않음" },
  "bp-date-select": { name: "그림판 날짜 선택", area: "그림판", hint: "날짜·일정 내용은 기록하지 않음" },
  "record-month": { name: "기록 월 이동", area: "시청자 화면", opts: { previous:"이전 달",next:"다음 달" } },
  "record-summary": { name: "기록 근거 보기", area: "시청자 화면", opts: { content:"컨텐츠 일정",days:"컨텐츠 날짜",rest:"휴뱅 날짜" } },
  "record-event-open": { name: "기록에서 공개 일정 보기", area: "시청자 화면" },
  "search-expand-vod": { name: "검색 챕터 더 보기", area: "시청자 화면", hint: "한 다시보기의 적중 챕터 전부 펼치기" },
  "search-rail-jump": { name: "검색 날짜 레일", area: "시청자 화면", hint: "오른쪽 점을 눌러 그 날짜로" },
  "editor-tags-swap": { name: "일정 태그 색 순서 교환", area: "편집실", hint: "앞의 두 콘텐츠 색만 교환, 나머지 선택 유지" },
  "search-scroll-top": { name: "검색 맨 위로", area: "시청자 화면" },
  "search-related-person": { name: "검색 관련 인물 칩", area: "시청자 화면", hint: "함께 자주 나온 사람" },
  "search-related-term": { name: "검색 관련 검색어 칩", area: "시청자 화면" },
  "search-trending-chip": { name: "검색 요즘 뜨는 말 칩", area: "시청자 화면" },
  "search-hit-event": { name: "검색 결과 → 일정", area: "시청자 화면", hint: "달력 그 달·그 칸으로" },
  "search-hit-vod": { name: "검색 결과 → 다시보기", area: "시청자 화면" },
  "search-hit-chapter": { name: "검색 결과 → 챕터", area: "시청자 화면", hint: "그 시각부터 재생" },
  "day-wc-match": { name: "월드컵 경기 표시", area: "시청자 화면" },
  "support-visit": { name: "업 도움 링크", area: "시청자 화면" },
  "mb-act": { name: "모바일 하단 버튼", area: "시청자 화면", hint: "여러 버튼 합계" },
  "avatar-ctl-toggle": { name: "패널 자리 바꾸기", area: "시청자 화면", hint: "하단 알약 ⇤ ⇥ — 편집실·미리보기 공용" },
  "panel-toggle": { name: "패널 접기/펼치기", area: "시청자 화면", hint: "하단 알약 가운데 '패널' — 편집실·미리보기 공용" },
  "vlog-chip": { name: "브이로그 칩", area: "시청자 화면" },
  "vod-replay": { name: "다시보기 열기", area: "시청자 화면", hint: "날짜 상세의 '다시보기' — 숲 VOD로 이동" },
  "vod-host-station": { name: "합방 호스트 방송국 가기", area: "시청자 화면", hint: "합방 다시보기 칩 → 그 스트리머 숲 방송국" },
  "day-vod-open": { name: "날짜 칸 다시보기 열기", area: "시청자 화면", hint: "날짜 칸 배경 클릭 → 다시보기 팝오버" },
  "vod-chapters-open": { name: "다시보기 챕터 펼치기", area: "시청자 화면", hint: "팬 타임라인 챕터 목록" },
  "vod-chapter-jump": { name: "챕터로 점프", area: "시청자 화면", hint: "그 시각부터 숲 VOD 재생" },
  "pi-retry": { name: "이 달 기록 다시 불러오기", area: "시청자 화면" },
  // 2026-09-19 추가분 — 그동안 이름이 없어 '이름 미등록'으로 떨어지던 새 기능들.
  "open-settings": { name: "설정 열기", area: "시청자 화면", hint: "머리줄 왼쪽 톱니" },
  "close-settings": { name: "설정 닫기", area: "시청자 화면" },
  "search-suggest-pick": { name: "검색 제안 고르기", area: "시청자 화면", hint: "입력 중 뜨는 추천어 목록" },
  "search-chips-more": { name: "검색 칩 더보기", area: "시청자 화면", hint: "관련·태그 칩 줄 펼치기/접기" },
  "vod-clock-toggle": { name: "다시보기 시각 표기", area: "시청자 화면", hint: "경과 ↔ 실제 시각(KST)" },
  "vod-timeline-select": { name: "팬 타임라인 선택", area: "시청자 화면", hint: "대표·다른 작성자의 타임라인 전환" },
  "vod-timeline-find": { name: "영상 안 타임라인 찾기", area: "시청자 화면", hint: "이미 열린 타임라인 안에서 찾기 — 입력 내용은 기록하지 않음" },
  "vod-timeline-find-clear": { name: "타임라인 찾기 지우기", area: "시청자 화면" },
  "vod-timeline-current": { name: "현재 장면 목록 보기", area: "시청자 화면", hint: "영상 시각을 바꾸지 않고 현재 장면의 목록 위치만 표시" },
  "vod-timeline-manage": { name: "팬 타임라인 관리", area: "편집실", hint: "대표 지정·노출 설정" },
  "vod-rail-left": { name: "타임라인 왼쪽에", area: "시청자 화면", hint: "다시보기 창 — 영상 기준 레일 자리" },
  "vod-rail-right": { name: "타임라인 오른쪽에", area: "시청자 화면", hint: "다시보기 창 — 영상 기준 레일 자리" },
  "showcase-bearing": { name: "감상 중 방위 이동", area: "시청자 화면", hint: "배경 감상 모드에서 둘러보기" },

  // 편집실
  "m-add-event": { name: "일정 추가(모바일)", area: "편집실" },
  "m-support-edit": { name: "업 도움 수정(모바일)", area: "편집실" },
  "m-io-pill": { name: "모바일 상단 버튼", area: "편집실", hint: "여러 버튼 합계" },
  "m-rail-insights": { name: "인사이트 열기(모바일)", area: "편집실" },
  "me-fold-head": { name: "편집 패널 접기/펴기", area: "편집실" },
  "fold-head": { name: "편집 패널 접기/펴기", area: "편집실" },
  "opt-chip": { name: "일정 옵션 칩", area: "편집실", hint: "업도움·미정·떡밥 합계" },
  "scope-opt": { name: "공개 범위 고르기", area: "편집실" },
  "rest-menu-item": { name: "빠른 휴방 메뉴", area: "편집실" },
  "private-toggle": { name: "비공개 보기 켜기", area: "편집실" },
  "private-warning-btn": { name: "비공개 경고 띠", area: "편집실" },
  "delete-snack-undo": { name: "삭제 되돌리기", area: "편집실" },
  "draft-restored-discard": { name: "임시 저장 버리기", area: "편집실" },
  "stale-deploy-reload": { name: "새 버전 새로고침", area: "공통" },
  "stale-deploy-dismiss": { name: "새 버전 안내 닫기", area: "공통" },
  "editor-recover-failed-save": { name: "저장 실패 입력 복구", area: "편집실" },
  "kbd-hints-btn": { name: "단축키 안내", area: "편집실" },
  "shortcut-help-title": { name: "단축키 안내 접기", area: "옛 화면" },
  "preview-dd-trigger": { name: "역할 미리보기 메뉴", area: "편집실" },
  "manage-dd-trigger": { name: "관리 ▾ 메뉴 열기", area: "옛 화면" },
  "io-preview": { name: "미리보기 들어가기", area: "편집실" },
  "io-insights": { name: "인사이트 열기", area: "인사이트" },
  "io-logout": { name: "로그아웃", area: "계정" },
  "io-worldcup": { name: "월드컵 기능 켜기", area: "편집실" },

  // 일정 그림판(판서)
  "bp-discard-keep": { name: "그림판 계속 그리기", area: "그림판" },
  "bp-discard-confirm": { name: "그림판 지우고 닫기", area: "그림판" },
  "bp-eyedrop": { name: "스포이드(색 집기)", area: "그림판", hint: "그림에서 색을 찍어 펜 색으로" },
  "bp-fill": { name: "색 채우기", area: "그림판", hint: "선 안쪽을 현재 색으로 (G)" },
  "bp-region-enter": { name: "영역 선택 시작", area: "그림판", hint: "붙여넣은 그림에서 일부만 오려내기" },
  "bp-region-copy": { name: "영역 복사", area: "그림판", hint: "고른 영역을 복사본으로" },
  "bp-region-move": { name: "영역 오려 옮기기", area: "그림판" },
  "bp-region-cancel": { name: "영역 선택 취소", area: "그림판" },
  "bp-tool": { name: "그림판 도구 고르기", area: "그림판" },
  "bp-width": { name: "도구 굵기", area: "그림판" },
  "bp-color": { name: "펜 색", area: "그림판" },
  "bp-recent-color": { name: "그림판 최근 확정 색 고르기", area: "그림판" },
  "bp-col-x": { name: "칸 비우기", area: "그림판" },
  "bp-send": { name: "그림판에 날짜 보내기", area: "그림판" },
  "bp-layer-btn": { name: "레이어 버튼", area: "그림판" },
  "bp-layer-select": { name: "레이어 고르기", area: "그림판" },

  // 꾸미기
  "stf-btn": { name: "스티커 툴바 기타 버튼", area: "옛 화면", hint: "아직 안 나눈 나머지" },
  "stf-collapse": { name: "스티커 툴바 접기", area: "옛 화면" },
  "emoji-chip": { name: "이모지 고르기", area: "옛 화면" },

  // 날짜·시간 고르기
  "dtp-trigger": { name: "날짜·시간 고르기 열기", area: "편집실" },
  "dtp-cell": { name: "날짜 고르기", area: "편집실" },
  "dtp-wheel-item": { name: "시간 고르기", area: "편집실" },
  "dtp-time-input": { name: "공개 시각 직접 입력", area: "편집실", opts: { hour: "시", minute: "분" } },
  "dtp-foot-btn": { name: "날짜·시간 확인/취소", area: "편집실" },

  // 태그 편집
  "tag-legend-clear": { name: "태그 필터 해제", area: "태그 편집" },
  "tag-add-in-section": { name: "태그 추가", area: "태그 편집" },
  "tag-editor-remove": { name: "태그 삭제", area: "태그 편집" },
  "tag-drag-handle": { name: "태그 순서 바꾸기", area: "태그 편집" },
  "tag-tone": { name: "색 톤 고르기", area: "태그 편집" },
  "tag-custom-clear": { name: "커스텀 색 지우기", area: "태그 편집" },
  "cpop-swatch": { name: "색 고르기", area: "태그 편집" },
  "cpop-kind-swap": { name: "색 방식 바꾸기", area: "태그 편집" },
  "cpop-done": { name: "색 고르기 완료", area: "태그 편집" },
  "cpop-hue": { name: "색조 미세 조절", area: "태그 편집" },
  "detail-return-to-anchor": { name: "일정 상세 위치 복원", area: "일정" },
  "editor-return-to-anchor": { name: "일정 편집 위치 복원", area: "편집" },
  "tp-chip": { name: "태그 고르기", area: "편집실" },

  // 멤버·보안
  "member-role-toggle": { name: "멤버 역할 바꾸기", area: "옛 화면" },
  "access-expire": { name: "잠금해제 즉시 만료", area: "옛 화면" },
  "insight-change-passcode": { name: "비밀번호 변경", area: "설정", hint: "설정 창 보안 묶음(2026-11-13 전엔 인사이트 보안 탭) — 기록 연속을 위해 id 유지" },
  "passcode-submit": { name: "비밀번호 확인", area: "편집실", hint: "비공개 레이어 잠금해제 폼 — 2026-11-13 철수", retired: true },


  // 시청자 화면 기타
  "slc-caption": { name: "방송 중 배너", area: "시청자 화면" },
  "pill-more": { name: "일정 더 보기", area: "편집실" },

  // 시즌 장난감(월드컵)
  "wc-toggle": { name: "월드컵 조작", area: "옛 화면" },
  "wc-tac-btn": { name: "월드컵 전술 열기", area: "옛 화면" },
  "wc-tac-chip": { name: "월드컵 전술 고르기", area: "옛 화면" },

  // 인사이트 화면
  "insights-tab": { name: "인사이트 탭 바꾸기", area: "인사이트" },
  "insights-refresh": { name: "인사이트 새로고침", area: "인사이트" },

  // 이 인사이트 화면 자체(지표를 보는 행위도 기록된다)
  "activity-visit-toggle": { name: "방문 펼쳐보기", area: "이용 기록" },
  "activity-expand-all": { name: "모두 펼치기", area: "이용 기록" },
  "activity-copy": { name: "타임라인 복사", area: "이용 기록" },
  "activity-copy-recent": { name: "최근 10분 복사", area: "이용 기록" },
  "activity-open": { name: "타임라인 접기/펴기", area: "이용 기록" },
  "activity-diag": { name: "진단 로그 보기", area: "이용 기록" },
  "dayvisit-refresh-now": {
    name: "지금 갱신",
    area: "이용 기록",
    hint: "살펴보는 중이라 멈춰 있던 자동 갱신을 그 자리에서 한 번 돌린다"
  },
  "usage-open": { name: "적게 쓰인 기능 접기/펴기", area: "이용 기록" },
  // 2026-11-13 공용 기다림·실패 표시(components/shared/loading-state)의 '다시 시도'.
  "act-retry": { name: "행동 타임라인 다시 불러오기", area: "이용 기록" },
  "usage-retry": { name: "사용량 다시 불러오기", area: "이용 기록" },
  "insight-retry": { name: "인사이트 다시 불러오기", area: "인사이트" },
  "usage-retired-open": { name: "지운 기능 묶음 접기/펴기", area: "이용 기록" },
  "usage-area": { name: "위치 고르기", area: "이용 기록" },
  "usage-area-all": { name: "위치 필터: 전체", area: "이용 기록" },
  "usage-kind": { name: "종류 고르기", area: "이용 기록" },
  "usage-filter-reset": { name: "필터 초기화", area: "이용 기록" },
  "legend-item": { name: "태그 범례 누르기", area: "시청자 화면", hint: "태그로 걸러 보기" },
  "usage-copy": { name: "사용량 복사", area: "이용 기록" },
  "usage-show-all": { name: "사용량 전체 보기", area: "이용 기록" },
  "usage-dev": { name: "개발자 정보 켜기", area: "이용 기록" },
  "usage-range-7": { name: "기간 7일", area: "이용 기록" },
  "usage-range-30": { name: "기간 30일", area: "이용 기록" },
  "usage-range-90": { name: "기간 90일", area: "이용 기록" },
  "usage-kind-all": { name: "종류 필터: 전체", area: "이용 기록" },
  "usage-kind-ui.click": { name: "종류 필터: 버튼", area: "이용 기록" },
  "usage-kind-route.enter": { name: "종류 필터: 화면", area: "이용 기록" },
  "usage-kind-section.enter": { name: "종류 필터: 창", area: "이용 기록" },

  // ── 2026-08-05: '이름 없는 버튼 여러 개(.button)'로 뭉쳐 있던 것들. 공통 모양(.button)만
  // 걸친 버튼이라 마크업 유추가 전부 한 항목이 됐다 — 소스에 data-act를 박아 갈라냈다.
  "back-to-studio": { name: "편집실로 가기", area: "시청자 화면", hint: "미리보기·꾸미기에서 편집실로" },
  "back-to-decorate": { name: "꾸미기로 가기", area: "옛 화면" },
  "go-decorate": { name: "꾸미러 가기", area: "편집실", hint: "미리보기의 '꾸미러 가기'" },
  "decorate-preview": { name: "시청자 화면 미리보기", area: "옛 화면" },
  "sticker-add-text": { name: "글자 스티커 추가", area: "옛 화면" },
  "support-sheet-cancel": { name: "업 도움 수정 취소", area: "편집실" },
  "support-sheet-save": { name: "업 도움 수정 저장", area: "편집실" },
  "support-edit-open": { name: "업 도움 기간/링크 수정 열기", area: "편집실" },
  "delete-support": { name: "업 도움 삭제", area: "편집실", hint: "기간 안내 삭제 포함" },
  "studio-calm-toggle": { name: "차분한 편집실 켜기/끄기", area: "편집실", hint: "옛 기록(토글 제거 2026-09-04 — 항상 ON)" },
  "poster-theme-select": { name: "포스터 테마", area: "편집실", hint: "설정 → 포스터 테마(관리자만)" },
  "gfx-pref-select": { name: "배경 효과", area: "편집실", hint: "설정 → 배경 효과(자동·최대·가볍게)", opts: { max: "항상 최대" } },
  "ambient-showcase": { name: "배경 감상 시작", area: "배경 감상", hint: "계절 배경의 감상하기 — 초원 산책으로 전환, Esc/나가기로 달력 복귀" },
  "ambient-showcase-exit": { name: "배경 감상 나가기", area: "배경 감상", hint: "감상 모드 상단 알약" },
  "ambient-toggle-viewer": { name: "계절 배경", area: "시청자 화면", hint: "옆 레일의 켜기·흐리게·끄기. 편집실 설정과 같은 상태(기기에 저장)" },
  "ambient-mode-select": { name: "계절 배경", area: "편집실", hint: "설정 → 계절 배경(켜기·흐리게·끄기)" },
  "dev-world-season": { name: "월드 계절", area: "편집실", hint: "설정 → 월드 계절(개발자만). 감상 톱니와 같은 상태" },
  "dev-world-band": { name: "월드 시간대", area: "편집실", hint: "설정 → 월드 시간대(개발자만). 실제 시각과 무관하게 새벽~밤" },
  "dev-world-weather": { name: "월드 날씨", area: "편집실", hint: "설정 → 월드 날씨(개발자만)" },
  "dev-world-day": { name: "월드 날", area: "편집실", hint: "옛 기록(2026-09-05 제거)" },
  "dev-art-board-open": { name: "아트 보드 열기", area: "편집실", hint: "설정 모달 → /studio/ambient-art — 계절 배경 그림 자리·코덱스 프롬프트 관리(2026-09-04)" },
  "biome-move": { name: "바이옴 이동(쉐브론)", area: "배경 감상", hint: "옛 기록. 초원 단일화로 지도 이동 제거(2026-10-23)" },
  "biome-map-pick": { name: "바이옴 미니맵 선택", area: "배경 감상", hint: "옛 기록. 초원 단일화로 미니맵 제거(2026-10-23)" },
  "art-prompt-copy-pilot": {
    name: "아트 보드 파일럿 프롬프트 복사",
    area: "편집실",
    hint: "/studio/ambient-art(개발자) — 파일럿 배치 12장(소나무·바위·시스택·관목·갈대, ENTITY_ART_PLAN §4)"
  },
  "art-prompt-copy-visible": {
    name: "아트 보드 보이는 자리 프롬프트 복사",
    area: "편집실",
    hint: "/studio/ambient-art(개발자) — 지금 필터에 걸린 자리만 묶어 한 장으로"
  },
  "dev-sky-event": {
    name: "하늘 사건",
    area: "설정",
    hint: "개발자 전용. 별똥별·혜성을 쉬지 않고 되풀이해 확인한다(평균 1분·9분을 기다릴 수 없다)"
  },
  "showcase-sky-event": { name: "감상 중 하늘 사건", area: "배경 감상", hint: "감상 세션에서만 선택. 실제 밤·날씨 조건은 유지" },
  "art-prompt-copy-missing": {
    name: "아트 보드 남은 파일 프롬프트 복사",
    area: "편집실",
    hint: "/studio/ambient-art(개발자) — 보이는 자리 중 아직 안 온 파일만 모아 코덱스에 넘길 프롬프트"
  },
  "art-prompt-copy-1": { name: "아트 보드 1차 프롬프트 복사", area: "편집실", hint: "/studio/ambient-art(개발자) — 나무·초목·지형·물 자리의 코덱스 마스터 프롬프트" },
  "art-prompt-copy-2": { name: "아트 보드 2차 프롬프트 복사", area: "편집실", hint: "/studio/ambient-art(개발자) — 생물 자리" },
  "art-prompt-copy-all": { name: "아트 보드 전체 프롬프트 복사", area: "편집실", hint: "/studio/ambient-art(개발자)" },
  "art-slot-prompt-copy": { name: "아트 보드 자리 프롬프트 복사", area: "편집실", hint: "/studio/ambient-art(개발자) — 자리 하나짜리 프롬프트" },
  // 자리 상세(2026-09-08, PLAN-009 P3) — 변형을 한 화면에서 관리하는 라우트.
  "art-slot-open": { name: "아트 보드 자리 열기", area: "편집실", hint: "/studio/ambient-art/<자리>(개발자) — 변형 전부를 한 화면에서" },
  "art-view-codex": { name: "아트 보드 도감 보기 전환", area: "편집실", hint: "2차 종을 동물의 숲 도감 형식 표로 본다" },
  "art-slot-back": { name: "아트 보드 자리 목록으로", area: "편집실", hint: "자리 상세에서 목록으로 돌아간다" },
  "art-slot-sibling": { name: "아트 보드 같은 범주 자리", area: "편집실", hint: "자리 상세에서 같은 범주의 다른 자리로 건너뛴다" },
  "art-slot-prompt-missing": { name: "아트 보드 이 자리의 남은 파일 프롬프트", area: "편집실", hint: "아직 안 온 변형만 다시 부탁한다" },
  "rest-nudge-ok": { name: "휴식 넛지 쉬고 올게요", area: "편집실", hint: "옛 기록(기능 철수 2026-09-04)" },
  "rest-nudge-later": { name: "휴식 넛지 조금만 더", area: "편집실", hint: "옛 기록(기능 철수 2026-09-04)" },
  "google-login": { name: "Google로 로그인", area: "계정" },
  "open-in-chrome": { name: "Chrome으로 열기", area: "계정", hint: "앱 내 브라우저 안내" },
  "copy-app-link": { name: "링크 복사", area: "계정", hint: "앱 내 브라우저 안내" },
  "share-public-event": { name: "일정 링크 복사", area: "일정" },
  "add-google-calendar": { name: "Google 캘린더에 일정 추가", area: "일정" },
  "editor-tags-clear": { name: "현재 일정 태그 선택 비우기", area: "편집실" },
  "detail-previous-event": { name: "상세에서 이전 일정", area: "일정" },
  "detail-next-event": { name: "상세에서 다음 일정", area: "일정" },
  "member-add": { name: "멤버 추가", area: "옛 화면" },
  "security-retry": { name: "보안 정보 다시 시도", area: "설정" },
  "passcode-change-open": { name: "비밀번호 변경 열기", area: "설정", hint: "잠금해제 폼 안의 변경 버튼 — 2026-11-13 철수", retired: true },
  "passcode-change-save": { name: "비밀번호 변경 저장", area: "설정" },
  "passcode-change-cancel": { name: "비밀번호 변경 취소", area: "설정" },
  "passcode-forgot": { name: "비밀번호를 잊었어요", area: "설정", opts: { forgot: "다시 만들기로", back: "현재 비밀번호 입력으로" } },
  "passcode-reset-login": { name: "비밀번호 다시 만들기: 구글로 다시 로그인", area: "설정" },
  "sticker-font-weight": { name: "글자 굵기", area: "옛 화면" },
  "support-duration": { name: "업 도움 기간 고르기", area: "편집실" },
  "tag-editor-save": { name: "태그 저장", area: "태그 편집" },

  // 클래스 토큰으로만 잡히던 것들(auto: 경로가 점을 떼고 여기서 찾는다).
  "agenda-login": { name: "로그인", area: "계정", hint: "모바일 화면 아래 계정 줄" },
  "agenda-logout": { name: "로그아웃", area: "계정", hint: "모바일 화면 아래 계정 줄" },
  "agenda-legend-insights": { name: "이 달 기록 보기", area: "시청자 화면" },
  "agenda-legend-search": { name: "검색 열기(옛 범례 자리)", area: "시청자 화면", hint: "옛 기록 — 지금은 '검색 열기'로 셉니다" },
  "insights-open": { name: "이 달 기록 보기", area: "시청자 화면" },
  "m-io-tags": { name: "태그 편집(모바일)", area: "태그 편집" },
  "m-io-members": { name: "멤버 관리(모바일)", area: "옛 화면" },
  "m-io-today": { name: "오늘로(모바일)", area: "편집실" },
  "m-io-private": { name: "비공개 일정 보기(모바일)", area: "편집실" },
  "m-del": { name: "일정 삭제(모바일)", area: "편집실" },
  "m-save": { name: "일정 저장(모바일)", area: "편집실" },
  "editor-save": { name: "일정 저장", area: "편집실" },
  "support-visit-link": { name: "업 도움 링크 열기", area: "시청자 화면" },

  // 옛 기록: data-act에 한글 문구를 그대로 박았던 값들. 이름은 이미 사람 말이라 위치만 붙인다.
  "이전 달": { name: "이전 달", area: "시청자 화면" },
  "다음 달": { name: "다음 달", area: "시청자 화면" },
  "이 달 기록 보기": { name: "이 달 기록 보기", area: "시청자 화면" },
  "방송 보러 가기": { name: "방송 보러 가기", area: "시청자 화면" },
  "업 도움 링크 열기": { name: "업 도움 링크 열기", area: "시청자 화면" },
  "기간 안내 링크 열기": { name: "기간 안내 링크 열기", area: "시청자 화면" },
  "support-kind": { name: "띠 종류 고르기", area: "편집실", hint: "업 도움 ↔ 기간 안내" },
  "실행 취소": { name: "실행 취소", area: "옛 화면" },
  "다시실행 (Ctrl+Y)": { name: "다시 실행", area: "옛 화면" },
  닫기: { name: "닫기(어느 창인지 모름)", area: "기타", hint: "옛 기록 — 2026-09-05에 창별로 갈라 놓기 전, 다섯 개의 닫기가 합쳐진 값" },
  이전: { name: "인사이트 이전 장", area: "인사이트", hint: "옛 기록 — 2026-09-05에 화면별로 갈라 놓기 전" },
  다음: { name: "인사이트 다음 장", area: "인사이트", hint: "옛 기록 — 2026-09-05에 화면별로 갈라 놓기 전" },

  // ── 2026-09-05 최신화: 살아 있는데 사전에 없어 전부 '기타'로 떨어지던 버튼들 ──
  //    (소유자: "실제 있는 버튼이나 로그 기록으로만 나오게 갱신"). 위치를 반드시 붙인다 —
  //    이름만으로는 화면에서 찾아갈 수 없고, '기타'가 많으면 이 화면 자체가 안 읽힌다.
  //    그림판(판서 도구)은 편집실과 분리된 전체화면 도구라 위치를 '그림판'으로 따로 둔다.
  "close-mobile-edit": { name: "편집 시트 닫기(X)", area: "편집실" },
  "close-teaser-gate": { name: "최초공개 잠금 화면 닫기", area: "편집실" },
  "close-day-vod": { name: "다시보기 창 닫기", area: "시청자 화면" },
  "close-detail": { name: "일정 상세 닫기(X)", area: "시청자 화면" },
  "close-detail-grab": { name: "일정 상세 손잡이로 닫기", area: "시청자 화면" },
  "close-public-insights": { name: "이 달 기록 닫기", area: "시청자 화면" },
  "biome-map-fold": { name: "지도 접기/펼치기", area: "배경 감상", hint: "옛 기록. 미니맵 제거(2026-10-23)" },
  "ambient-showcase-settings": { name: "감상 중 설정 열기", area: "배경 감상", hint: "감상 화면 오른쪽 위 환경 조절 — 모든 역할, 감상 세션 한정" },
  "showcase-date": { name: "감상 중 날짜 선택", area: "배경 감상", hint: "감상 날짜 선택 — 나가면 원래 달력 배경으로 복귀" },
  "showcase-season": { name: "감상 중 계절", area: "배경 감상", hint: "감상 계절 선택 — 자동은 달력 달을 따르고 나가면 원래 배경으로 복귀" },
  "showcase-band": { name: "감상 중 시간대", area: "배경 감상", hint: "감상 세션의 시간대 선택" },
  "showcase-weather": { name: "감상 중 날씨", area: "배경 감상", hint: "감상 세션의 날씨 선택" },
  "showcase-gfx": { name: "감상 중 배경 효과", area: "배경 감상", hint: "설정의 배경 효과와 같은 상태" },
  "insights-panel-prev": { name: "인사이트 이전 장", area: "인사이트", hint: "월별 인사이트 창의 ‹" },
  "insights-panel-next": { name: "인사이트 다음 장", area: "인사이트", hint: "월별 인사이트 창의 ›" },
  "minsights-panel-prev": { name: "내 인사이트 이전 장", area: "편집실" },
  "minsights-panel-next": { name: "내 인사이트 다음 장", area: "편집실" },

  // 편집실 — 달력·편집 카드
  "미정 표시": { name: "미정(아직 확정 아님) 켜기/끄기", area: "편집실" },
  "배포 버전 복사": { name: "배포 버전 복사", area: "편집실", hint: "헤더 왼쪽 버전 배지" },
  "역할 권한 보기": { name: "모바일 설정 열기", area: "편집실", hint: "역할 이름 옆 톱니 버튼" },
  "상세 닫기": { name: "일정 상세 닫기", area: "편집실" },
  "상세 카드 닫기": { name: "읽기 전용 상세 닫기", area: "편집실", hint: "편집 권한이 없을 때 뜨는 카드" },
  "편집 카드 닫기": { name: "편집 카드 닫기", area: "편집실" },
  "일정 삭제": { name: "일정 삭제(편집 카드)", area: "편집실" },
  "이 일정 삭제": { name: "일정 삭제(카드 위 X)", area: "편집실" },
  "하루 늘리기": { name: "기간 하루 늘리기", area: "편집실" },
  "하루 줄이기": { name: "기간 하루 줄이기", area: "편집실" },
  "달력 확대": { name: "달력 확대", area: "편집실" },
  "달력 축소": { name: "달력 축소", area: "편집실" },
  "달력 확대 초기화": { name: "달력 배율 100%로", area: "편집실" },

  // 설정(톱니) — 스위치들
  "생동감 있는 동작 켜기/끄기": { name: "생동감 있는 동작", area: "설정" },
  "눈 편한 테마 켜기/끄기": { name: "눈 편한 테마", area: "설정" },
  "진동 켜기/끄기": { name: "진동", area: "설정" },

  // 관리 — 태그 편집
  "태그 색 바꾸기": { name: "태그 색 고르기 열기", area: "태그 편집" },
  "실행취소(직전 색으로)": { name: "태그 색 되돌리기", area: "태그 편집", hint: "색 고르개의 되돌리기" },

  // 시청자 화면
  "관심 일정만 보기": { name: "내 관심만 보기", area: "시청자 화면" },
  "확대 초기화": { name: "포스터 배율 100%로", area: "시청자 화면" },

  // 일정 그림판(전체화면 판서 도구) — 편집실과 분리된 위치로 센다
  "일정 그림판 닫기": { name: "그림판 닫기", area: "그림판" },
  "새 그림 레이어": { name: "새 레이어", area: "그림판" },
  "레이어 선택": { name: "레이어 고르기", area: "그림판" },
  "bp-layer-rename": { name: "레이어 이름 변경", area: "그림판" },
  "bp-layer-opacity": { name: "레이어 투명도", area: "그림판" },
  "bp-layer-duplicate": { name: "레이어 복제", area: "그림판" },
  "bp-layer-clear": { name: "레이어 비우기", area: "그림판" },
  "레이어 삭제": { name: "레이어 삭제", area: "그림판" },
  "판서 전체 지우기": { name: "전체 지우기", area: "그림판", hint: "두 번 눌러 실행" },
  "다시 실행": { name: "다시 실행", area: "그림판" },
  "색 직접 고르기": { name: "색 직접 고르기", area: "그림판" },
  "일정 카드 표시": { name: "일정 카드 보이기/숨기기", area: "그림판" },
  "단축키 안내 (?)": { name: "단축키 안내 열기", area: "그림판" },
  "단축키 안내 닫기": { name: "단축키 안내 닫기", area: "그림판" },
  "위 맞춤": { name: "위 맞춤", area: "그림판", hint: "선택 정렬" },
  "세로 중앙 맞춤": { name: "세로 중앙 맞춤", area: "그림판", hint: "선택 정렬" },
  "왼쪽 맞춤": { name: "왼쪽 맞춤", area: "그림판", hint: "선택 정렬" },
  "오른쪽 맞춤": { name: "오른쪽 맞춤", area: "그림판", hint: "선택 정렬" },
  "가로 균등 간격": { name: "가로 균등 간격", area: "그림판", hint: "선택 정렬" },

  // ── 2026-10-10 최신화: 새로 생겼는데 사전에 없어 저장 단계에서 이름이 지워지던(타임라인에 빈 '누름') 것들 ──
  // 설정 창 — 글자·소리·화면·편집 묶음
  "settings-tab": {
    name: "설정 묶음 고르기",
    area: "설정",
    hint: "설정 창 왼쪽 목록(글자·소리·화면·움직임·배경…)",
    opts: { text: "글자", sound: "소리", screen: "화면", motion: "움직임", bg: "배경", edit: "편집", viewer: "시청자 화면", security: "보안", companion: "빅타민", dev: "개발자" }
  },
  // 빅타민 — 자동 행동이 아니라 사람이 고른 설정·직접 교감만 기록한다.
  // 이 사전은 저장 allowlist도 겸하므로 옵션은 화면의 고정 값만 등록한다.
  "settings-companion-tab": { name: "빅타민 설정 묶음", area: "설정", opts: { motion: "움직임", pranks: "장난", affection: "교감", personality: "기본", sound: "소리" }, hint: "옛 기록(2026-11-19 하위 탭을 없애고 한 쪽의 카드로 바꿈)", retired: true },
  "companion-radio-more": { name: "빅타민 라디오 더 보기", area: "설정", opts: { open: "펴기", close: "접기" } },
  // Local collection contents never enter telemetry. Only these fixed button
  // categories are counted; the strict storage branch below rejects item IDs.
  "companion-profile-page": { name: "빅타민 프로필 보기", area: "설정", opts: { together: "함께 지내기", discover: "도감", dress: "옷장", settings: "설정" } },
  "companion-collection-category": { name: "빅타민 도감 종류", area: "설정", opts: { food: "냠냠 도감", toy: "장난감 도감", behavior: "추억 도감", moment: "특별한 순간" } },
  "companion-memory-filter": { name: "빅타민 추억 종류", area: "설정", opts: { all: "전체", expression: "표정", pose: "포즈", life: "생활" } },
  "companion-collection-inspect": { name: "빅타민 도감 항목 살펴보기", area: "설정", opts: { food: "냠냠 도감", toy: "장난감 도감", behavior: "표정·포즈·행동", moment: "특별한 순간" } },
  "companion-collection-page": { name: "빅타민 도감·옷장 넘기기", area: "설정", opts: { prev: "이전", next: "다음" } },
  "companion-accessory-select": { name: "빅타민 장신구 살펴보기", area: "설정" },
  "companion-gift-open": { name: "빅타민 선물 열기", area: "빅타민" },
  "companion-accessory-equip": { name: "빅타민 장신구", area: "설정", opts: { on: "착용하기", off: "벗기" } },
  "companion-gift-dismiss": { name: "빅타민 선물 결과 닫기", area: "설정" },
  "companion-sound-level": { name: "빅타민 소리", area: "설정", opts: { off: "끔", touch: "만질 때만", all: "전부" } },
  "companion-sound-audition": { name: "빅타민 소리 들어 보기", area: "설정", opts: { pet: "쓰다듬기", lift: "들어 올리기", cushion: "집으로 부르기", equip: "입히기", unequip: "벗기기", feed: "밥통", land: "점프 착지", "food-land": "밥 떨어짐", dizzy: "어지럼", sleep: "잠들기", play: "놀이", discover: "새 발견", gift: "선물", eat: "다 먹음", tumble: "넘어짐", trick: "재주·반가움", scatter: "밥 흩뜨리기", "hat-land": "모자 얹힘" } },
  "companion-sound-toggle": { name: "빅타민 소리 하나씩 켜고 끄기", area: "설정", opts: { pet: "쓰다듬기", lift: "들어 올리기", cushion: "집으로 부르기", equip: "입히기", unequip: "벗기기", feed: "밥통", land: "점프 착지", "food-land": "밥 떨어짐", dizzy: "어지럼", sleep: "잠들기", play: "놀이", discover: "새 발견", gift: "선물", eat: "다 먹음", tumble: "넘어짐", trick: "재주·반가움", scatter: "밥 흩뜨리기", "hat-land": "모자 얹힘" } },
  "companion-sound-audition-fold": { name: "빅타민 소리 하나씩 켜고 끄기 묶음", area: "설정", opts: { open: "펴기", close: "접기" } },
  "companion-sound-enabled": { name: "빅타민 효과음", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 '빅타민 소리' 3단계로 합침)", retired: true },
  "companion-sound-volume": { name: "빅타민 음량", area: "설정" },
  "companion-sound-care": { name: "빅타민 돌보기 소리", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 '빅타민 소리' 3단계로 합침)", retired: true },
  "companion-sound-motion": { name: "빅타민 움직임 소리", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 '빅타민 소리' 3단계로 합침)", retired: true },
  "companion-sound-keepsakes": { name: "빅타민 발견·선물 소리", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 '빅타민 소리' 3단계로 합침)", retired: true },
  "companion-sound-preview": { name: "빅타민 소리 미리 듣기", area: "설정", opts: { care: "돌보기", motion: "움직임", keepsakes: "발견·선물" }, hint: "옛 기록(2026-11-19 묶음별 듣기 단추 없앰)", retired: true },
  "companion-radio-enabled": { name: "빅타민 집 라디오", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-radio-volume": { name: "빅타민 라디오 음량", area: "설정" },
  "companion-radio-self-start": { name: "빅타민이 스스로 라디오 틀기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-radio-react": { name: "빅타민 음악 반응", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 '빅타민이 스스로 틀기'로 바뀜. 그 전에는 춤과 악기 반응까지 켜고 끄는 값이었어요)", retired: true },
  "companion-radio-mood": { name: "빅타민 라디오 분위기", area: "설정", opts: { lively: "신나게", graceful: "우아하게", calm: "잔잔하게" } },
  "companion-radio-track-toggle": { name: "빅타민 라디오 곡 고르기", area: "설정" },
  "companion-radio-list": { name: "빅타민 라디오 곡 목록", area: "설정", opts: { open: "펴기", close: "접기" } },
  "companion-radio-play": { name: "빅타민 라디오 재생", area: "빅타민" },
  "companion-radio-next": { name: "빅타민 라디오 다음 곡", area: "설정" },
  "companion-radio-stop": { name: "빅타민 라디오 정지", area: "설정" },
  "companion-radio-source": { name: "빅타민 라디오 음악 출처", area: "설정" },
  "companion-radio-license": { name: "빅타민 라디오 음악 이용 조건", area: "설정" },
  "companion-wardrobe-preview": { name: "빅타민 장신구 미리보기", area: "설정" },
  "companion-enabled": { name: "AI 빅타민", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-active-visible": { name: "빅타민 다른 일 할 때도 놀기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-play-behind-window": { name: "빅타민 창이 떠 있어도 놀기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-motion-level": { name: "빅타민 움직임", area: "설정", opts: { still: "가만히", walk: "걷기만", run: "뛰어다니기" }, hint: "옛 기록(2026-11-19 움직임 설정을 없앰. 이제 늘 자유롭게 걷고 뛰어요)", retired: true },
  "companion-playful": { name: "빅타민 장난치기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-roam": { name: "빅타민 돌아다니기", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 움직임 설정을 없앰. 이제 늘 자유롭게 걷고 뛰어요)", retired: true },
  "companion-jump": { name: "빅타민 깡충 뛰기", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 움직임 설정을 없앰. 이제 늘 자유롭게 걷고 뛰어요)", retired: true },
  "companion-sleep": { name: "빅타민 자동 잠자기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-heart-prank": { name: "빅타민 하트 콩", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 장난치기로 합침)", retired: true },
  "companion-card-prank": { name: "빅타민 일정 기울이기", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 장난치기로 합침)", retired: true },
  "companion-hide": { name: "빅타민 숨바꼭질", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 장난치기로 합침)", retired: true },
  "companion-panel-prank": { name: "빅타민 패널 자리 옮기기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-rare-prank": { name: "빅타민 희귀 소품 장난", area: "설정", opts: { on: "켜기", off: "끄기" }, hint: "옛 기록(2026-11-19 장난치기로 합침)", retired: true },
  "companion-drag-enabled": { name: "빅타민 집어 옮기기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-petting-enabled": { name: "빅타민 쓰다듬기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-feeding-enabled": { name: "빅타민 밥주기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-speed": { name: "빅타민 걸음", area: "설정", opts: { relaxed: "느긋하게", normal: "보통", lively: "발랄하게" } },
  "companion-animal": { name: "빅타민 동물 모드", area: "설정", opts: { default: "빅타민", cat: "고양이", dog: "강아지" } },
  "companion-personality": { name: "빅타민 성격", area: "설정", opts: { ...COMPANION_PERSONALITY_NAMES } },
  "companion-learning-enabled": { name: "빅타민 함께 지내며 배우기", area: "설정", opts: { on: "켜기", off: "끄기" } },
  "companion-learning-reset": { name: "빅타민 배운 습관 초기화", area: "설정" },
  "companion-home-open": { name: "빅타민 집 열기", area: "빅타민" },
  "companion-book-open": { name: "빅타민 수첩 열기", area: "빅타민" },
  "companion-personality-open": { name: "빅타민 성격 바로 열기", area: "빅타민" },
  "companion-personality-random": { name: "빅타민 성격 무작위로 되돌리기", area: "설정" },
  "companion-settings-more": { name: "빅타민 설정 더 보기", area: "설정", opts: { open: "펴기", close: "접기" } },
  "companion-radio-blocked": { name: "빅타민 라디오가 막혀 이유 보기", area: "빅타민", hint: "집의 라디오를 눌렀지만 설정에 막혀 있거나 고른 곡이 없어 설정 창의 라디오 줄이 열린 횟수예요. 2026-11-19 전에는 이런 누름도 '라디오 재생'으로 세었어요." },
  "settings-go": { name: "막힌 이유에서 설정으로 가기", area: "설정", opts: { "site-sound": "소리 설정", "site-motion": "움직임 설정", "site-gfx": "배경 설정", "companion-power": "빅타민 켜는 곳", "companion-roam": "움직임(옛 기록, 2026-11-19 없앰)", "companion-sound": "빅타민 소리", "companion-radio": "집 라디오" } },
  "companion-book-close": { name: "빅타민 수첩 닫기", area: "빅타민" },
  "companion-home-close": { name: "빅타민 집 닫기", area: "빅타민" },
  "companion-home-fold": { name: "빅타민 집", area: "빅타민", opts: { open: "펴기", close: "접기" } },
  "companion-home-call": { name: "빅타민 집으로 부르기", area: "빅타민" },
  "companion-home-toys": { name: "빅타민 장난감 상자 열기", area: "빅타민", hint: "직접 상자를 눌러 장난감을 꺼낸 조작만 세요." },
  "companion-home-tv": { name: "빅타민 TV", area: "빅타민", opts: { on: "켜기", off: "끄기", next: "채널 돌리기" }, hint: "직접 TV를 조작한 동작만 세요. 채널 내용과 취향은 기록하지 않아요." },
  "companion-home-light": { name: "빅타민 집 전등", area: "빅타민", opts: { on: "켜기", off: "끄기" }, hint: "직접 전등을 조작한 동작만 세요." },
  "companion-home-wash": { name: "빅타민 샤워패드에서 씻기", area: "빅타민", hint: "직접 샤워패드를 누른 조작만 세요. 자동 씻기나 생활·학습 정보는 기록하지 않아요." },
  "companion-home-curtain": { name: "빅타민 집 커튼", area: "빅타민", opts: { open: "열기", shade: "반쯤 닫기", closed: "닫기" }, hint: "직접 커튼을 조절한 조작만 세요. 빅타민의 자동 조작은 세지 않아요." },
  "companion-toy-grab": { name: "빅타민 장난감 집기", area: "빅타민", hint: "직접 장난감을 집은 조작만 세요." },
  "companion-toy-drop": { name: "빅타민 장난감 놓기", area: "빅타민", hint: "직접 장난감을 놓은 조작만 세요." },
  "companion-toy-return": { name: "빅타민 장난감 상자에 넣기", area: "빅타민", hint: "직접 상자에 돌려놓은 조작만 세요." },
  "companion-food-spawn": { name: "빅타민 밥 꺼내기", area: "빅타민" },
  "companion-food-move": { name: "빅타민 밥 옮기기", area: "빅타민" },
  "companion-food-discard": { name: "빅타민 밥 버리기", area: "빅타민" },
  "companion-food-clear": { name: "빅타민 남은 밥 치우기", area: "빅타민" },
  "companion-pet": { name: "빅타민 쓰다듬기", area: "빅타민" },
  "companion-drag": { name: "빅타민 집어 옮기기", area: "빅타민" },
  "companion-throw": { name: "빅타민 던지기", area: "빅타민", hint: "직접 집어 던진 동작만 세요." },
  "companion-shake": { name: "빅타민 흔들기", area: "빅타민", hint: "실제로 흔든 한 번의 조작만 세요." },
  "companion-bonk": { name: "빅타민 딱밤", area: "빅타민" },
  "companion-rest": { name: "빅타민 낮잠 재우기", area: "빅타민" },
  "companion-find": { name: "숨은 빅타민 찾기", area: "빅타민" },
  "companion-extract": { name: "숨은 빅타민 꺼내기", area: "빅타민" },
  "companion-heart-clear": { name: "빅타민 보라 하트 지우기", area: "빅타민", hint: "실제 하트 집계를 바꾸지 않는 장난 하트" },
  "companion-card-restore": { name: "빅타민이 기울인 일정 바로잡기", area: "빅타민" },
  "text-size": { name: "글씨 크기", area: "설정", hint: "달력 글씨 크기(px) 끌개" },
  "text-size-reset": { name: "글씨 크기 기본으로", area: "설정", retired: true },
  "text-style-reset": { name: "글자 설정 기본으로", area: "설정", hint: "기존 기본 버튼으로 글꼴·크기·굵기를 함께 복원" },
  "font-select": { name: "글꼴", area: "설정", hint: "글꼴 타일 — 고른 글꼴까지 셉니다", opts: FONT_OPT_NAMES },
  "text-weight-select": {
    name: "글씨 굵기",
    area: "설정",
    hint: "일정 글자 굵기(제목 기준, 세부 줄은 한 단계 가볍게)",
    opts: { thin: "가늘게", normal: "보통", bold: "굵게" }
  },
  "theme-mode-select": { name: "화면 모드", area: "설정", opts: { light: "밝게", dark: "어둡게", system: "자동" } },
  "sound-toggle": { name: "효과음", area: "설정" },
  "sound-volume": { name: "전체 음량", area: "설정" },
  "sound-preview": { name: "효과음 들어보기", area: "설정", hint: "음량 옆 미리듣기" },
  "sound-sample": {
    name: "소리 모아 듣기",
    area: "설정",
    hint: "소리 타일 — 누른 소리까지 셉니다",
    opts: {
      tap: "누르기", tab: "고르기", "toggle-on": "켜기", "toggle-off": "끄기", open: "열기", close: "닫기",
      "page-prev": "이전 달", page: "다음 달", lift: "집기", drop: "놓기", save: "저장", delete: "삭제",
      link: "잇기", unlink: "끊기", undo: "되돌리기", redo: "다시", "heart-on": "하트", unlock: "잠금 해제",
      error: "실패", fanfare: "축하"
    }
  },
  "sound-cat-celebrate": { name: "축하 소리", area: "설정" },
  "sound-cat-ui": { name: "누름·이동 소리", area: "설정" },
  "sound-cat-tap": { name: "하트·기대 소리", area: "설정" },
  "sound-cat-edit": { name: "편집 소리", area: "설정" },
  "sound-cat-alert": { name: "알림 소리", area: "설정" },
  "sound-quiet-hidden": { name: "다른 탭일 때 소리 끄기", area: "설정" },
  "fling-delete-toggle": { name: "던져서 삭제", area: "설정", hint: "편집 묶음 — 카드를 던져 지우기" },
  "dev-birthday-preview": { name: "생일 선물 미리보기", area: "설정", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "dev-gacha-open": { name: "캡슐 뽑기 열어보기", area: "설정", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },

  // 달 고르기(편집실·시청자 공용 부품)
  "month-title": { name: "달 고르기 열기", area: "시청자 화면", hint: "머리줄 '○월' 제목 — 편집실·시청자 공용" },
  "mp-today": { name: "달 고르기: 오늘로", area: "시청자 화면", hint: "편집실·시청자 공용" },
  "today-fab": { name: "오늘이 있는 달로(떠 있는 버튼)", area: "시청자 화면", hint: "다른 달을 볼 때 뜨는 둥근 버튼 (T) — 편집실·시청자 공용" },
  "month-jump-back": { name: "달 이동 되돌리기", area: "시청자 화면", hint: "'○월로 이동했어요' 안내의 되돌리기" },

  "mp-year-prev": { name: "달 고르기: 이전 해", area: "시청자 화면", hint: "편집실·시청자 공용" },
  "mp-year-next": { name: "달 고르기: 다음 해", area: "시청자 화면", hint: "편집실·시청자 공용" },
  "mp-year-pick": { name: "달 고르기: 이웃 해 누르기", area: "시청자 화면", hint: "편집실·시청자 공용" },
  "mp-month": { name: "달 고르기: 달 누르기", area: "시청자 화면", hint: "편집실·시청자 공용" },

  // 인사이트 — 보기 전환
  "perf-hours": { name: "서버 성능 시간 범위", area: "설정", hint: "설정 창 개발자 묶음(2026-11-13 전엔 인사이트 시스템 탭)", opts: { day: "24시간", week: "7일" } },
  "insights-archive-year": { name: "연간 보관함 연도", area: "설정", hint: "설정 창 개발자 묶음 — 연간 아카이브(0160)" },
  "insights-archive-month": { name: "연간 보관함 달", area: "설정", hint: "설정 창 개발자 묶음 — 연간 아카이브(0160)" },
  "insights-archive-build": { name: "연간 보관함 만들기", area: "설정", hint: "끝난 해(12월 31일 지남)를 통째로 지금 계산" },

  // 배경 감상 — 날짜 고르기
  "showcase-date-prev": { name: "감상 날짜: 이전 달", area: "배경 감상" },
  "showcase-date-next": { name: "감상 날짜: 다음 달", area: "배경 감상" },
  "showcase-date-year": { name: "감상 날짜: 연도 고르기", area: "배경 감상" },
  "showcase-date-month": { name: "감상 날짜: 월 고르기", area: "배경 감상" },

  // 오류 화면·아트 보드
  "error-retry": { name: "오류 화면 다시 시도", area: "기타", hint: "화면이 깨졌을 때 뜨는 안내의 버튼" },
  "not-found-home": { name: "없는 페이지에서 홈으로", area: "기타" },
  "settings-privacy": { name: "개인정보처리방침 열기", area: "기타", hint: "설정 창 맨 아래(2026-11-13)" },
  "settings-terms": { name: "이용약관 열기", area: "기타", hint: "설정 창 맨 아래(2026-11-13)" },
  "footer-privacy": { name: "일정표 맨 아래 → 개인정보처리방침", area: "기타" },
  "footer-terms": { name: "일정표 맨 아래 → 이용약관", area: "기타" },
  "footer-report": { name: "일정표 맨 아래 → 사이트 제보", area: "기타" },
  "footer-report-pill": { name: "일정표 맨 아래 왼쪽 → 사이트 제보", area: "기타" },
  "legal-contact-preview": { name: "제보 창: 캡처 크게 보기", area: "기타" },
  "legal-contact-unattach-all": { name: "제보 창: 캡처 모두 빼기", area: "기타" },
  "reports-shot": { name: "제보함: 캡처 크게 보기", area: "편집실" },
  "reports-reply-gmail": { name: "제보함: Gmail로 답장 쓰기", area: "편집실" },
  "reports-replied": { name: "제보함: 답장함 표시", area: "편집실" },
  "reports-reply-close": { name: "제보함: 답장 창 닫기", area: "편집실" },
  "report-inbox": { name: "헤더 → 사이트 제보함(개발자)", area: "편집실", hint: "설정·밝기 옆 받은편지함, 새 제보 수 배지(2026-11-13)" },
  "reports-reply-send": { name: "제보함: 답장 보내기(Gmail 자동)", area: "편집실" },
  "theme-toggle": { name: "밝기 토글(헤더)", area: "시청자 화면", hint: "설정 단추 옆 해/달 — 밝게↔어둡게(2026-11-13)" },
  "legal-demo-heart": { name: "문서 예시: 하트 눌러 보기", area: "기타" },
  "legal-demo-theme": { name: "문서 예시: 화면 모드", area: "기타", opts: { light: "밝게", dark: "어둡게", system: "자동" } },
  "legal-demo-login": { name: "문서 예시: Google 로그인", area: "기타" },
  "legal-contact-open": { name: "문서: 사이트 제보(목차 아래)", area: "기타" },
  "legal-contact-banner": { name: "문서: 문의 홍보 띠 버튼", area: "기타" },
  "legal-contact-close": { name: "문의 창 닫기", area: "기타" },
  "legal-contact-topic": { name: "제보 말머리", area: "기타", opts: { bug: "버그", schedule: "일정 오류", idea: "아이디어", etc: "기타" } },
  "legal-contact-attach": { name: "제보 창: 캡처 추가", area: "기타" },
  "legal-contact-unattach": { name: "제보 창: 캡처 빼기", area: "기타" },
  "legal-contact-done": { name: "제보 창: 보낸 뒤 닫기", area: "기타" },
  "reports-back": { name: "제보함 → 편집실", area: "편집실" },
  "reports-filter": { name: "제보함 보기", area: "편집실", opts: { open: "처리 전", done: "처리 완료", all: "전체" } },
  "reports-reply": { name: "제보함: 답장 메일", area: "편집실" },
  "reports-done": { name: "제보함: 처리 완료 전환", area: "편집실" },
  "reports-delete": { name: "제보함: 삭제", area: "편집실" },
  "dev-reports-open": { name: "사이트 제보함 열기", area: "편집실", hint: "설정 모달 개발자 탭 → /studio/reports(2026-11-13)" },
  "legal-contact-send": { name: "제보 창: 보내기", area: "기타" },
  "legal-demo-replay": { name: "문서 예시: 다시보기 칩", area: "기타" },
  "legal-tori-home": { name: "문서 사이드: 일정표 보기", area: "기타" },
  "legal-home": { name: "약관·방침 → 일정표로 돌아가기", area: "기타" },
  "legal-privacy": { name: "이용약관 → 개인정보처리방침", area: "기타" },
  // Retired public control; retain its label for existing activity history.
  "legal-policy-info": { name: "방침 정보·주요 변경 비교", area: "기타", hint: "옛 기록(2026-11-26 공개 변경 이력 철수)", retired: true },
  "legal-terms": { name: "개인정보처리방침 → 이용약관", area: "기타" },
  "art-filter": { name: "아트 보드 필터 칩", area: "편집실", hint: "/studio/ambient-art(개발자) — 상태·계절·차수·지금 화면" },
  "vod-chapters-retry": { name: "챕터 다시 불러오기", area: "다시보기 창" },

  // 시청자 화면 — 인기도·미정 필터, 생일 선물
  "agenda-tier": { name: "인기도 필터(모바일)", area: "시청자 화면", opts: TIER_OPT_NAMES },
  "legend-tier": { name: "인기도 필터", area: "시청자 화면", opts: TIER_OPT_NAMES },
  "agenda-tent": { name: "미정 필터(모바일)", area: "시청자 화면" },
  "legend-tent": { name: "미정 필터", area: "시청자 화면" },
  "gift-close": { name: "생일 선물 카드 닫기", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-coin": { name: "캡슐 뽑기: 동전 넣기", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-turn": { name: "캡슐 뽑기: 손잡이 돌리기", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-open": { name: "캡슐 뽑기: 캡슐 열기", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-again": { name: "캡슐 뽑기: 한 번 더", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-done": { name: "캡슐 뽑기: 닫기(결과 카드)", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },
  "gacha-close": { name: "캡슐 뽑기: 닫기(X)", area: "시청자 화면", hint: "옛 기록(2026-11-23 생일 선물·뽑기 철거)", retired: true },

  // 다시보기 창·챕터
  "vod-section-fold": { name: "챕터 코너 접기/펴기", area: "다시보기 창", hint: "코너 이름을 눌러 그 묶음 접기" },
  "dvm-help": { name: "다시보기 단축키 안내", area: "다시보기 창" },

  // 편집실 — 복사·태그 종류·개발자 보드
  "clipboard-clear": { name: "복사 해제(칩 X)", area: "편집실", hint: "'복사 중' 칩의 X" },
  "tag-seg-content": { name: "태그 종류: 콘텐츠", area: "태그 편집" },
  "tag-seg-modifier": { name: "태그 종류: 형식", area: "태그 편집" },
  "dict-back": { name: "은어 사전에서 편집실로", area: "편집실", hint: "/studio/search-dictionary(개발자)" },
  "art-back": { name: "아트 보드에서 편집실로", area: "편집실", hint: "/studio/ambient-art(개발자)" },
  "sc-set-handle": { name: "감상 중 설정창 옮기기", area: "배경 감상", hint: "설정창 손잡이(드래그·방향키)" },

  // 편집실 단축키 — 클릭이 아니라 키라서 위임 리스너에 안 잡힌다. 같은 동작의 버튼과 견줘 보려고 따로 남긴다.
  "kbd-save": { name: "일정 저장(Ctrl+S)", area: "편집실", hint: "단축키" },
  "kbd-new": { name: "새 일정 카드(Alt+N)", area: "편집실", hint: "단축키" },
  "kbd-delete": { name: "일정 삭제(Delete)", area: "편집실", hint: "단축키" },
  "kbd-undo": { name: "되돌리기(Ctrl+Z)", area: "편집실", hint: "단축키" },
  "kbd-redo": { name: "다시 실행(Ctrl+Y·Shift+Z)", area: "편집실", hint: "단축키" },
  "kbd-copy": { name: "일정 복사(Ctrl+C)", area: "편집실", hint: "단축키" },
  "kbd-paste": { name: "일정 붙여넣기(Ctrl+V)", area: "편집실", hint: "단축키" },
  "kbd-clip-clear": { name: "복사 해제(Esc)", area: "편집실", hint: "단축키" }
};

// 이름을 안 붙여 마크업에서 유추된 값(`auto:`). 같은 클래스를 쓰는 버튼들이 한 항목으로 뭉치므로
// "여러 버튼이 합쳐진 값"임을 반드시 적는다 — 안 그러면 "1번밖에 안 눌렸네"로 잘못 읽는다.
const AUTO: Record<string, TargetLabel> = {
  ".preview-dd-item": {
    name: "메뉴 항목 여러 개",
    area: "옛 화면",
    hint: "관리 ▾ 메뉴 항목들이 하나로 합쳐진 옛 기록 (지금은 항목별로 따로 셉니다)"
  },
  ".stf-btn": {
    name: "스티커 툴바 버튼 여러 개",
    area: "옛 화면",
    hint: "복제·삭제·뒤집기 등이 합쳐진 옛 기록 (지금은 버튼별로 따로 셉니다)"
  },
  ".public-event": {
    name: "일정 카드(공개 일정)",
    area: "시청자 화면",
    hint: "포스터의 일정 카드 전체가 합쳐진 값 (최초공개 열기는 '최초공개 카드 열기'로 따로 셉니다)"
  },
  ".agenda-event": { name: "일정 카드", area: "시청자 화면", hint: "옛 기록" },
  ".studio-event-pill": { name: "편집실 일정 카드", area: "편집실" },
  ".month-nav-btn": { name: "월 이동 버튼", area: "편집실", hint: "옛 기록 (지금은 이전/다음으로 나뉨)" },
  ".me-tool": { name: "편집 패널 도구 여러 개", area: "편집실", hint: "여러 버튼이 합쳐진 값" },
  ".button": {
    name: "이름 없던 버튼 여러 개",
    area: "기타",
    // 2026-08-05에 이 버튼들에 전부 data-act를 박아 갈라놨다. 그 전에 쌓인 기록만 여기 남는다.
    hint: "옛 기록 — 이름 붙이기 전(2026-08-05) 합쳐져 쌓인 값"
  },
  ".agenda-login": { name: "로그인", area: "계정", hint: "모바일 화면 아래 계정 줄" },
  ".agenda-logout": { name: "로그아웃", area: "계정", hint: "모바일 화면 아래 계정 줄" },
  ".legend-item": { name: "태그 범례 누르기", area: "시청자 화면", hint: "태그로 걸러 보기" },
  button: {
    name: "클래스 없는 버튼",
    area: "기타",
    hint: "이름도 클래스도 없어 구분할 수 없는 버튼들 — 대부분 설정 창 세그먼트의 안 고른 칸(2026-10-10에 이름 붙임)"
  },
  ".modal-close": { name: "창 닫기(X)", area: "기타", hint: "옛 기록" },
  ".insights-open": { name: "인사이트 열기", area: "인사이트", hint: "옛 기록" },
  // 2026-10-10 이름을 붙이기 전 쌓인 값들
  ".dvm-close": { name: "다시보기 단축키 안내", area: "다시보기 창", hint: "옛 기록 — 지금은 'dvm-help'로 셉니다" },
  ".vch-sec-name": { name: "챕터 코너 접기/펴기", area: "다시보기 창", hint: "옛 기록 — 지금은 'vod-section-fold'로 셉니다" },
  ".rhh-opt": { name: "설정 고르개 항목", area: "설정", hint: "옛 기록 — 지금은 고르개별로 셉니다" },
  ".on": { name: "설정 칸 고르기(고른 칸)", area: "설정", hint: "옛 기록 — 이름 없던 세그먼트 칸. 지금은 고르개·값별로 셉니다" },
  ".active": { name: "고른 상태의 버튼", area: "기타", hint: "옛 기록 — 상태 클래스만 남아 어느 버튼인지 알 수 없음" }
};

/**
 * 값 고르개의 값 이름(2026-09-11). target이 "<id>#<값>"이면 이 표로 값을 푼다.
 *
 * 켜기·흐리게·끄기를 한 항목으로 세면 "계절 배경 54번"만 남아 **셋 중 무엇이 안 쓰이는지**
 * 알 수 없다 — 이 화면의 질문이 그것이라 값까지 갈라 센다(소유자 지적).
 * 이름은 화면 버튼에 쓰인 말 그대로 쓴다.
 */
const OPTION_NAME: Record<string, string> = {
  on: "켜기",
  dim: "흐리게",
  off: "끄기",
  auto: "자동",
  real: "자동",
  max: "최대",
  lite: "가볍게",
  all: "전체",
  stay: "머문",
  glance: "스쳐감",
  spring: "봄",
  summer: "여름",
  autumn: "가을",
  winter: "겨울",
  dawn: "새벽",
  morning: "아침",
  noon: "점심",
  dusk: "노을",
  evening: "저녁",
  night: "밤",
  clear: "맑음",
  cloud: "흐림",
  rain: "비",
  snow: "눈",
  fog: "안개",
  wind: "바람",
  "shooting-star": "별똥별",
  comet: "혜성",
  none: "기본",
  sakura: "봄",
  sunset: "노을",
  mint: "민트",
  owner: "관리자",
  developer: "개발자",
  viewer: "시청자",
  anon: "비로그인",
  unknown: "역할 확인 못 함",
  "ui.click": "버튼",
  "route.enter": "화면",
  "section.enter": "창"
};

/** target을 사람이 읽는 이름으로. 못 풀면 이름을 지어내지 않고 '이름 미등록'으로 표시한다. */
export function describeTarget(kind: string, target: string): TargetLabel {
  if (!target) return { name: "(대상 없음)" };
  if (target === "search-kind#chapter") return { name: "검색 결과 종류 · 챕터(이전 통합 필터)", area: "시청자 화면", retired: true };
  // 철수한 기능은 사전 어디서 풀리든 retired 표식을 얹는다(항목마다 박아두면 흩어져서 샌다).
  const mark = (label: TargetLabel, retired: boolean): TargetLabel =>
    retired ? { ...label, retired: true } : label;
  if (kind === "route.enter" || kind === "route.leave") {
    const key = canonRouteTarget(target);
    const hit = ROUTE[key] ?? { name: target, area: "기타", unnamed: true };
    return mark(hit, RETIRED_ROUTES.has(key));
  }
  if (kind === "section.enter" || kind === "section.leave") {
    const hit = SECTION[target] ?? { name: target, area: "기타", unnamed: true };
    return mark(hit, RETIRED_SECTIONS.has(target));
  }
  if (kind === "month.change") {
    return { name: `${target} 보기`, area: "편집실", hint: "달력에서 그 달로 이동" };
  }
  if (target.startsWith("auto:")) {
    const raw = target.slice(5);
    // data-act를 붙이기 전에 쌓인 값도 같은 클래스면 같은 버튼이다. ACT에 클래스 토큰 이름으로
    // 등록해 뒀으므로 점(.)만 떼고 한 번 더 찾는다 — 안 그러면 사전에 있는데도 '이름 미등록'으로
    // 뜬다(실측: auto:.insights-tab, auto:.dtp-cell 등 50여 개가 전부 이름 없이 보였다).
    const token = raw.startsWith(".") ? raw.slice(1) : raw;
    const retired = RETIRED_TARGETS.has(token);
    const hit = AUTO[raw];
    if (hit) return mark(hit, retired);
    const byToken = ACT[token];
    if (byToken) return mark(byToken, retired);
    // 한글 값은 옛 기록(예전엔 aria-label을 id로 썼다) — 그 자체가 사람 말이라 그대로 쓴다.
    if (/[가-힣]/.test(token)) return mark({ name: token, area: "기타", hint: "옛 기록" }, retired);
    return {
      name: "아직 이름을 안 붙인 버튼",
      area: "기타",
      hint: "무슨 버튼인지 표시하려면 이름을 등록해야 해요",
      unnamed: true
    };
  }
  // 값 고르개 — "<id>#<고른 값>". 이름은 "고르개 · 고른 값"으로 읽힌다(계절 배경 · 흐리게).
  const hash = target.indexOf("#");
  if (hash > 0) {
    const base = target.slice(0, hash);
    const opt = target.slice(hash + 1);
    const known = ACT[base];
    const optName = known?.opts?.[opt] ?? OPTION_NAME[opt] ?? opt;
    if (known) return mark({ ...known, name: `${known.name} · ${optName}` }, RETIRED_TARGETS.has(base));
    return {
      name: `${base} · ${optName}`,
      area: "기타",
      hint: "이름이 등록되지 않은 고르개",
      unnamed: true
    };
  }
  const hit = ACT[target];
  if (hit) return mark(hit, RETIRED_TARGETS.has(target) || SPLIT_BASES.has(target));
  // data-act에 한글 문구를 그대로 박은 것들(버튼의 aria-label/title에서 정적으로 딴 값).
  // 이미 사람이 읽을 수 있는 말이므로 '이름 미등록'으로 낮추지 않는다 — 위치만 모를 뿐이다.
  if (/[가-힣]/.test(target)) return { name: target, area: "기타" };
  return { name: target, area: "기타", hint: "이름이 등록되지 않은 항목", unnamed: true };
}

/**
 * '위치'는 **화면에서 갈 수 있는 한 곳**이다(2026-09-05 정리 — 소유자: "검사·공통·관리·그림판·
 * 일정 그림판… 종류가 왜 이리 많고 뭐가 뭔지 헷갈린다").
 *
 * 규칙 세 줄:
 *   1) 한 값 = 한 곳. 같은 곳에 두 이름을 두지 않는다(그림판 / 일정 그림판 → **그림판**).
 *   2) 기기는 위치가 아니다 — '(모바일)' 꼬리표를 붙이지 않는다(기기는 방문 줄에 따로 있다).
 *   3) 창이면 그 **창 이름**을 그대로 쓴다(태그 편집 · 인사이트 · 이용 기록 · 설정).
 *      '관리'·'공통' 같은 묶음 이름은 무엇을 가리키는지 알 수 없어 폐지했다.
 *
 * '시청자 화면'은 시청자에게는 늘 보는 화면이고 관리자·개발자에게는 미리보기로 여는 **같은 화면**이다
 * — 한 곳이므로 한 이름이다. 목록 순서는 자주 가는 곳부터(가나다순은 관계없는 곳을 이웃으로 만든다).
 */
export const AREA_ORDER = [
  "편집실",
  "시청자 화면",
  "빅타민",
  "그림판",
  "태그 편집",
  "인사이트",
  "이용 기록",
  "설정",
  "배경 감상",
  "계정",
  "옛 화면",
  "자동 검사",
  "기타"
] as const;

/** 위치 목록을 위 순서대로. 목록에 없는 이름은 뒤에 가나다순으로 붙인다(이름을 버리지 않는다). */
export function sortAreas(areas: readonly string[]): string[] {
  const rank = (a: string) => {
    const i = AREA_ORDER.indexOf(a as (typeof AREA_ORDER)[number]);
    return i < 0 ? AREA_ORDER.length : i;
  };
  return [...areas].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "ko"));
}

// (역할 표기·역할별 분해·역할 필터는 2026-11-13 철수 — 이용 기록은 개발자 본인의 기록만 남는다.)

/** This namespace counts explicit operations, never personal contents. Unknown
 * controls still require registeredActivityTarget before they may be sent. */
export function isCompanionActivityTarget(target: string | null): boolean {
  if (target === null) return false;
  // Older delegated clicks could infer an ACT entry from a class. These
  // aliases have the same privacy boundary as the explicit control.
  const control = target.startsWith("auto:") ? target.slice(5).replace(/^\./, "") : target;
  const base = control.split("#", 1)[0];
  return base.startsWith("companion-") || base === "settings-companion-tab";
}

/** Storage allowlist shares the reviewed UI dictionary. Unknown options collapse to their control. */
export function registeredActivityTarget(target: string): string | null {
  if ([ROUTE, SECTION, ACT].some((dict) => Object.hasOwn(dict, target))) return target;
  if (["/studio/timelines", "/studio/search-dictionary", "/replay", "editor"].includes(target)) return target;
  if (/^\/replay\/20\d{2}-\d{2}-\d{2}$/.test(target)) return "/replay";
  // 동적 조각 화면(/studio/ambient-art/<자리>, /studio/calendar/<y>/<m>)은 접은 이름으로 남긴다.
  const canonRoute = canonRouteTarget(target);
  if (canonRoute !== target && Object.hasOwn(ROUTE, canonRoute)) return canonRoute;
  if (Object.hasOwn(OPTION_NAME, target)) return target;
  if (target.startsWith("auto:")) {
    const raw = target.slice(5);
    if (isCompanionActivityTarget(target)) return registeredActivityTarget(raw.replace(/^\./, ""));
    if (Object.hasOwn(AUTO, raw) || Object.hasOwn(ACT, raw.replace(/^\./, ""))) return target;
    return null;
  }
  const separator = target.indexOf("#");
  if (separator > 0) {
    const base = target.slice(0, separator), option = target.slice(separator + 1);
    if (!Object.hasOwn(ACT, base)) return null;
    if (isCompanionActivityTarget(base)) return Object.hasOwn(ACT[base].opts ?? {}, option) ? target : base;
    return Object.hasOwn(ACT[base].opts ?? {}, option) || Object.hasOwn(OPTION_NAME, option) ? target : base;
  }
  return null;
}
