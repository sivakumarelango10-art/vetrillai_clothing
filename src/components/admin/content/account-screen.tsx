"use client";

import { useState } from "react";
import { toast } from "sonner";
import { changePasswordAction, signOutAction } from "@/server/actions/auth";
import { saveProfileAction } from "@/server/actions/shop";
import { AdminButton, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { ahelp, ainput, alabel } from "../cms/fields";
import { attempt } from "../store/live";
import { SettingsScreen } from "./settings-form";

export function AccountScreen() {
  const session = useEditor((s) => s.session);
  const storage = useEditor((s) => s.snapshot.storage);
  const [profile, setProfile] = useState({ fullName: session.name, phone: session.phone });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState(false);
  const run = async (e: React.FormEvent, save: () => Promise<void>) => {
    e.preventDefault();
    setBusy(true);
    await save();
    setBusy(false);
  };
  return (
    <SettingsScreen title="Account">
      <Panel title="Your profile">
        <form method="post" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => run(e, async () => void ((await attempt(saveProfileAction(profile))) && toast.success("Profile saved")))}>
          <label>
            <span className={alabel}>Full name</span>
            <input required minLength={2} maxLength={120} autoComplete="name" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className={ainput} />
          </label>
          <label>
            <span className={alabel}>Mobile number (optional)</span>
            <input inputMode="numeric" maxLength={10} autoComplete="tel-national" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value.replace(/\D/g, "") })} className={ainput} />
          </label>
          <dl className="grid gap-4 text-sm sm:col-span-2 sm:grid-cols-2">
            <div><dt className="text-xs text-[#666]">Email</dt><dd className="break-words">{session.email}</dd></div>
            <div><dt className="text-xs text-[#666]">Role</dt><dd>{session.developer ? "Developer" : "Administrator"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-[#666]">Content storage</dt><dd>{storage.description}</dd></div>
          </dl>
          <AdminButton type="submit" disabled={busy} className="justify-self-start">Save profile</AdminButton>
        </form>
      </Panel>
      <Panel title="Change password">
        <form
          method="post"
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) =>
            run(e, async () => {
              if (!(await attempt(changePasswordAction(pw.current, pw.next)))) return;
              setPw({ current: "", next: "" });
              toast.success("Password updated", { description: "Other devices have been signed out." });
            })
          }
        >
          <label>
            <span className={alabel}>Current password</span>
            <input required type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={ainput} />
          </label>
          <label>
            <span className={alabel}>New password</span>
            <input required type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={ainput} />
            <span className={ahelp}>At least 8 characters with an uppercase letter and a number.</span>
          </label>
          <AdminButton type="submit" variant="outline" disabled={busy} className="justify-self-start">Update password</AdminButton>
        </form>
      </Panel>
      <Panel title="Sign out">
        <form action={signOutAction}>
          <AdminButton type="submit" variant="outline">Sign out</AdminButton>
        </form>
      </Panel>
    </SettingsScreen>
  );
}
