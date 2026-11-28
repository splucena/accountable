import { money, moneyShort } from "../../lib/format";
import { stage as stageInfo } from "../../lib/stages";
import type { Dashboard } from "../../lib/types";

/** The value lost, split by the stage each deal was lost from (Decision 1). */
export function LostPanel({ lost }: { lost: Dashboard["lost"] }) {
  const total = lost.reduce((sum, l) => sum + l.value, 0);
  const largest = Math.max(...lost.map((l) => l.value), 1);
  return (
    <div className="lost" data-testid="lost">
      <div className="t">Lost</div>
      <div className="v" title={money(total)}>
        {moneyShort(total)}
      </div>
      {lost.map((l) => (
        <div className="r" key={l.stage}>
          <span>At {stageInfo(l.stage).label}</span>
          <span title={money(l.value)}>{moneyShort(l.value)}</span>
          <i
            style={{
              width: `${Math.max((l.value / largest) * 100, l.value ? 4 : 0)}%`,
            }}
          />
        </div>
      ))}
    </div>
  );
}
