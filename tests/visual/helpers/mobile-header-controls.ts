import { expect } from "@playwright/test";

type Box = { x: number; y: number; right: number; bottom: number };
export type HeaderControl = Box & {
  name: string | null | undefined; width: number; height: number; hit: boolean;
  monthTitle: boolean; themeToggle: boolean; ink: Box | null;
};

/** Browser-side measurement of the phone header's real buttons. Pass it to
 * `locator.evaluateAll`; it is self-contained and reads layout only. `ink` is
 * the union of the control's painted text glyphs (null for icon buttons). */
export function measureHeaderControls(nodes: (HTMLElement | SVGElement)[]): HeaderControl[] {
  return nodes.filter(node => node.getBoundingClientRect().width > 0).map(node => {
    const r = node.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), glyphs: DOMRect[] = [];
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const range = document.createRange(); range.selectNodeContents(text);
      glyphs.push(...[...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0));
    }
    return {
      name: node.getAttribute("aria-label") ?? node.textContent?.trim(), x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom,
      hit: Boolean(hit && (hit === node || node.contains(hit))),
      monthTitle: node.matches('[data-act="month-title"]'), themeToggle: node.matches('[data-act="studio-theme-toggle"],[data-act="theme-toggle"]'),
      ink: glyphs.length ? { x: Math.min(...glyphs.map(g => g.left)), y: Math.min(...glyphs.map(g => g.top)), right: Math.max(...glyphs.map(g => g.right)), bottom: Math.max(...glyphs.map(g => g.bottom)) } : null
    };
  });
}

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));

/** Every visible header button is a 44px target that receives its own centre
 * tap, and no two buttons share space.
 *
 * One pair is measured differently. Since 6bd60358 (2026-11-13, UI_RULES
 * "Header settings + theme toggle"; public-poster.css "밝기 토글 … 설정 단추와 같은
 * 칸, 바로 오른쪽(44 + 간격 8)") the theme toggle is seated over the blank leading
 * 44px of the wide month-title button. For exactly that pair the rule is the
 * one the stylesheet gives for folding the toggle at ≤340px: it must not touch
 * the title's ink. Every other pair stays box to box. */
export function expectHeaderControlsUsable(controls: HeaderControl[]) {
  for (const [index, control] of controls.entries()) {
    expect(control.width, String(control.name)).toBeGreaterThanOrEqual(44);
    expect(control.height, String(control.name)).toBeGreaterThanOrEqual(44);
    expect(control.hit, String(control.name)).toBe(true);
    for (const previous of controls.slice(0, index)) {
      const pair = [control, previous], title = pair.find(item => item.monthTitle), toggle = pair.find(item => item.themeToggle);
      if (title && toggle) expect(title.ink, "month title has measurable ink").not.toBeNull();
      const [a, b]: Box[] = title && toggle ? [title.ink!, toggle] : pair;
      expect(overlap(a, b), `${control.name}/${previous.name} must not overlap`).toBe(0);
    }
  }
}
