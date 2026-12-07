"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type RequestRow = {
  id: string;
  from_owner_id: string;
  to_owner_id: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  created_at: string;
  responded_at: string | null;
};

type Toast = { id: string; text: string };

export function RequestNotifications({ userId }: { userId: string }) {
  const [pendingCount, setPendingCount] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const router = useRouter();

  const pushToast = useCallback((text: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const refreshCount = useCallback(async () => {
    const supabase = createClient();
    // Unread = pending requests the viewer still needs to accept or decline.
    // The count only drops once the request is acted on, not on page visits.
    const { count } = await supabase
      .from("match_requests")
      .select("id", { count: "exact", head: true })
      .eq("to_owner_id", userId)
      .eq("status", "pending");
    setPendingCount(count ?? 0);
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void refreshCount();
    }, 0);

    const supabase = createClient();

    const channel = supabase
      .channel("match-requests-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_requests" },
        (payload) => {
          const row = payload.new as RequestRow;
          if (row.to_owner_id !== userId) return;
          pushToast("You received a new match request 🐾");
          void refreshCount();
          // Re-run the current route so lists showing requests stay current.
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "match_requests" },
        (payload) => {
          const row = payload.new as RequestRow;
          const oldStatus = (payload.old as Partial<RequestRow> | undefined)?.status;
          // Toast the sender when their request is accepted/declined; never
          // toast for the viewer's own action (recipient deciding, sender
          // cancelling). When the old row is not delivered (replica identity
          // not FULL), fall back to only toast non-pending statuses for the
          // sender. The badge refresh runs either way.
          const becameNonPending = oldStatus !== undefined
            ? oldStatus !== row.status && row.status !== "pending"
            : row.status !== "pending";
          if (becameNonPending && row.to_owner_id !== userId) {
            if (row.status === "accepted") pushToast("Your match request was accepted! 🎉");
            if (row.status === "declined") pushToast("Your match request was declined");
          }
          void refreshCount();
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [userId, pushToast, refreshCount, router]);

  return (
    <>
      {pendingCount > 0 ? (
        <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white">
          {pendingCount > 9 ? "9+" : pendingCount}
        </span>
      ) : null}
      <div className="pointer-events-none fixed right-4 top-16 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink shadow-[0_4px_16px_rgba(48,40,32,0.08)]"
            role="status"
          >
            {toast.text}
          </div>
        ))}
      </div>
    </>
  );
}
