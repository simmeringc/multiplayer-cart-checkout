"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, UserButton } from "@clerk/nextjs";
import { Package, ShoppingCart, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/hooks/useCart";
import { useOrg } from "@/hooks/useOrg";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { userId } = useAuth();
  const { data: org } = useOrg(userId);
  const { data: cart } = useCart(org?.id);

  const itemCount = cart?.cart_items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  const links = [
    { href: "/products", label: "Products", icon: Package },
    { href: "/cart", label: "Cart", icon: ShoppingCart, badge: itemCount },
    { href: "/orders", label: "Orders", icon: ClipboardList },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-6xl flex items-center justify-between h-14 px-4">
        <div className="flex items-center gap-1">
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
        </div>
        <UserButton />
      </div>
    </nav>
  );
}
