import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getTeamContext } from "@/lib/team/context";
import { ProductCard } from "@/components/products/product-card";
import { RandomFillCartButton } from "@/components/products/random-fill-cart-button";

export default async function ProductsPage() {
  const team = await getTeamContext();
  if (!team) redirect("/sign-in");

  const supabase = createSupabaseServer();

  const { data: products, error } = await supabase
    .from("products")
    .select("*")
    .eq("active", true)
    .order("name");

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <h1 className="text-2xl font-bold mb-6">Products</h1>
        <p className="text-destructive">Failed to load products: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Products</h1>
        {products && products.length > 0 && (
          <RandomFillCartButton products={products.map((p) => ({ id: p.id, name: p.name }))} />
        )}
      </div>
      {!products || products.length === 0 ? (
        <p className="text-muted-foreground">No products available.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              id={product.id}
              name={product.name}
              description={product.description}
              price={product.price}
              imageUrl={product.image_url}
            />
          ))}
        </div>
      )}
    </div>
  );
}
