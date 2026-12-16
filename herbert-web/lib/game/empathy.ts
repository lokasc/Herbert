/**
 * The line shown under the score for the player's empathy (-5 to 5, see
 * give_empathy in the ink). Five levels, very negative to very positive: edit
 * the `line`s below, or change the ranges.
 */
export interface EmpathyRange {
  /** Inclusive range of the empathy score this line is for. */
  from: number;
  to: number;
  line: string;
}

export const EMPATHY_RANGES: EmpathyRange[] = [
  {
    from: -5,
    to: -4,
    line: "Unacceptable. Herbert did not feel heard at all and left your care feeling terrible about both himself and his health. Try to treat your patient with kindness as much as you can.",
  },
  {
    from: -3,
    to: -2,
    line: "Needs improvement. Herbert left your care feeling worse about his condition. Try to take his feelings into consideration, especially when interacting with him.",
  },
  {
    from: -1,
    to: 1,
    line: "Nice try! Herbert left feeling no better or worse after your entire interaction. Try to be a little more considerate of his emotions next time.",
  },
  {
    from: 2,
    to: 3,
    line: "Good effort! Herbert thinks you were quite empathetic, but there might still be more room for improvement.",
  },
  {
    from: 4,
    to: 5,
    line: "Great job! Herbert felt heard throughout your entire interaction and left your care feeling very reassured.",
  },
];

export function empathyLine(empathy: number): string {
  const value = Math.round(empathy);
  return (EMPATHY_RANGES.find((r) => value >= r.from && value <= r.to) ?? EMPATHY_RANGES[2]).line;
}
