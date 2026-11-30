/** Bounded native mouse cursor: no frame loop or change to captured ink. */
export function mousePenFootprint(width: number, pressure = 0.8): number {
  const p = Number.isFinite(pressure) ? Math.max(0, Math.min(1, pressure)) : 0.8;
  // Same pressure scale as drawPenIncremental; quarter-pixel cursor cache steps.
  return Math.round(width * (0.45 + p * 0.85) * 4) / 4;
}
/**
 * 펜·형광펜 커서 = 실제로 그려질 굵기와 색의 점 하나(포토샵·프로크리에이트의 붓 크기 커서).
 * 펜 그림을 원 끝에 붙이던 옛 모양은 펜도 굵기 표시도 아닌 어중간한 것으로 읽혔다(2026-11-30 소유자).
 * 가는 굵기(지름 10px 미만)는 점이 작아 놓치기 쉬우니 바깥에 십자 눈금 네 개를 둔다 — 눈금은 점에 닿지 않는다.
 */
export function mouseInkCursor(tool: 'pen' | 'hl', width: number, color: string): string {
  const diameter = Math.min(96, Math.max(1, Number.isFinite(width) ? width : 1));
  const center = Math.max(22, Math.ceil(diameter / 2) + 2);
  const size = center * 2;
  const ink = /^#[0-9a-f]{6}$/i.test(color) ? color : '#4b4468';
  const r = diameter / 2;
  const ticks = diameter < 10
    ? [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => {
        const a = r + 4, b = r + 9;
        const line = `x1='${center + dx * a}' y1='${center + dy * a}' x2='${center + dx * b}' y2='${center + dy * b}' stroke-linecap='round'`;
        return `<line ${line} stroke='white' stroke-width='3'/><line ${line} stroke='#4b4468' stroke-width='1.2'/>`;
      }).join('')
    : '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><circle cx='${center}' cy='${center}' r='${r}' fill='none' stroke='white' stroke-width='2.5'/><circle cx='${center}' cy='${center}' r='${r}' fill='${ink}' fill-opacity='${tool === 'hl' ? '.3' : '.6'}' stroke='#4b4468' stroke-width='1'/>${ticks}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${center} ${center}, crosshair`;
}
