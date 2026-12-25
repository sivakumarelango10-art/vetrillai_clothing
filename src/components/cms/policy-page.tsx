"use client";

import { useSite } from "@/cms/client/site-context";
import type { PolicyKey } from "@/cms/schema";
import { LegalPage } from "../shared/page-header";

/** Policy text from Content › Policies & FAQ. */
export function PolicyView({ policy }: { policy: PolicyKey }) {
  const p = useSite().library.policies.find((x) => x.key === policy);
  if (!p) return null;
  return <LegalPage eyebrow={p.eyebrow} title={p.title} updated={p.updated} sections={p.sections.map((s) => ({ heading: s.heading, body: s.body.split(/\n\s*\n/).filter(Boolean) }))} />;
}
