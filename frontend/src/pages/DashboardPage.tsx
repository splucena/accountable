import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { DealForm } from "../forms/DealForm";
import { HeroPanel } from "../features/dashboard/HeroPanel";
import { PipelineByStage } from "../features/dashboard/PipelineByStage";
import { Funnel } from "../features/dashboard/Funnel";
import { DealsWonChart } from "../features/dashboard/DealsWonChart";
import { FollowUpLanes } from "../features/dashboard/FollowUpLanes";
import { ActivityTimeline } from "../features/dashboard/ActivityTimeline";
import { api, errorMessage } from "../lib/api";
import type { Dashboard } from "../lib/types";

export function DashboardPage() {
  const [adding, setAdding] = useState(false);
  // Always fresh when opened, so a won deal or a new follow-up shows straight away (R45).
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<Dashboard>("/dashboard"),
    staleTime: 0,
  });
  const data = dashboard.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <button
            type="button"
            className="btn primary"
            onClick={() => setAdding(true)}
          >
            <Plus size={16} aria-hidden /> Add deal
          </button>
        }
      />
      {data ? (
        <>
          <HeroPanel data={data} />
          <PipelineByStage data={data} />
          <div
            className="dash-row funnel-row"
            style={{ gridTemplateColumns: "1.25fr 1fr" }}
          >
            <Funnel data={data} />
            <DealsWonChart months={data.months} />
          </div>
          <div
            className="dash-row follow-row"
            style={{ gridTemplateColumns: "1.6fr 1fr" }}
          >
            <FollowUpLanes followUps={data.follow_ups} today={data.today} />
            <ActivityTimeline items={data.recent} today={data.today} />
          </div>
        </>
      ) : dashboard.isError ? (
        <section className="panel">
          <p className="note">{errorMessage(dashboard.error)}</p>
        </section>
      ) : (
        <p className="muted">Loading…</p>
      )}
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  );
}
