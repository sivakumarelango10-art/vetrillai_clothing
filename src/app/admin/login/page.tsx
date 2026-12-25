import { redirect } from "next/navigation";

/* Old address of the admin sign-in. Everyone now uses /login. */
export default function AdminLoginPage() {
  redirect("/login?next=/admin");
}
