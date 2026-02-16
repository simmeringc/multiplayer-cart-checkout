import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Cart & Order Flow Prototype</h1>
        <p className="mt-2 text-muted-foreground">Sign in to use.</p>
      </div>
      <SignUp forceRedirectUrl="/products" />
      <p className="text-sm text-muted-foreground">
        Code available @{" "}
        <a
          href="https://github.com/simmeringc/multiplayer-cart-checkout"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline hover:no-underline"
        >
          simmeringc
        </a>
      </p>
    </div>
  );
}
