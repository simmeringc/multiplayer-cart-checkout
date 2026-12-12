"use client";

import { localDemo } from "@/lib/supabase/demo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { ClipboardList, Clock, Package, ShoppingCart, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/hooks/useCart";
import { useCheckoutStatus } from "@/hooks/useCheckout";
import { useTeam } from "@/hooks/useTeam";
import { useTeamRealtime } from "@/hooks/useTeamRealtime";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/site";
import { OnlineTeammates } from "@/components/team/online-teammates";

export function Navbar() {
  const pathname = usePathname();
  const { data: team } = useTeam();
  useTeamRealtime(team);
  const { data: cart } = useCart(team?.id);
  const { data: checkoutStatus } = useCheckoutStatus(team?.id);

  const itemCount = cart?.cart_items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const pending = checkoutStatus?.active ? checkoutStatus.order : null;

  const links = [
    { href: "/products", label: "Products", icon: Package },
    { href: "/cart", label: "Cart", icon: ShoppingCart, badge: itemCount },
    { href: "/orders", label: "Orders", icon: ClipboardList },
    { href: "/team", label: "Team", icon: Users },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <Link href="/products" className="mr-2 hidden font-semibold lg:inline">
          {SITE_NAME}
        </Link>
        <div className="flex flex-1 items-center gap-1 overflow-x-auto">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <Button
                key={link.href}
                variant="ghost"
                size="sm"
                asChild
                className={cn(pathname.startsWith(link.href) && "bg-accent")}
              >
                <Link href={link.href} className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  <span className="sr-only sm:not-sr-only">{link.label}</span>
                  {!!link.badge && (
                    <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-xs">
                      {link.badge}
                    </Badge>
                  )}
                </Link>
              </Button>
            );
          })}
          {pending && (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className={cn(
                "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200 dark:hover:bg-amber-900",
                pathname.startsWith("/checkout") && "ring-2 ring-amber-400"
              )}
            >
              <Link href="/checkout" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">
                  {pending.is_mine ? "Your checkout" : `${pending.created_by_name} is checking out`}
                </span>
              </Link>
            </Button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {team && <OnlineTeammates team={team} />}
          {localDemo ? (
            <Link href="/sign-in" className="rounded-md border px-2 py-2 text-sm font-medium hover:bg-muted"
              title="Switch local shopper">
              {team?.members.find(m => m.id === team.me.id)?.name.split(" ")[0] ?? "Demo"}
            </Link>
          ) : <UserButton />}
        </div>
      </div>
    </nav>
  );
}
