import { Suspense } from "react";
import { AccountShell } from "@/components/account/account-shell";
import { unreadNotices } from "@/server/orders";
import { requireUserPage } from "@/server/session";

/* Every account page is private: the session is checked here and again by each page's own data. */

async function Private({ children }: { children: React.ReactNode }) {
  const user = await requireUserPage("/account");
  return <AccountShell user={user} unread={await unreadNotices(user.id)}>{children}</AccountShell>;
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="container-luxe py-16">
          <div className="skeleton-shimmer h-12 w-72" />
          <div className="skeleton-shimmer mt-10 h-80" />
        </div>
      }
    >
      <Private>{children}</Private>
    </Suspense>
  );
}
