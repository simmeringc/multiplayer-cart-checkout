import { auth } from "@clerk/nextjs/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
import { CartContent } from "@/components/cart/cart-content";

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ cancelled_order?: string }>;
}) {
  const { userId } = await auth();

  if (!userId) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <h1 className="text-2xl font-bold mb-6">Cart</h1>
        <p className="text-muted-foreground">
          Please sign in to view your cart.
        </p>
      </div>
    );
  }

  const orgId = await getUserOrgId(userId);

  if (!orgId) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <h1 className="text-2xl font-bold mb-6">Cart</h1>
        <p className="text-destructive">No organization found.</p>
      </div>
    );
  }

  const { cancelled_order: cancelledOrderId } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl p-8">
      <h1 className="text-2xl font-bold mb-6">Cart</h1>
      <CartContent orgId={orgId} cancelledOrderId={cancelledOrderId} />
    </div>
  );
}
