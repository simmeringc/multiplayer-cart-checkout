import { redirect } from "next/navigation";
import { getTeamContext } from "@/lib/team/context";
import { CartContent } from "@/components/cart/cart-content";

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ cancelled_order?: string }>;
}) {
  const team = await getTeamContext();
  if (!team) redirect("/sign-in");

  const { cancelled_order: cancelledOrderId } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8 max-md:pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <h1 className="mb-6 text-2xl font-bold">Team cart</h1>
      <CartContent orgId={team.orgId} cancelledOrderId={cancelledOrderId} />
    </div>
  );
}
