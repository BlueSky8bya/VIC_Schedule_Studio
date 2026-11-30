// 늦게 불러오는 부품(밥통·검색·이 달 기록·설정·최초공개 무대 등)의 스타일을 **첫 화면 스타일에 미리 싣는다**.
//
// 왜: 이 React는 새 스타일 파일을 단 화면 갱신을 그 파일이 다 내려올 때까지 붙잡아 두고, 그동안 들어온 다른 갱신
// (방금 누른 버튼 포함)도 같이 붙잡는다. 늦게 불러오는 부품이 제 스타일 파일을 달고 오면, 그 부품이 처음 뜨는 순간
// 화면 전체가 "눌렀는데 안 바뀜" 상태가 된다 — 2026-11-30 실측: 그림판에서 도구를 바꾼 직후 그은 획이 이전 도구로
// 그려졌다(145바이트짜리 밥통 장난감 스타일을 기다리는 동안). 스타일이 처음부터 실려 있으면 기다릴 것이 없다.
//
// 규칙: 늦게 불러오는 부품(next/dynamic · import())이 쓰는 CSS는 여기에 한 줄 더한다. 이 파일은 첫 화면이 정적으로
// 가져온다 — 편집실은 app/(studio)/layout.tsx, 시청자 화면은 components/poster/public-poster.tsx.
// 검사: tests/visual/lazy-styles.spec.ts(빌드 결과에서 '늦게 오는 스타일 파일'이 하나도 없어야 한다).
// 순서: 예전에도 이 스타일들은 기본 스타일 뒤에 붙었다 — 그래서 가져오는 쪽에서도 기본 스타일 **뒤**에 둔다.
import "@/components/poster/public-event-calendar.css";
import "@/components/shared/rhh-select.css";
import "@/components/shared/popover-return-grip.css";
import "@/components/poster/premiere/premiere-stage.css";
import "@/components/poster/public-record.css";
import "@/components/poster/public-search-kind.css";
import "@/components/studio/insights-charts.css";
import "@/components/poster/viewer-companion/viewer-companion.css";
import "@/components/poster/viewer-companion/companion-toys.css";
import "@/components/poster/viewer-companion/companion-toy-art.css";
import "@/components/poster/viewer-companion/companion-discovery-flight.css";
import "@/components/poster/viewer-companion/companion-meadow-walk.css";
