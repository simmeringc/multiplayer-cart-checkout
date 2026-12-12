import { getTeamContext } from "@/lib/team/context";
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
  const team = await getTeamContext();
  return (
    <html lang="en">
      <body>
        <Providers>
          {team && <Navbar />}
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
