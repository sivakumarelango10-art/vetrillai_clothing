import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getSupabaseConfig, isSupabaseConfigured } from "./config";

export async function updateSession(request: NextRequest) {
  // Without Supabase there is no session to refresh; the storefront must still load.
  if (!isSupabaseConfigured) return { response: NextResponse.next({ request }), signedIn: false, role: async () => "none" as const };

  const { url, key } = getSupabaseConfig();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  /** From the profiles table, never from the token. "none" is a customer or a suspended account. */
  const role = async (): Promise<"admin" | "developer" | "none" | "unknown"> => {
    const { data: p, error } = await supabase.from("profiles").select("role, account_status").eq("id", id ?? "").maybeSingle();
    if (error) return "unknown";
    return (p?.role === "admin" || p?.role === "developer") && p.account_status === "active" ? p.role : "none";
  };
  return { response: supabaseResponse, signedIn: Boolean(id), role };
}
