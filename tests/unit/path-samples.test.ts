import { describe, expect, it } from "vitest";
import { samplePath } from "@/lib/calendar/path-samples";

// 빛 바퀴의 점 찍기 — 화면 없이 셈으로(2026-11-29: getPointAtLength가 놓는 순간 멈춤의 60%였다).
describe("samplePath", () => {
  it("walks straight edges at the given spacing and always ends on the last point", () => {
    const { pts, len } = samplePath("M0,0 L10,0 L10,5", 2);
    expect(len).toBeCloseTo(15);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[1]).toEqual({ x: 2, y: 0 });
    expect(pts[5]).toEqual({ x: 10, y: 0 });
    expect(pts[6]).toEqual({ x: 10, y: 2 });
    expect(pts[pts.length - 1]).toEqual({ x: 10, y: 5 });
    for (let i = 1; i < pts.length - 1; i += 1) {
      expect(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)).toBeCloseTo(2);
    }
  });
  it("follows a rounded corner (Q) and closes with Z", () => {
    // 10×10 square with r=2 corners, the roundedPath shape.
    const d = "M2,0 L8,0 Q10,0 10,2 L10,8 Q10,10 8,10 L2,10 Q0,10 0,8 L0,2 Q0,0 2,0 Z";
    const { pts, len } = samplePath(d, 1);
    // four 6px edges + four quarter-ish curves (a quadratic r=2 corner is ~3.25px long)
    expect(len).toBeGreaterThan(24 + 4 * 3.1);
    expect(len).toBeLessThan(24 + 4 * 3.4);
    // every point stays inside the square and off the rounded corner's outer tip (the curve passes 0.71px inside it)
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-9);
      expect(p.x).toBeLessThanOrEqual(10 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(-1e-9);
      expect(p.y).toBeLessThanOrEqual(10 + 1e-9);
      expect(Math.hypot(p.x - 10, p.y)).toBeGreaterThan(0.7);
    }
    const end = pts[pts.length - 1];
    expect(end.x).toBeCloseTo(2);
    expect(end.y).toBeCloseTo(0);
  });
  it("reads the two-decimal, comma-and-space form the outline builders emit", () => {
    const { pts, len } = samplePath("M10.00,5.00 L0.00,5.00 Q0.00,5.00 0.00,5.00 L0.00,0.00 Q0.00,0.00 0.00,0.00 L10.00,0.00 Q10.00,0.00 10.00,0.00", 2);
    expect(len).toBeCloseTo(25);
    expect(pts[pts.length - 1]).toEqual({ x: 10, y: 0 });
  });
  it("returns nothing for an empty path", () => {
    expect(samplePath("", 2)).toEqual({ pts: [], len: 0 });
  });
});
