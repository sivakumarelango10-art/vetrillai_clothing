import { Suspense } from "react";
import { loadEditorAction } from "@/cms/actions";
import { AdminShell } from "@/components/admin/admin-shell";
import { EditorProvider } from "@/components/admin/cms/editor-store";
import { requireAdminPage } from "@/server/session";

/* Every admin page is behind a server-side session check; the draft is loaded once
   here and shared by all modules through the editor store. */

async function AdminData({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const res = await loadEditorAction();
  if (!res.ok) {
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
    <EditorProvider initial={res.data} session={{ id: user.id, email: user.email, name: user.fullName, phone: user.phone }}>
      <AdminShell>{children}</AdminShell>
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
