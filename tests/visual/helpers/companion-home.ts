import { expect, type Locator, type Page } from "@playwright/test";
import { COMPANION_HOME_FLOOR_INSET } from "@/lib/ui/viewer-companion/food";
import { COMPANION_PERSONALITY_NAMES, type CompanionPersonality } from "@/lib/ui/viewer-companion/preferences";
import { companionFloorPlacementSamplePasses157, type CompanionFloorPlacementSample157 } from "./companion-floor-placement-157";

type HomeInput = "pointer" | "touch" | "keyboard";
type CareAction = "쓰다듬기" | "옮길 곳 고르기" | "여기서 낮잠" | "남은 밥 치우기";
const home = (page: Page) => page.getByRole("region", { name: "빅타민 집", exact: true });

export async function openCompanionHome(page: Page, input: HomeInput = "pointer") {
  const launcher = page.getByRole("button", { name: "빅타민 집 열기", exact: true });
  await expect.poll(async () => await home(page).isVisible() || await launcher.isVisible()).toBe(true);
  if (!await home(page).isVisible()) {
    if (input === "keyboard") { await launcher.focus(); await launcher.press("Enter"); }
    else if (input === "touch") await launcher.tap();
    else await launcher.click();
  }
  await expect(home(page)).toBeVisible();
  await expect(home(page)).toHaveCount(1);
  return home(page);
}

/** A full document now chooses its own personality. Scenario setup uses the
 * real radio, preserving that product rule instead of seeding its selection. */
export async function chooseCompanionPersonality(page: Page, personality: CompanionPersonality) {
  const room = await openCompanionHome(page);
  await room.getByRole("button", { name: "빅타민 수첩 열기", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "빅타민 수첩", exact: true });
  // Stage 3: the character controls are on the page the book opens on.
  const option = dialog.getByRole("radiogroup", { name: "빅타민 성격", exact: true }).getByRole("radio", { name: COMPANION_PERSONALITY_NAMES[personality], exact: true });
  await option.click(); await expect(option).toHaveAttribute("aria-checked", "true");
  await dialog.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(dialog).toBeHidden(); await page.mouse.move(2, 2);
}

/** Viewport position of a fixed companion node (`.vc-companion`, `.vc-food`,
 * `.vc-toy`, `.vc-bed-foreground`) from its transform, as older specs read it
 * with `new DOMMatrixReadOnly(getComputedStyle(node).transform)`. Since
 * 2026-10-20/25 a node on the sofa (`data-native-sofa`) or on the home floor
 * (`data-native-item-anchor`) is laid out from an anchored `left` / `top`, and
 * its transform is only the offset from that origin, so the bare matrix is off
 * by the room's position (hundreds of px). Adding the computed `left` / `top`
 * (both `0px` everywhere else) gives the same top-left in every state.
 * Inside a `page.evaluate` sampler use the same two terms inline:
 * `matrix.m41 + (parseFloat(css.left) || 0)`, `matrix.m42 + (parseFloat(css.top) || 0)`. */
export async function companionNodeOrigin(node: Locator) {
  return node.evaluate(element => {
    const css = getComputedStyle(element), matrix = new DOMMatrixReadOnly(css.transform);
    return { x: matrix.m41 + (parseFloat(css.left) || 0), y: matrix.m42 + (parseFloat(css.top) || 0) };
  });
}

type CalendarSurface = "viewer" | "studio";
const CALENDAR_CARDS: Record<CalendarSurface, string> = {
  viewer: ".public-event[data-eventid]:not(.teaser):not(.is-support),.agenda-event[data-eventid]:not(.teaser),.agenda-item[data-eventid]:not(.teaser)",
  studio: "[data-companion-event='ordinary'][data-eventid]",
};

/** The explicit keyboard placement (`p`, then one real click). `point` is the
 * foot: its centre x and a y a little above the support it should land on. */
export async function placeCompanionAt(page: Page, point: { x: number; y: number }, platform?: RegExp) {
  const pet = page.locator(".vc-companion"), actor = pet.locator(".vc-actor");
  await actor.focus(); await actor.press("p"); await expect(pet).toHaveAttribute("data-placing", "");
  await page.mouse.click(point.x, point.y); await page.mouse.move(2, 2);
  await expect(pet).not.toHaveAttribute("data-placing"); await expect(pet).not.toHaveAttribute("data-state", "jump", { timeout: 8000 });
  if (platform) await expect(pet).toHaveAttribute("data-platform", platform);
}

/** A fresh companion now begins inside its home (sofa or home floor, since
 * 2026-10-19), not on a calendar ledge. A spec that needs the old calendar
 * start puts it on the first real ordinary card whose top has room for the
 * whole body and no control under it. Returns that card and the foot point. */
