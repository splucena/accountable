import { money } from "../../lib/format";
import { openShares } from "../../lib/board";
import { stage as stageInfo } from "../../lib/stages";
import type { Pipeline } from "../../lib/types";

/** The open pipeline's value, count and expected revenue, with each stage's share (R35). */
export function SummaryBar({ board }: { board: Pipeline }) {
  const shares = openShares(board);
  const { open } = board;
  return (
    <section className="summary" aria-label="Open pipeline">
      <div>
        <div className="l">
          Open pipeline · {open.count} {open.count === 1 ? "deal" : "deals"}
        </div>
        <div className="v" data-testid="open-value">
          {money(open.value)}
        </div>
      </div>
      <div>
        <div className="l">Expected revenue</div>
        <div className="v green" data-testid="open-expected">
          {money(open.expected)}
        </div>
      </div>
      <div>
        <div className="mini" aria-hidden>
          {shares.map((s) => (
            <div
              key={s.stage}
              style={{
                flex: Math.max(s.share, 0.5),
                background: stageInfo(s.stage).color,
              }}
            />
          ))}
        </div>
        <div className="mini-l">
          {shares.map((s) => (
            <span key={s.stage}>
              <span
                className="dot"
                style={{ background: stageInfo(s.stage).color }}
              />
              {stageInfo(s.stage).label} {s.share}%
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
