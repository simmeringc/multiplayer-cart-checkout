import { redirect } from "next/navigation";
import { localDemo } from "@/lib/supabase/demo";
import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth/auth-shell";

export default function SignUpPage() {
  if (localDemo) redirect("/sign-in");
  return (
    <AuthShell>
      {/* Ask for a name up front: teammates see it on the cart and checkout. */}
      <SignUp fallbackRedirectUrl="/products" appearance={{ options: { showOptionalFields: true } }} />
    </AuthShell>
  );
}
