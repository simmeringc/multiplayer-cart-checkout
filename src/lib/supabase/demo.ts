// Never offer the demo account picker in a production build or on hosted Supabase.
export const localDemo =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_LOCAL_DEMO === "true" &&
  process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321";
