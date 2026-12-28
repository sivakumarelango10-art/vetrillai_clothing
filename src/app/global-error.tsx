"use client";

import { ERRORS } from "@/lib/errors";

/* The last resort: the root layout itself failed, so there is no stylesheet, font or provider to rely on. */
const button = { display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 28px", border: "1px solid #161513", fontSize: 15, fontWeight: 600, textDecoration: "none", cursor: "pointer" } as const;

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : "";
  const { title, message } = ERRORS[500];
  return (
    <html lang="en-IN">
      <head>
        <title>{title}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body style={{ margin: 0, background: "#f7f3ec", color: "#161513", fontFamily: "Manrope, system-ui, sans-serif" }}>
        <main style={{ minHeight: "100dvh", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "48px 20px", textAlign: "center" }}>
          <p aria-hidden style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: "clamp(96px, 30vw, 200px)", lineHeight: 1, opacity: 0.1 }}>
            500
          </p>
          <h1 style={{ margin: "24px 0 0", fontFamily: "Georgia, serif", fontSize: 34, fontWeight: 400 }}>{title}</h1>
          <p style={{ margin: "16px 0 0", maxWidth: 420, fontSize: 16, lineHeight: 1.6 }}>{message}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", marginTop: 36 }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: "#161513", color: "#f7f3ec", fontFamily: "inherit" }}>
              Try again
            </button>
            {/* A full page load: the router may be what broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, color: "#161513" }}>
              Go to homepage
            </a>
          </div>
          {digest && <p style={{ marginTop: 32, fontSize: 13 }}>Reference {digest}</p>}
        </main>
      </body>
    </html>
  );
}
