import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money, moneyShort, monthName } from "../../lib/format";
import type { Dashboard } from "../../lib/types";

type Mode = "revenue" | "deals";

/** Revenue won per month over the last 12 months, by close date (R39), with a Deals switch. */
export function RevenueChart({ months }: { months: Dashboard["months"] }) {
  const [mode, setMode] = useState<Mode>("revenue");
  const data = months.map((m) => ({ ...m, label: monthName(m.month) }));

  return (
    <div>
      <div className="ch-head">
        <div>
          <h2>{mode === "revenue" ? "Revenue won" : "Deals won"}</h2>
          <p className="note">Last 12 months, by close date</p>
        </div>
        <div className="tabs" role="group" aria-label="Show">
          <button
            type="button"
            aria-pressed={mode === "revenue"}
            onClick={() => setMode("revenue")}
          >
            Revenue
          </button>
          <button
            type="button"
            aria-pressed={mode === "deals"}
            onClick={() => setMode("deals")}
          >
            Deals
          </button>
        </div>
      </div>
      <div
        style={{ height: 250, marginTop: 10 }}
        data-testid="revenue-chart"
        aria-label={`${mode === "revenue" ? "Revenue" : "Deals"} won per month`}
        role="img"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 800, height: 250 }}
        >
          <AreaChart
            data={data}
            margin={{ top: 10, right: 12, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--sea-green)"
                  stopOpacity={0.28}
                />
                <stop
                  offset="100%"
                  stopColor="var(--sea-green)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--chart-grid-on-midnight)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--on-dark-muted)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{
                fill: "var(--on-dark-muted)",
                fontSize: 11,
                fontFamily: "JetBrains Mono",
              }}
              axisLine={false}
              tickLine={false}
              width={56}
              allowDecimals={false}
              tickFormatter={(v: number) =>
                mode === "revenue" ? moneyShort(v) : String(v)
              }
            />
            <Tooltip
              cursor={{ stroke: "var(--chart-cursor-on-midnight)" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="chart-tip">
                    {label}:{" "}
                    <b>
                      {mode === "revenue"
                        ? money(Number(payload[0].value))
                        : `${payload[0].value} won`}
                    </b>
                  </div>
                ) : null
              }
            />
            <Area
              type="monotone"
              dataKey={mode}
              stroke="var(--sea-green)"
              strokeWidth={3}
              fill="url(#revenue-fill)"
              dot={{
                r: 4,
                fill: "var(--midnight)",
                stroke: "var(--sea-green)",
                strokeWidth: 2,
              }}
              activeDot={{
                r: 6,
                fill: "var(--sea-green)",
                stroke: "var(--midnight)",
              }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
