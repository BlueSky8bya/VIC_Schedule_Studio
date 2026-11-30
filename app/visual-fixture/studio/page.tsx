import { notFound } from "next/navigation";
import { agendaContinuityFixture, agendaFrameFixture, readingContextFixture, supportContextFixture } from "../support-context";
// 실제 /studio는 (studio)/layout.tsx가 이 CSS들을 선로드한다 — fixture는 그 레이아웃 밖이라
// 직접 가져와야 프로덕션 빌드에서도 실물과 같은 스타일로 렌더된다(dev는 CSS를 전부 실어 가려짐).
// poster CSS도 필요: 편집실 모바일 아젠다(.agenda/.agenda-rail 골격)가 포스터 CSS의 기본
// 규칙을 공유한다 — 없으면 레일과 목록이 세로로 쌓여 실물과 다르게 보인다(실측).
import "@/components/studio/studio-shell.css";
import "@/components/studio/broadcast-panel.css";
import "@/components/poster/public-poster.css";
import "@/components/poster/poster-metal-water.css";
import "@/components/lazy-styles";
import { StudioShell } from "@/components/studio/studio-shell";
import { isSeasonKey } from "@/components/shared/ambient/registry";
import { isBiomeKey } from "@/components/shared/ambient/world/biomes";
import { sampleStudioSchedule } from "@/lib/schedules/sample-data";
import { samplePublicScheduleData } from "@/lib/schedules/sample-public-data";
import { CALENDAR_PREVIEW_TITLE, CALENDAR_PREVIEW_SUBTITLE } from '@/lib/ui/calendar-preview-sample';
import { tentativeFixtureEvents } from "../tentative-events";
import { chainRuleFixtureEvents } from "../chain-rule-events";
import { buildPremiereFixture } from "@/lib/schedules/premiere-fixture";
import { getTodayKst } from "@/lib/calendar/month";

// 비주얼/E2E 테스트 전용 fixture — 고정 샘플 데이터로 편집실 셸을 렌더한다(인증·DB 없이).
// 오버레이 스택(시청자 미리보기 → '이 달 기록' 시트) 회귀를 브라우저에서 실측하기 위한 페이지.
// `VISUAL_TEST_FIXTURE=1`일 때만 열리고, 프로덕션(플래그 없음)에서는 404 → 실사용자에게 안 노출.
export const dynamic = "force-dynamic";

