"use client";

import { useGame } from "./GameContext";
import { Option } from "./Buttons";
import { ChoiceList, choiceKind } from "./DialogueCard";
import { useDelayedPress } from "@/hooks/useDelayedPress";
import { ScrollArea } from "./ScrollArea";
import { CHART_ROW_KNOT } from "@/lib/game/content";

const KV = /^([A-Z][A-Za-z0-9 ]{1,24}):\s+(.+)$/;

/**
 * The patient chart (clipboard). Look_at_Chart is rendered as a vertical list
 * of rows; opening a row shows that knot's text on the sheet, with the ink
 * "Return …" choices underneath.
 */
export function ChartSheet() {
  const { engine, snap } = useGame();
  const isHub = snap.choices.some((c) => c.text in CHART_ROW_KNOT);
  const rows = snap.choices.filter((c) => c.text in CHART_ROW_KNOT);
  const leave = snap.choices.filter((c) => !(c.text in CHART_ROW_KNOT));

  return (
    <section className="card card--chart">
      <ScrollArea key={isHub ? "hub" : snap.beatId}>
        <h2 className="ui-title">Patient Chart</h2>

        {isHub ? (
          <>
            {snap.lines.map((l) => (
              <p key={l.id} className="ui-note">
                {l.text}
              </p>
            ))}
            <ul className="chart__rows">
              {rows.map((c, i) => {
                const seen = snap.visited[CHART_ROW_KNOT[c.text]];
                return (
                  <li
                    key={`${snap.beatId}-${c.index}`}
                    className={`chart__row ${seen ? "is-seen" : ""}`}
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    <SheetRow
                      mark={seen ? "✓" : ""}
                      markLabel={seen ? "read" : undefined}
                      onClick={() => engine.choose(c.index)}
                    >
                      {c.text}
                    </SheetRow>
                  </li>
                );
              })}
            </ul>
            <ul className="choices choices--footer">
              {leave.map((c) => (
                <li key={c.index} className="choices__item">
                  <Option back={choiceKind(c) === "back"} onClick={() => engine.choose(c.index)}>
                    {c.text}
                  </Option>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="chart__detail" key={snap.beatId}>
              {snap.lines.map((l) => {
                const m = KV.exec(l.text);
                return m ? (
                  <p key={l.id} className="chart__kv">
                    <span className="chart__key">{m[1]}</span>
                    <span className="chart__val">{m[2]}</span>
                  </p>
                ) : (
                  <p key={l.id} className="ui-body">
                    {l.text}
                  </p>
                );
              })}
            </div>
            <ChoiceList className="choices--footer" />
          </>
        )}
      </ScrollArea>
    </section>
  );
}

/**
 * One line written on the sheet (chart and quiz): a mark column, the words with
 * a highlighter sweep on hover, and a chevron when it opens something. Without
 * `onClick` it is plain, finished text.
 */
export function SheetRow({
  children,
  onClick,
  mark = "",
  markLabel,
  chevron = true,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  mark?: React.ReactNode;
  markLabel?: string;
  chevron?: boolean;
}) {
  const { pressed, press } = useDelayedPress(onClick ?? (() => {}));
  const inner = (
    <>
      <span className="chart__tick" role={markLabel ? "img" : undefined} aria-label={markLabel}>
        {mark}
      </span>
      <span className="chart__label">
        <span>{children}</span>
      </span>
      {onClick && chevron && (
        <span className="chart__chev" aria-hidden>
          ›
        </span>
      )}
    </>
  );
  return onClick ? (
    <button type="button" className={`chart__btn ${pressed ? "is-pressed" : ""}`} onClick={press}>
      {inner}
    </button>
  ) : (
    <div className="chart__btn">{inner}</div>
  );
}
