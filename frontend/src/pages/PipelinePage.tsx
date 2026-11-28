import { useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { useToast } from "../components/Toasts";
import { Board } from "../features/pipeline/Board";
import { SummaryBar } from "../features/pipeline/SummaryBar";
import { DealForm } from "../forms/DealForm";
import { useMoveDeal } from "../hooks/records";
import { api, errorMessage } from "../lib/api";
import { findCard, moveCard, placementAt, undoMove } from "../lib/board";
import type { Pipeline, Stage } from "../lib/types";

export function PipelinePage() {
  const [showingAll, setShowingAll] = useState(false);
  const [adding, setAdding] = useState<Stage | null>(null);
  const client = useQueryClient();
  const toast = useToast();
  const move = useMoveDeal();
  const key = ["pipeline", showingAll];

  const pipeline = useQuery({
    queryKey: key,
    queryFn: () =>
      api.get<Pipeline>(`/pipeline${showingAll ? "?all=true" : ""}`),
    placeholderData: keepPreviousData,
  });

  async function onMove(dealId: number, stage: Stage, index: number) {
    const before = client.getQueryData<Pipeline>(key);
    if (!before) return;
    const found = findCard(before, dealId);
    if (!found || (found.stage === stage && found.index === index)) return;

    // The board and its totals change as soon as the card drops; if the save fails, it goes back (R35).
    await client.cancelQueries({ queryKey: ["pipeline"] });
    const after = moveCard(before, dealId, stage, index);
    client.setQueryData(key, after);
    const placement = placementAt(after, dealId, stage);
    move.mutate(
      { id: dealId, ...placement },
      {
        onError: (error) => {
          // Only this card goes back; anything dropped since stays where it was put.
          const now = client.getQueryData<Pipeline>(key);
          if (now)
            client.setQueryData(
              key,
              undoMove(now, found.card, found.stage, found.index),
            );
          void client.invalidateQueries({ queryKey: ["pipeline"] });
          toast.fail(
            `${found.card.name} couldn't be moved, so it's back where it was. ${errorMessage(error)}`,
          );
        },
      },
    );
  }

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Drag cards between stages, or up and down to reorder"
        actions={
          <button
            type="button"
            className="btn primary"
            onClick={() => setAdding("new")}
          >
            <Plus size={16} aria-hidden /> Add deal
          </button>
        }
      />
      {pipeline.data ? (
        <>
          <SummaryBar board={pipeline.data} />
          <Board
            board={pipeline.data}
            onMove={onMove}
            onAdd={setAdding}
            showingAll={showingAll}
            onToggleAll={() => setShowingAll((all) => !all)}
          />
        </>
      ) : pipeline.isError ? (
        <section className="panel">
          <p className="note">{errorMessage(pipeline.error)}</p>
        </section>
      ) : (
        <p className="muted">Loading…</p>
      )}
      <DealForm
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        stage={adding ?? "new"}
      />
    </>
  );
}
