import { describe, expect, it } from "vitest";
import { scrollRowMore } from "@/lib/ui/use-scroll-row";

// 옆으로 미는 줄: 더 있는 쪽만 알린다. 넘치지 않으면 아무 표시도 없다.
describe("scrollRowMore", () => {
  it("says nothing when everything fits", () => {
    expect(scrollRowMore(0, 400, 400)).toBeNull();
    expect(scrollRowMore(0, 400, 400.6)).toBeNull(); // 소수 반올림 차이는 넘침이 아니다
  });
  it("points to the end at the start, both in the middle, the start at the end", () => {
    expect(scrollRowMore(0, 400, 1000)).toBe("end");
    expect(scrollRowMore(300, 400, 1000)).toBe("both");
    expect(scrollRowMore(600, 400, 1000)).toBe("start");
    expect(scrollRowMore(599.6, 400, 1000)).toBe("start"); // 끝에 거의 닿음
  });
});