export default async function VisualStudioFixture({
  searchParams,
}: {
  searchParams?: Promise<{ viewer?: string; role?: string; panel?: string; ambient?: string; hour?: string; weather?: string; y?: string; m?: string; biome?: string; chain?: string; tent?: string; premiere?: string; companionDrag?: string; supportUX?: string; chainRule?: string; motion?: string }>;
}) {
  if (process.env.VISUAL_TEST_FIXTURE !== "1") {
    notFound();
  }
  const sp = await searchParams;
  const typographyOnly = ['preview-text','title-only','span-only'].includes(sp?.supportUX ?? '') ? {
    year: 2026, month: 6, focusDate: '2026-06-04', events: [{ ...samplePublicScheduleData.events[0],
      publicTitle: CALENDAR_PREVIEW_TITLE + (sp?.supportUX === 'preview-text' ? '\n' + CALENDAR_PREVIEW_SUBTITLE : ''), startsAt: '2026-06-04T20:00:00+09:00', endsAt: '2026-06-04T23:00:00+09:00',
      ...(sp?.supportUX === 'span-only' ? { endDateKey: '2026-06-06', endsAt: '2026-06-06T23:00:00+09:00' } : {}) }]
  } : null;
  const cozy = typographyOnly ?? (sp?.supportUX === "continuity" ? agendaContinuityFixture() : sp?.supportUX === "reading" ? readingContextFixture() : sp?.supportUX === "cozy" ? supportContextFixture() : sp?.supportUX === "frame-none" ? agendaFrameFixture() : null);
  // The studio retains teaser=true after release and needs a masked edit entry
  // before release. The public preview receives only the resolved fixture data.
  const cozyStudioEvents = cozy && sp?.supportUX === "cozy" ? [
    ...cozy.events.map(event => event.id === "cozy-period-vote"
      ? { ...event, teaser: true, teaserRevealAt: new Date(Date.now() - 60_000).toISOString() } : event),
    { ...cozy.events[0], id: "cozy-hidden-support", startsAt: `${cozy.focusDate}T20:00:00+09:00`,
      publicTitle: "STUDIO_HIDDEN_SUPPORT_CANARY", supportUrl: "https://example.com/hidden-support",
      teaser: true, teaserRevealAt: new Date(Date.now() + 24 * 3600000).toISOString(), sortOrder: 2 }
  ] : undefined;
  const premiereSeconds = Number(sp?.premiere);
  const at = Date.now();
  const teaser = premiereSeconds > 0 ? buildPremiereFixture(at, [premiereSeconds], at).entries[0].event : null;
  const premiereSchedule = teaser ? { ...sampleStudioSchedule,
    events: [...sampleStudioSchedule.events, { ...teaser, publicTitle: "STUDIO_ONLY_PREMIERE_CANARY" }],
    viewerModePreview: { ...sampleStudioSchedule.viewerModePreview, events: [...sampleStudioSchedule.viewerModePreview.events, teaser] }
  } : null;
  const viewer = sp?.viewer === "1";
  // 역할별 화면 회귀 검증용(developer/owner — 매니저 철수 2026-09-04). viewer는 (studio) 가드 대상이라 제외.
  const role = sp?.role === "developer" ? sp.role : "owner";
  const panel = sp?.panel === "tags" ? sp.panel : undefined;
  // ambient=spring|summer|autumn|winter → 계절 레이어 강제(ADR-0017 검증용). 없으면 오늘(KST) 절기.
  const ambient = isSeasonKey(sp?.ambient) ? sp.ambient : undefined;
  // hour=13.5 · weather=rain|snow|fog|wind|cloud|clear → 세계 강제(띠·날씨). day는 2026-09-05 연대기 철거로 없앴다.
  const hour = sp?.hour !== undefined && Number.isFinite(Number(sp.hour)) ? Number(sp.hour) : undefined;
  const weatherKeys = ["clear", "cloud", "rain", "snow", "fog", "wind"] as const;
  const weather = weatherKeys.find((k) => k === sp?.weather);
  // biome=pond → 시작 바이옴(PLAN-004 검증 — 감상 모드에서 방향키 없이 바로 그 화면).
  const biome = isBiomeKey(sp?.biome) ? sp.biome : undefined;
  const worldForce = hour !== undefined || weather || biome ? { hour, weather, biome } : undefined;
  // y=2025&m=11 → 보는 달 강제(계절도 흔적도 **달**에서 나온다). 기본 2026-06.
  const y = sp?.y !== undefined && /^\d{4}$/.test(sp.y) ? Number(sp.y) : 2026;
  const m = sp?.m !== undefined && /^\d{1,2}$/.test(sp.m) && Number(sp.m) >= 1 && Number(sp.m) <= 12 ? Number(sp.m) : 6;
  const supportUxEvents = [undefined, "2026-06-19", "2026-06-22"].map((endDateKey, index) => ({
    id: `fixture-support-ux-${index}`, startsAt: "2026-06-19T00:00:00+09:00", endDateKey,
    isAllDay: true, isSupport: true, supportKind: "period" as const, supportUrl: "https://example.com/fixture",
    publicTitle: ["하루 안내", "같은 날 종료 안내", "여러 날 안내"][index], status: "scheduled" as const,
    visibilityScope: "public" as const, category: "stream" as const, tagIds: [], primaryTagIds: [], sortOrder: index
  }));
  // motion=1 → 끌기·놓기 움직임 불변식 검사용 묶음(tests/visual/studio-motion-invariants.spec.ts, UI-52).
  // 실제로 문제가 났던 모양을 그대로 옮긴다(2026-11 20~22일): 토→일 줄바뀜을 넘는 이어진 일정 셋 + 같은 칸의 혼자 일정,
  // 같은 칸 두 장(순서 바꾸기), 빈 칸. 샘플 일정 없이 이것만 — 다른 fixture가 바뀌어도 이 검사가 흔들리지 않게.
  if (sp?.motion === "1") {
    const mk = (id: string, day: string, sortOrder: number, publicTitle: string, linkNext?: string) => ({
      id, startsAt: `2026-06-${day}T00:00:00+09:00`, isAllDay: true, publicTitle, status: "scheduled" as const,
      visibilityScope: "public" as const, category: "stream" as const, tagIds: ["tag-big-server"],
      primaryTagIds: ["tag-big-server"], sortOrder, linkNext
    });
    const events = [
      mk("m-a1", "16", 1, "모션 첫째"), mk("m-a2", "16", 2, "모션 둘째\n본문 한 줄"),
      mk("m-c19", "19", 1, "모션 이어짐\n첫째 줄\n둘째 줄", "m-c20"), mk("m-solo", "19", 2, "모션 혼자"),
      mk("m-c20", "20", 1, "모션 이어짐\n이틀째", "m-c21"), mk("m-c21", "21", 1, "모션 이어짐\n사흘째")
    ];
    return (
      <StudioShell
        actor={{ email: "fixture-owner@example.com", isAuthenticated: true, role: "owner" }}
        schedule={{ ...sampleStudioSchedule, events, viewerModePreview: { ...sampleStudioSchedule.viewerModePreview, events } }}
        initialView={{ year: 2026, month: 6 }} initialViewerMode={false} initialNarrow={false}
      />
    );
  }
  return (
    <StudioShell
      ambientForce={ambient}
      ambientWorldForce={worldForce}
      actor={{
        email: "fixture-owner@example.com",
        isAuthenticated: true,
        role
      }}
      schedule={
        cozy ? { ...sampleStudioSchedule, events: cozyStudioEvents ?? cozy.events,
          viewerModePreview: { ...sampleStudioSchedule.viewerModePreview, events: cozy.events }
        } : premiereSchedule ?? (sp?.supportUX === "1" ? {
          ...sampleStudioSchedule,
          events: [...sampleStudioSchedule.events, ...supportUxEvents],
          viewerModePreview: { ...sampleStudioSchedule.viewerModePreview, events: [...sampleStudioSchedule.viewerModePreview.events, ...supportUxEvents] }
        } : sp?.companionDrag === "1" ? {
          ...sampleStudioSchedule,
          // A past-month start beside the existing period fixture. Up-support
          // expires against actual KST today even in old calendar months, so
          // this synthetic fixture alone ends today. There are no DB writes.
          events: [...sampleStudioSchedule.events, {
            id: "companion-drag-support", startsAt: "2026-06-15T00:00:00+09:00", endDateKey: getTodayKst(),
            isAllDay: true, isSupport: true, supportKind: "up" as const, supportUrl: "https://example.com/companion-support",
            publicTitle: "동행 업 도움 fixture", status: "scheduled" as const, visibilityScope: "public" as const,
            category: "stream" as const, tagIds: [], primaryTagIds: [], sortOrder: 0
          }]
        } : (
        // chain=1 → 6/8·6/9·6/10에 이어진 일정 셋(linkNext) 주입 — 체인 선택 링·이음변 회귀 실측용(2026-09-27).
        sp?.chain === "1"
          ? {
              ...sampleStudioSchedule,
              events: [
                ...sampleStudioSchedule.events,
                ...["08", "09", "10"].map((d, i) => ({
                  id: `chain-${d}`,
                  startsAt: `2026-06-${d}T20:00:00+09:00`,
                  endsAt: `2026-06-${d}T23:00:00+09:00`,
                  isAllDay: false,
                  publicTitle: `체인 ${i + 1}일차`,
                  status: "scheduled" as const,
                  visibilityScope: "public" as const,
                  category: "stream" as const,
                  tagIds: ["tag-big-server"],
                  primaryTagIds: ["tag-big-server"],
                  sortOrder: 1,
                  linkNext: i < 2 ? `chain-${["08", "09", "10"][i + 1]}` : undefined
                })),
                // 아직 안 풀린 떡밥 하나(6/12) — 떡밥 점선·선택 링 겹침 회귀 실측용.
                {
                  id: "fixture-teaser-studio",
                  startsAt: "2026-06-12T20:00:00+09:00",
                  endsAt: "2026-06-12T23:00:00+09:00",
                  isAllDay: false,
                  publicTitle: "떡밥 테스트",
                  status: "scheduled" as const,
                  visibilityScope: "public" as const,
                  category: "stream" as const,
                  tagIds: ["tag-big-server"],
                  primaryTagIds: ["tag-big-server"],
                  sortOrder: 1,
                  teaser: true,
                  teaserRevealAt: new Date(Date.now() + 86_400_000 * 3).toISOString()
                }
              ]
            }
          : sp?.tent === "1"
            ? // tent=1 → 6/16~19에 미정·떡밥 비교 묶음 — 미정 표시 회귀 실측용(2026-10-05).
              { ...sampleStudioSchedule, events: [...sampleStudioSchedule.events, ...tentativeFixtureEvents(false)] }
            : sp?.chainRule === "1"
            ? // chainRule=1 → 이어진 일정 잇기 규칙 실측 묶음(2026-11-16) — 편집실·시청자 미리보기 둘 다.
              {
                ...sampleStudioSchedule,
                events: [...sampleStudioSchedule.events, ...chainRuleFixtureEvents()],
                viewerModePreview: {
                  ...sampleStudioSchedule.viewerModePreview,
                  events: [...sampleStudioSchedule.viewerModePreview.events, ...chainRuleFixtureEvents()]
                }
              }
            : sampleStudioSchedule)
        )
      }
      initialView={{ year: cozy?.year ?? y, month: cozy?.month ?? m }}
      initialViewerMode={viewer}
      initialNarrow={false}
      initialPanel={panel}
    />
  );
}
