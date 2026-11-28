import { format, parseISO, subMonths } from "date-fns";
import { change, greeting, money } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import { RevenueChart } from "./RevenueChart";

/** The Midnight top panel: a greeting, the four figures (R38) and the revenue chart (R39). */
export function HeroPanel({ data }: { data: Dashboard }) {
  const f = data.figures;
  const today = parseISO(data.today);
  const month = format(today, "MMMM");
  const lastMonth = format(subMonths(today, 1), "MMMM");
  const wonChange = change(f.won_this_month, f.won_last_month);

  return (
    <section className="hero" aria-label="Summary">
      <div>
        <p className="greet">
          {greeting(new Date().getHours())}. Here's how sales are going in{" "}
          {month}.
        </p>
        <div className="figs">
          <div className="fig">
            <div className="l">Open pipeline</div>
            <div className="v" data-testid="open-pipeline">
              {money(f.open_value)}
            </div>
            <div className="s">
              {f.open_count} {f.open_count === 1 ? "deal" : "deals"}
              {f.late_count ? (
                <>
                  {" · "}
                  <b>{f.late_count} late</b>
                </>
              ) : null}
            </div>
          </div>
          <div className="fig">
            <div className="l">Expected revenue</div>
            <div className="v green" data-testid="expected-revenue">
              {money(f.open_expected)}
            </div>
            <div className="s">Value × probability</div>
          </div>
          <div className="fig">
            <div className="l">Won this month</div>
            <div className="v" data-testid="won-this-month">
              {money(f.won_this_month)}
            </div>
            <div className="s">
              {wonChange === null
                ? `Nothing won in ${lastMonth}`
                : `${wonChange > 0 ? "+" : ""}${wonChange}% vs ${lastMonth}`}
            </div>
          </div>
          <div className="fig">
            <div className="l">Deals won this month</div>
            <div className="v" data-testid="deals-won-this-month">
              {f.deals_won_this_month}
            </div>
            <div className="s">
              {f.deals_won_last_month} in {lastMonth}
            </div>
          </div>
        </div>
      </div>
      <RevenueChart months={data.months} />
    </section>
  );
}