export async function placeCompanionOnCalendarCard(page: Page, surface: CalendarSurface = "viewer") {
  const selector = CALENDAR_CARDS[surface];
  const target = await page.evaluate(selector => {
    const pet = document.querySelector(".vc-companion")!.getBoundingClientRect(), size = pet.width || 92, half = size * .38 + 4, height = size * .76 + 4;
    const shown = (node: Element) => { const r = node.getBoundingClientRect(), css = getComputedStyle(node); return r.width > 0 && r.height > 0 && css.visibility === "visible" && css.display !== "none"; };
    const controls = [...document.querySelectorAll("button,a[href],input,select,textarea,[role=button],.vc-home,.vc-home-launcher")]
      .filter(node => shown(node) && !node.matches(`${selector},.public-day,.agenda-day,.studio-day`) && !node.closest(".vc-companion")).map(node => node.getBoundingClientRect());
    const cards = [...document.querySelectorAll<HTMLElement>(selector)].filter(shown);
    for (const node of cards) {
      const rect = node.getBoundingClientRect();
      if (rect.width < size || rect.top < size + 60 || rect.top > innerHeight - 120) continue;
      for (const fraction of [.5, .25, .75]) {
        const x = rect.left + rect.width * fraction, y = rect.top - 18;
        if (x < size || x > innerWidth - size) continue;
        if (controls.some(control => control.left < x + half && control.right > x - half && control.top < rect.top && control.bottom > rect.top - height)) continue;
        if (document.elementFromPoint(x, rect.top + Math.min(4, rect.height / 2))?.closest(selector) !== node) continue;
        return { x, y, top: rect.top, eventId: node.dataset.eventid ?? "" };
      }
    }
    return null;
  }, selector);
  expect(target, "the fixture must show an ordinary card with a body-clear top").not.toBeNull();
  await placeCompanionAt(page, target!, /^card-\d+-top(?:-\d+)?$/);
  return target!;
}

/** Sofa/meal tests need a nearby real resident, not a random calendar start.
 * Use the same native placement and measured room-floor point as the contact
 * suite. The long, distance-dependent recall remains covered separately by
 * companion-committed-home.spec.ts; no product state or clock is supplied. */
export async function placeCompanionOnHomeFloor(page: Page) {
  const room = home(page), pet = page.locator(".vc-companion");
  const actor = pet.getByRole("button", { name: "빅타민 · 쓰다듬고 옮기기", exact: true });
  await expect(room).toBeVisible(); await expect(actor).toBeVisible();
  const identity = (await pet.elementHandle())!;
  // The room rides in with whatever opened it (the preview window, a panel that is unfolding): measured on the way,
  // its floor was 66px left of where it came to rest and the click put the pet off the floor's edge. Take the
  // measurements only once the floor's box has been the same for ten painted frames.
  await room.locator(".vc-home-floor").evaluate(floor => new Promise<void>(resolve => {
    let last = "", same = 0;
    const frame = () => { const r = floor.getBoundingClientRect(), now = [r.x, r.y, r.width, r.height].join(); same = now === last ? same + 1 : 0; last = now; if (same >= 10) resolve(); else requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }));
  const bed = (await room.locator(".vc-plush-bed").boundingBox())!, floor = (await room.locator(".vc-home-floor").boundingBox())!;
  const point = { x: bed.x + bed.width / 2, y: floor.y + floor.height - COMPANION_HOME_FLOOR_INSET - 8 };
  await actor.focus(); await actor.press("p"); await expect(pet).toHaveAttribute("data-placing", "");
  await page.mouse.click(point.x, point.y); await page.mouse.move(2, 2);
  // Read every original condition in one browser frame. Separate retry
  // loops can miss a short floor stop and borrow idle from a later sofa trip.
  const floorNode = (await room.locator(".vc-home-floor").elementHandle())!;
  const observations: CompanionFloorPlacementSample157[] = [];
  try {
    await expect.poll(async () => {
      const sample = await page.evaluate(({ expected, floor, inset }) => {
        const node = document.querySelector(".vc-companion"), body = node?.getBoundingClientRect(), plane = floor.getBoundingClientRect();
        const platform = node?.getAttribute("data-platform") ?? "", state = node?.getAttribute("data-state") ?? "";
        const feet = body?.bottom ?? NaN, floorFeet = plane.bottom-inset;
        return { at: performance.now(), sameActor: expected.isConnected && floor.isConnected && node === expected,
          placingReleased: Boolean(node && !node.hasAttribute("data-placing")), platform, floorPlatform: /^companion-home-floor(?:-\d+)?$/.test(platform),
          state, notJump: Boolean(node && state !== "jump"), feet, floorFeet, feetError: Math.abs(feet-floorFeet) };
      }, { expected: identity, floor: floorNode, inset: COMPANION_HOME_FLOOR_INSET });
      observations.push(sample);
      return companionFloorPlacementSamplePasses157(sample);
    }, { timeout: 5000, intervals: [35] }).toBe(true);
  } finally { await floorNode.dispose(); }
  expect(await identity.evaluate(node => node.isConnected && node === document.querySelector(".vc-companion"))).toBe(true);
  return { point, observations };
}

/** Preserve the callers' care intent through the public direct interactions.
 * No removed menu, DOM dispatch, fake clock or product debug hook. */
export async function chooseCompanionCare(page: Page, action: CareAction, input: HomeInput = "pointer") {
  const actor = page.getByRole("button", { name: "빅타민 · 쓰다듬고 옮기기", exact: true });
  await expect(actor).toBeVisible();
  if (action === "남은 밥 치우기") {
    await openCompanionHome(page, input);
    const bin = home(page).getByRole("button", { name: "음식 버리기", exact: true });
    if (input === "keyboard") { await bin.focus(); await bin.press("Enter"); }
    else if (input === "touch") await bin.tap();
    else await bin.click();
  } else if (action === "쓰다듬기") {
    if (input === "keyboard") { await actor.focus(); await actor.press("Enter"); }
    else if (input === "touch") await actor.tap();
    else await actor.click();
  } else {
    // Placement is an explicit keyboard alternative; pointer input uses drag.
    await actor.focus(); await actor.press(action === "옮길 곳 고르기" ? "p" : "n");
  }
  await expect(page.getByRole("menu", { name: "빅타민 돌보기", exact: true })).toHaveCount(0);
}
