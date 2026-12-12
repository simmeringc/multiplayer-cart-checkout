import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { localDemo } from "@/lib/supabase/demo";

export async function POST(request: NextRequest) {
  if (!localDemo) return new NextResponse(null, { status: 404 });
  const origin = request.headers.get("origin");
  if (!origin || origin !== "http://" + request.headers.get("host")) {
    return new NextResponse(null, { status: 403 });
  }
  const shopper = (await request.formData()).get("shopper");
  if (shopper !== "alex" && shopper !== "sam") return new NextResponse(null, { status: 400 });
  const response = NextResponse.redirect(new URL("/products", origin), 303);
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          for (const { name, value, options } of values) response.cookies.set(name, value, options);
        },
      },
    }
  );
  const { error } = await client.auth.signInWithPassword({
    email: shopper + "-" + process.env.DEMO_ID + "@example.invalid",
    password: process.env.DEMO_PASSWORD!,
  });
  return error ? NextResponse.redirect(new URL("/sign-in?failed=1", origin), 303) : response;
}
