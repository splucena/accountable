import { money, moneyShort, percent } from "../../lib/format";
import { stage as stageInfo } from "../../lib/stages";
import type { Dashboard } from "../../lib/types";

/** One bar split into the open stages by their share of the open value, then a card per stage (R41). */
export function PipelineByStage({ data }: { data: Dashboard }) {
  const total = data.figures.open_value;
  return (
    <section
      className="panel"
      style={{ marginBottom: "var(--gap)" }}
      aria-labelledby="pipeline-by-stage"
    >
      <div className="head-line">
        <div>
          <h2 id="pipeline-by-stage">Open pipeline by stage</h2>
          <p className="note">
            Width shows each stage's share of the open value
          </p>
        </div>
        <div className="big">
          {money(total)}
          <small>{money(data.figures.open_expected)} expected</small>
        </div>
      </div>
      <div
        className="pipe-bar"
        role="img"
        aria-label="Open pipeline split by stage"
      >
        {data.pipeline
          .filter((s) => s.value > 0)
          .map((s) => {
            const info = stageInfo(s.stage);
            return (
              <div
                key={s.stage}
                style={{
                  flex: s.value,
                  background: info.fill,
                  color: info.ink,
                }}
                title={`${info.label}: ${money(s.value)}`}
              >
                {moneyShort(s.value)}
              </div>
            );
          })}
      </div>
      <div className="pipe-legend">
        {data.pipeline.map((s) => {
          const info = stageInfo(s.stage);
          return (
            <div className="pl" key={s.stage} data-testid={`stage-${s.stage}`}>
              <div className="n">
                <span>
                  <span className="dot" style={{ background: info.color }} />
                  {info.label}
                </span>
                <small>
                  {s.count} {s.count === 1 ? "deal" : "deals"}
                </small>
              </div>
              <div className="v">{money(s.value)}</div>
              <div className="e">
                {money(s.expected)} expected · {percent(s.probability)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
