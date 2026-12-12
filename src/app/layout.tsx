import { localDemo } from "@/lib/supabase/demo";
import { getTeamContext } from "@/lib/team/context";
import { ClerkProvider, Show } from "@clerk/nextjs";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/layout/navbar";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const content = (
    <Providers>
      {localDemo ? (
        (await getTeamContext()) && <Navbar />
      ) : (
        <Show when="signed-in">
          <Navbar />
        </Show>
      )}
      {children}
      <Toaster />
    </Providers>
  );
  return (
    <html lang="en">
      <body>
        {localDemo ? (
          content
        ) : (
          <ClerkProvider
            localization={{
              signIn: { start: { title: "Sign in" } },
              signUp: { start: { title: "Create your account" } },
            }}
          >
            {content}
          </ClerkProvider>
        )}
      </body>
    </html>
  );
}
