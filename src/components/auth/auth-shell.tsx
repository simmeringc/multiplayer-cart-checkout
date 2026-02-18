import { REPO_URL, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <div className="max-w-md text-center">
        <h1 className="text-3xl font-bold tracking-tight">{SITE_NAME}</h1>
        <p className="mt-2 text-muted-foreground">{SITE_DESCRIPTION}</p>
      </div>
      {children}
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-muted-foreground underline hover:no-underline"
      >
        Source on GitHub
      </a>
    </div>
  );
}
