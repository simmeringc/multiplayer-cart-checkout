// Which Clerk token Supabase receives.
//
// - Clerk's native Supabase integration (recommended for hosted Supabase):
//   leave NEXT_PUBLIC_CLERK_SUPABASE_JWT_TEMPLATE unset and the Clerk session
//   token is sent as is.
// - A Clerk JWT template signed with the Supabase JWT secret (used for the
//   local Supabase stack): set it to the template name, e.g. "supabase".
const template = process.env.NEXT_PUBLIC_CLERK_SUPABASE_JWT_TEMPLATE || undefined;

export const supabaseTokenOptions = template ? { template } : undefined;
