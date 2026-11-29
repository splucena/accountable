import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { monthName } from "../../lib/format";
import type { Dashboard } from "../../lib/types";

/** Deals won per month over the last 12 months (R40); the current month in Sea Green. */
export function DealsWonChart({ months }: { months: Dashboard["months"] }) {
  const data = months.map((m) => ({ ...m, label: monthName(m.month) }));
  const total = months.reduce((sum, m) => sum + m.deals, 0);
  const last = data.length - 1;

  return (
    <section className="panel" aria-labelledby="deals-won-title">
      <div className="head-line">
        <div>
          <h2 id="deals-won-title">Deals won</h2>
          <p className="note">Per month</p>
        </div>
        <div className="big" data-testid="deals-won-total">
          {total}
          <small>in 12 months</small>
        </div>
      </div>
      <div
        style={{ height: 290, marginTop: 14 }}
        data-testid="deals-won-chart"
        role="img"
        aria-label="Deals won per month"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 520, height: 290 }}
        >
          <BarChart
            data={data}
            margin={{ top: 22, right: 4, bottom: 0, left: -18 }}
          >
            <CartesianGrid
              stroke="var(--chart-grid)"
              vertical={false}
              strokeDasharray="2 4"
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{
                fill: "var(--chart-axis)",
                fontSize: 11,
                fontFamily: "JetBrains Mono",
              }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--chart-cursor)" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="chart-tip">
                    {label}: <b>{String(payload[0].value)} won</b>
                  </div>
                ) : null
              }
            />
            <Bar
              dataKey="deals"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
              maxBarSize={30}
            >
              {data.map((m, i) => (
                <Cell
                  key={m.month}
                  fill={
                    i === last ? "var(--sea-green)" : "var(--chart-past-bar)"
                  }
                />
              ))}
              <LabelList
                dataKey="deals"
                position="top"
                style={{
                  fill: "var(--ink)",
                  fontSize: 12,
                  fontFamily: "JetBrains Mono",
                  fontWeight: 600,
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
