"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, UserButton } from "@clerk/nextjs";
import { Package, ShoppingCart, ClipboardList, Clock, Menu, Lock, ArrowDownWideNarrow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { useFeatureFlags } from "@/lib/stores/feature-flags";
import { useCart } from "@/hooks/useCart";
import { useOrg } from "@/hooks/useOrg";
import { useCheckoutStatus } from "@/hooks/useCheckout";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { userId } = useAuth();
  const { data: org } = useOrg(userId);
  const { data: cart } = useCart(org?.id);
  const { data: checkoutStatus } = useCheckoutStatus(org?.id);

  const { cartLock, toggleCartLock, sortByPrice, toggleSortByPrice } = useFeatureFlags();
  const itemCount = cart?.cart_items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const hasActiveCheckout = checkoutStatus?.active === true;

  const links = [
    { href: "/products", label: "Products", icon: Package },
    { href: "/cart", label: "Cart", icon: ShoppingCart, badge: itemCount },
    { href: "/orders", label: "Orders", icon: ClipboardList },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center h-14">
        <div className="pl-4 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Menu className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>Feature Flags</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-2">
                <div className="flex items-center gap-2 text-sm">
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Cart Lock</span>
                </div>
                <Switch checked={cartLock} onCheckedChange={toggleCartLock} />
              </div>
              <div className="flex items-center justify-between px-2 py-2">
                <div className="flex items-center gap-2 text-sm">
                  <ArrowDownWideNarrow className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Sort by Price</span>
                </div>
                <Switch checked={sortByPrice} onCheckedChange={toggleSortByPrice} />
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mx-auto max-w-6xl flex-1 flex items-center gap-1 px-4">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = pathname.startsWith(link.href);

            return (
              <Button
                key={link.href}
                variant="ghost"
                asChild
                className={cn(isActive && "bg-accent")}
              >
                <Link href={link.href} className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {link.label}
                  {link.badge !== undefined && link.badge > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1.5 text-xs">
                      {link.badge}
                    </Badge>
                  )}
                </Link>
              </Button>
            );
          })}
          {hasActiveCheckout && (
            <Button
              variant="ghost"
              asChild
              className={cn(
                "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200 dark:hover:bg-amber-900",
                pathname.startsWith("/checkout") && "ring-2 ring-amber-400"
              )}
            >
              <Link href="/checkout" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Pending Order
              </Link>
            </Button>
          )}
        </div>
        <div className="pr-4 shrink-0 flex items-center gap-3">
          {org?.name && (
            <span className="text-xs text-muted-foreground hidden sm:inline">{org.name}</span>
          )}
          <UserButton />
        </div>
      </div>
    </nav>
  );
}
