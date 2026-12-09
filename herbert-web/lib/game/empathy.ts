/**
 * The line shown under the score for the player's empathy (0–5, see give_empathy
 * in the ink). The narrative team writes the final wording: edit the `line`s
 * below, or change the ranges. Placeholder text until then.
 */
export interface EmpathyRange {
  /** Inclusive range of the empathy score this line is for. */
  from: number;
  to: number;
  line: string;
}

export const EMPATHY_RANGES: EmpathyRange[] = [
  { from: 0, to: 1, line: "Herbert didn’t feel very heard today. [placeholder]" },
  { from: 2, to: 3, line: "Herbert felt listened to some of the time. [placeholder]" },
  { from: 4, to: 5, line: "Herbert felt heard and cared for. [placeholder]" },
];

export function empathyLine(empathy: number): string {
  const value = Math.round(empathy);
  return (EMPATHY_RANGES.find((r) => value >= r.from && value <= r.to) ?? EMPATHY_RANGES[0]).line;
}
