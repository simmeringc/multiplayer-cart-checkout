import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { localDemo } from "@/lib/supabase/demo";

export default async function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0];
  if (host !== "127.0.0.1" && host !== "localhost") return new NextResponse(null, { status: 403 });
  if (!localDemo) return NextResponse.next();

  let response = NextResponse.next({ request });
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          for (const { name, value } of values) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of values) response.cookies.set(name, value, options);
        },
      },
    }
  );
  await client.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/api/:path*"],
};
