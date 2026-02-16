"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  pending: "border-yellow-300 bg-yellow-50 text-yellow-800",
  paid: "border-green-300 bg-green-50 text-green-800",
  expired: "border-gray-300 bg-gray-50 text-gray-800",
  cancelled: "border-red-300 bg-red-50 text-red-800",
};

interface OrderStatusBadgeProps {
  status: string;
}

export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  return (
    <Badge variant="outline" className={cn(statusStyles[status])}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}
