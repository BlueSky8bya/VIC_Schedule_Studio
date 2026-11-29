import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterMotion, holdMotion, motionBusy } from "@/lib/ui/motion-gate";

// 움직임 문(UI-52) — 카드가 손에 들려 있거나 미끄러지는 동안 급하지 않은 일은 기다린다.
describe("motion gate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      id += 1;
      setTimeout(() => cb(performance.now()), 16);
      return id;
    });
  });
  afterEach(() => {
    vi.runAllTimers();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("runs a job at once when nothing is moving", () => {
    const job = vi.fn();
    afterMotion(job);
    expect(job).toHaveBeenCalledTimes(1);
  });

  it("holds jobs while a motion is held and runs them after release, one per frame", () => {
    const hold = holdMotion();
    expect(motionBusy()).toBe(true);
    const order: string[] = [];
    afterMotion(() => order.push("a"));
    afterMotion(() => order.push("b"));
    vi.advanceTimersByTime(200);
    expect(order).toEqual([]);
    hold.release();
    expect(motionBusy()).toBe(false);
    vi.advanceTimersByTime(17);
    expect(order).toEqual(["a"]);
    vi.advanceTimersByTime(17);
    expect(order).toEqual(["a", "b"]);
  });

  it("waits for every overlapping motion (hand, then landing, then slide)", () => {
    const hand = holdMotion();
    const job = vi.fn();
    afterMotion(job);
    const slide = holdMotion();
    hand.release();
    vi.advanceTimersByTime(100);
    expect(job).not.toHaveBeenCalled();
    slide.release();
    vi.advanceTimersByTime(17);
    expect(job).toHaveBeenCalledTimes(1);
  });

  it("opens by itself if a motion never reports its end, unless it keeps renewing", () => {
    const lost = holdMotion(300);
    const job = vi.fn();
    afterMotion(job);
    vi.advanceTimersByTime(200);
    lost.keep();
    vi.advanceTimersByTime(200);
    expect(job).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(motionBusy()).toBe(false);
    expect(job).toHaveBeenCalledTimes(1);
  });

  it("a cancelled job never runs", () => {
    const hold = holdMotion();
    const job = vi.fn();
    const cancel = afterMotion(job);
    cancel();
    hold.release();
    vi.advanceTimersByTime(100);
    expect(job).not.toHaveBeenCalled();
  });
});
