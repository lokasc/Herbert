/**
 * The end-of-case quiz.
 *
 * Questions, options and answer key: "MCQ" tab of the NPC Narrative doc.
 * Gating: only the questions that tab gives a VAR for are gated. The rest are
 * always asked.
 * Scoring: every question is worth 1. Score = correct / EVERY question x 100, so
 * a question the player never unlocked is not shown but still counts against them.
 *
 * `tierPoints` is NOT part of the score. It is the Systems Bible importance tier
 * (Diagnosis 5, Key finding 3, Supporting finding 2, Context 1) of the closest
 * bank question, shown in the debug panel for the team to discuss.
 */

export interface McqQuestion {
  id: string;
  prompt: string;
  options: string[];
  /** index into `options` */
  answer: number;
  /** Variable of the chart + interview ink that unlocks it; none = always asked. */
  unlockedBy?: string;
  /** Debug only, see above. */
  tierPoints: number;
}

export const MCQ: McqQuestion[] = [
  {
    id: "diet",
    prompt: "What is the primary reason why Herbert’s diet declined in quality?",
    options: [
      "His condition upset his stomach and made eating difficult.",
      "His wife passed away and she used to do all the cooking.",
      "He became addicted to frozen dinners, chips, and pizza.",
      "He used to cook often, but now it requires too much energy.",
    ],
    answer: 1,
    unlockedBy: "wife_topics_question",
    tierPoints: 1,
  },
  {
    id: "main-complaint",
    prompt: "What was the main complaint that Herbert came in for?",
    options: [
      "He has lower than normal oxygen levels.",
      "He is dealing with lightheadedness due to his smoking history.",
      "He has chest pain and frequent coughing at night.",
      "He is dealing with difficulty breathing.",
    ],
    answer: 3,
    unlockedBy: "main_complaint_topics_question",
    tierPoints: 2,
  },
  {
    id: "other-symptoms",
    prompt: "What additional symptoms did Herbert say he has noticed?",
    options: [
      "He has aches and pains in his legs.",
      "He has chest pressure and has been coughing.",
      "He has an irregular heart beat.",
      "He has not noticed anything else.",
    ],
    answer: 1,
    unlockedBy: "other_complaint_topics_question",
    tierPoints: 2,
  },
  {
    id: "drinking",
    prompt: "What is Herbert’s drinking history?",
    options: [
      "He only drinks orange juice and coke.",
      "He drinks beer only on weekends.",
      "He drinks alcohol daily since his wife’s death.",
      "He is cutting back on alcohol after his wife’s death.",
    ],
    answer: 2,
    unlockedBy: "drinking_topics_question",
    tierPoints: 1,
  },
  {
    id: "information",
    prompt: "How does Herbert prefer to receive medical information?",
    options: [
      "Using actual scientific terms.",
      "With straightforward plain explanations.",
      "In the most basic, elementary language.",
      "He doesn’t like to receive information at all.",
    ],
    answer: 1,
    tierPoints: 1,
  },
  {
    id: "fluid",
    prompt: "What factors have been causing Herbert to retain fluid?",
    options: [
      "He has been drinking excess water.",
      "He has been skipping his water pill.",
      "He has been gaining weight recently.",
      "He has age-onset swelling.",
    ],
    answer: 1,
    tierPoints: 3,
  },
  {
    id: "crackles",
    prompt: "What is primarily causing Herbert’s lung crackles?",
    options: [
      "He is a heavy smoker.",
      "He was a firefighter.",
      "He has fluid accumulation in his lungs.",
      "His heart is causing the crackles, not his lungs.",
    ],
    answer: 2,
    tierPoints: 2,
  },
  {
    id: "clubbing",
    prompt: "Why are Herbert’s fingers clubbing?",
    options: ["Bloating.", "Too much salty food.", "A sedentary lifestyle.", "Low oxygen levels."],
    answer: 3,
    tierPoints: 2,
  },
  {
    id: "position",
    prompt: "In what position did Herbert find it harder to breathe?",
    options: [
      "When tilting his neck backward.",
      "When tilting his neck forward.",
      "He found it equally difficult in every position.",
      "When standing straight up.",
    ],
    answer: 0,
    tierPoints: 3,
  },
  {
    id: "goal",
    prompt: "What actionable goal would you set for Herbert before his next visit?",
    options: [
      "Cut back on junk food by hiring a live-in dietician.",
      "Take his water pill following the prescribed schedule.",
      "Regularly practice resting at a 45 degree incline.",
      "Exercise more often.",
    ],
    answer: 1,
    tierPoints: 2,
  },
  {
    id: "diagnosis",
    prompt: "What is your diagnosis of Herbert’s medical condition?",
    options: [
      "Pneumonia",
      "HFrEF",
      "Acute HFrEF",
      "HFpEF",
      "Pulmonary Embolism",
      "Nothing is wrong with Herbert",
    ],
    answer: 2,
    tierPoints: 5,
  },
];

export type McqOutcome = "correct" | "wrong" | "locked" | "open";

export interface McqRow {
  question: McqQuestion;
  outcome: McqOutcome;
}

export interface QuizState {
  rows: McqRow[];
  /** The next unlocked question still waiting for an answer; null = show results. */
  current: McqQuestion | null;
  /** 1-based position of `current` among the unlocked questions. */
  position: number;
  unlockedCount: number;
  /** Questions answered correctly, out of `total` questions. */
  earned: number;
  total: number;
  /** 0–100 */
  score: number;
  /** Debug only: the same run weighted by `tierPoints`. */
  tier: { earned: number; total: number; score: number };
}

/**
 * `answers` maps question id -> chosen option index. `inkVar` reads a variable of
 * the chart + interview ink.
 */
export function buildQuiz(
  answers: Record<string, number>,
  inkVar: (name: string) => unknown,
): QuizState {
  const rows: McqRow[] = MCQ.map((question) => {
    let outcome: McqOutcome = "locked";
    if (!question.unlockedBy || inkVar(question.unlockedBy) === true) {
      const given = answers[question.id];
      outcome = given === undefined ? "open" : given === question.answer ? "correct" : "wrong";
    }
    return { question, outcome };
  });
  const unlocked = rows.filter((r) => r.outcome !== "locked");
  const next = unlocked.findIndex((r) => r.outcome === "open");
  const tally = (worth: (q: McqQuestion) => number) => {
    const total = rows.reduce((sum, r) => sum + worth(r.question), 0);
    const earned = rows.reduce((sum, r) => sum + (r.outcome === "correct" ? worth(r.question) : 0), 0);
    return { earned, total, score: Math.round((earned / total) * 100) };
  };
  return {
    rows,
    current: next < 0 ? null : unlocked[next].question,
    position: next + 1,
    unlockedCount: unlocked.length,
    ...tally(() => 1),
    tier: tally((q) => q.tierPoints),
  };
}
