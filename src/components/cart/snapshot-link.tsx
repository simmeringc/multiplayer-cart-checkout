import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function SnapshotLink({ orderId }: { orderId: string }) {
  return (
    <Link
      href={`/orders/${orderId}`}
      className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-sm font-medium underline underline-offset-4 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
    >
      View checkout snapshot
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}
