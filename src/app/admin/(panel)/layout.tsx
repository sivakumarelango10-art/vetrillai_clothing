import { Suspense } from "react";
import { RepositoryError } from "@/cms/repository";
import { snapshot, type EditorSnapshot } from "@/cms/snapshot";
import { AdminShell } from "@/components/admin/admin-shell";
import { EditorProvider } from "@/components/admin/cms/editor-store";
import { FirstReadsProvider } from "@/components/admin/store/read";
import { readDashboard } from "@/server/admin-reads";
import { dbConfigured } from "@/server/db";
import { readStock } from "@/server/live-data";
import { readHiddenSections, requireAdminPage } from "@/server/session";

/** Not counted by the admin rate limit: opening pages must never lock the administrator out. */
async function loadEditor(): Promise<{ data: EditorSnapshot; error?: undefined } | { error: string }> {
  try {
    return { data: await snapshot() };
  } catch (e) {
    if (e instanceof RepositoryError) return { error: e.message };
    console.error("[cms] editor could not load", e);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Numbers most screens start with. Without them the panel still opens; its screens then ask again and say so if that fails too. */
async function early<T>(what: string, read: () => Promise<T>): Promise<T | null> {
  if (!dbConfigured()) return null;
  return read().catch((e) => {
    console.error(`[admin] ${what} could not be read with the page`, e);
    return null;
  });
}

/* Every admin page is behind a server-side session check; the draft is loaded once
   here and shared by all modules through the editor store. */

async function AdminData({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const [res, sections, stock, dashboard] = await Promise.all([loadEditor(), readHiddenSections(), early("the stock", readStock), early("the dashboard", readDashboard)]);
  if (res.error !== undefined) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="max-w-md rounded-xl border border-[#EAEAEA] bg-white p-6 text-sm">
          <p className="font-semibold">The content store couldn&apos;t be loaded</p>
          <p className="mt-2 text-[#666]">{res.error}</p>
        </div>
      </div>
    );
  }
  return (
    <EditorProvider initial={res.data} session={{ id: user.id, email: user.email, name: user.fullName, phone: user.phone, developer: user.role === "developer" }}>
      <FirstReadsProvider value={{ sections, stock, dashboard }}>
        <AdminShell>{children}</AdminShell>
      </FirstReadsProvider>
    </EditorProvider>
  );
}

function AdminSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="hidden border-r border-[#EAEAEA] bg-white lg:block" />
      <div className="p-8">
        <div className="h-8 w-56 animate-pulse rounded bg-[#EAEAEA]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminData>{children}</AdminData>
    </Suspense>
  );
}
