import { moneyShort } from "../../lib/format";
import { stage as stageInfo } from "../../lib/stages";
import type { Dashboard } from "../../lib/types";
import { LostPanel } from "./LostPanel";

const WIDTH = 460;
const HEIGHT = 300;
const MAX_BAND = 300;
const CENTRE = 150;

/**
 * The sales funnel (R42): five bands, New to Won in the stage colors, each narrowing to the
 * next stage's share. Negotiation uses Cerulean Deep because it carries a white label (Decision 5).
 */
export function Funnel({ data }: { data: Dashboard }) {
  const bands = data.funnel;
  const top = bands[0]?.value || 1;
  const step = HEIGHT / bands.length;
  const width = (value: number) => Math.max((value / top) * MAX_BAND, 36);

  return (
    <section className="panel" aria-labelledby="funnel-title">
      <div className="head-line">
        <div>
          <h2 id="funnel-title">Sales funnel</h2>
          <p className="note">
            Value of deals created in the last 12 months that reached each stage
          </p>
        </div>
      </div>
      <div className="funnel-wrap">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width="100%"
          role="img"
          aria-label="Sales funnel"
          data-testid="funnel"
        >
          {bands.map((band, i) => {
            const info = stageInfo(band.stage);
            const w = width(band.value);
            const next = bands[i + 1] ? width(bands[i + 1].value) : w * 0.85;
            const y = i * step;
            const share = Math.round((band.value / top) * 100);
            return (
              <g key={band.stage} data-stage={band.stage}>
                <title>{`${info.label}: ${moneyShort(band.value)}, ${share}% of New`}</title>
                <path
                  d={`M${CENTRE - w / 2},${y + 2} L${CENTRE + w / 2},${y + 2} L${CENTRE + next / 2},${y + step - 2} L${CENTRE - next / 2},${y + step - 2} Z`}
                  fill={info.fill}
                />
                <text
                  x={CENTRE}
                  y={y + step / 2 + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="600"
                  fill={info.ink}
                  fontFamily="Instrument Sans"
                >
                  {info.label}
                </text>
                <text
                  x={320}
                  y={y + step / 2}
                  fontFamily="JetBrains Mono"
                  fontSize="15"
                  fontWeight="600"
                  fill="var(--ink)"
                >
                  {moneyShort(band.value)}
                </text>
                <text
                  x={320}
                  y={y + step / 2 + 17}
                  fontSize="12"
                  fill="var(--chart-axis)"
                  fontFamily="Instrument Sans"
                >
                  {i === 0 ? "100% of new" : `${share}% of new`}
                </text>
              </g>
            );
          })}
        </svg>
        <LostPanel lost={data.lost} />
      </div>
    </section>
  );
}
