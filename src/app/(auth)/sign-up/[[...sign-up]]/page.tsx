import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth/auth-shell";

export default function SignUpPage() {
  return (
    <AuthShell>
      {/* Ask for a name up front: teammates see it on the cart and checkout. */}
      <SignUp fallbackRedirectUrl="/products" appearance={{ options: { showOptionalFields: true } }} />
    </AuthShell>
  );
}
