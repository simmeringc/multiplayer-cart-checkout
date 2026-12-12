import { localDemo } from "@/lib/supabase/demo";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ failed?: string }>;
}) {
  if (!localDemo) {
    return (
      <AuthShell>
        <p className="max-w-sm text-center">
          Start local Supabase, then run <code>npm run setup</code> and <code>npm run dev</code>.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form action="/api/demo" method="post" className="w-full max-w-sm space-y-4 rounded-xl border p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Choose a local shopper</h2>
        <p className="text-sm text-muted-foreground">
          Open this page in a private window for the second shopper. Both share one cart.
        </p>
        <Button name="shopper" value="alex" className="h-11 w-full">Shop as Alex · Admin</Button>
        <Button name="shopper" value="sam" variant="outline" className="h-11 w-full">Shop as Sam</Button>
        {(await searchParams).failed && <p role="alert">Check that local Supabase is running and run npm run setup.</p>}
        <p className="text-xs text-muted-foreground">Payment is simulated. No email or card required.</p>
      </form>
    </AuthShell>
  );
}
