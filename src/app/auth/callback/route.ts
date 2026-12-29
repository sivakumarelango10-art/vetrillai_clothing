import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { landingPath } from "@/lib/safe-path";
import { completeSignIn } from "@/server/auth";
import { toFailure } from "@/server/failure";
import { logError } from "@/server/log";
import { RateLimitError, rateLimit } from "@/server/rate-limit";
import { UserError } from "@/server/session";
import { createClient } from "@/utils/supabase/server";

const EMAIL_TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

/** Where Google and the links in our emails return to. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  let target = "/login?error=link";
  try {
    await rateLimit("oauth");
    const { auth } = await createClient();
    const result = code
      ? await auth.exchangeCodeForSession(code)
      : tokenHash && type && EMAIL_TYPES.includes(type)
        ? await auth.verifyOtp({ token_hash: tokenHash, type })
        : null;
    const refused = result?.error;
    if (refused) after(() => logError({ source: "auth", route: "callback", status: 401, code: "INVALID_LINK", error: refused.code }));
    const user = result?.data.user;
    const next = params.get("next");
    if (user) target = landingPath(await completeSignIn(user), type === "recovery" && !next?.startsWith("/reset-password") ? "/reset-password" : next);
    // The visitor pressed Cancel on Google's page.
    else if (params.get("error") === "access_denied" && !params.get("error_code")) target = "/login";
  } catch (e) {
    if (e instanceof RateLimitError) target = "/login?error=busy";
    else if (e instanceof UserError) target = "/login?error=suspended";
    else {
      toFailure("auth", "callback", e);
      target = "/login?error=server";
    }
  }
  redirect(target);
}
