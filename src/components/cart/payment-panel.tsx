import { CircleCheck, X } from "lucide-react";
import { SnapshotLink } from "./snapshot-link";
import { Button } from "@/components/ui/button";
import type { PaymentDiff } from "@/lib/schemas/cart-diff";

export function PaymentPanel({ diff, onDismiss }: { diff: PaymentDiff; onDismiss: () => void }) {
  const time = new Date(diff.ended_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <section className="rounded-xl border border-emerald-600/40 bg-emerald-500/5 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <CircleCheck className="size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          {diff.shopper} paid at {time}
        </h2>
        <Button variant="ghost" size="icon" className="-mr-2 -mt-1.5"
          aria-label="Dismiss payment changes" onClick={onDismiss}>
          <X />
        </Button>
      </div>
      <table className="mt-2 w-full text-right text-sm tabular-nums">
        <caption className="sr-only">Team cart quantities at payment</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th className="text-left font-medium">Item</th>
            <th className="pl-2 font-medium">Before</th>
            <th className="pl-2 font-medium">Removed</th>
            <th className="pl-2 font-medium">Left</th>
          </tr>
        </thead>
        <tbody>
          {diff.items.map(item => (
            <tr key={item.id} className="border-t">
              <th scope="row" className="py-1 text-left font-medium [overflow-wrap:anywhere]">{item.name}</th>
              <td>{item.before}</td>
              <td>−{item.removed}</td>
              <td className="font-semibold">{item.before - item.removed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <SnapshotLink orderId={diff.order_id} />
    </section>
  );
}
