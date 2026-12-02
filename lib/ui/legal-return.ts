// 일정표 맨 아래 줄에서 개인정보처리방침·이용약관으로 나갔다가 돌아올 때 보던 높이를 되돌리기 위한 자리표.
//
// 폰 일정표는 화면 한 장 안에서 날짜 목록(.agenda-flow)만 스크롤하는 틀이라, 브라우저의 뒤로가기 스크롤 복원이
// 닿지 않는다(문서 스크롤만 복원한다). 링크를 누르는 순간의 높이를 여기 적어 두고, 포스터가 다시 마운트될 때 한 번 꺼내 쓴다.
// 모듈 메모리 — 같은 문서 안의 화면 이동에서만 살아 있고, 새로고침하면 사라진다(그때는 맨 위가 맞다).
export type LegalReturn = {
  path: string;
  year: number;
  month: number;
  windowY: number;
  /** 폰 목록의 스크롤 높이. PC 달력(목록 없음)이면 null. */
  flowTop: number | null;
};

let held: LegalReturn | null = null;

export function holdLegalReturn(ticket: LegalReturn): void {
  held = ticket;
}

/** 한 번만 꺼낸다. 같은 주소·같은 달로 돌아왔을 때만 돌려준다(다른 달이면 그 높이는 뜻이 없다). */
export function takeLegalReturn(path: string, year: number, month: number): LegalReturn | null {
  const ticket = held;
  held = null;
  return ticket && ticket.path === path && ticket.year === year && ticket.month === month ? ticket : null;
}
