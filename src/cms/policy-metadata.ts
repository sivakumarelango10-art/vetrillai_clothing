import "server-only";
import type { Metadata } from "next";
import { getContent } from "./content";
import type { PolicyKey } from "./schema";

export async function policyMetadata(key: PolicyKey): Promise<Metadata> {
  const p = (await getContent()).library.policies.find((x) => x.key === key);
  return { title: p?.title, description: p?.description, alternates: { canonical: `/${key}` } };
}
