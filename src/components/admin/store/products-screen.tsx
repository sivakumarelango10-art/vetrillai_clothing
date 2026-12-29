"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { ProductsTable } from "./products-table";
import { CategoriesScreen, CollectionsScreen } from "./taxonomy";

const VIEWS = [
  { view: null, label: "All products", Screen: ProductsTable },
  { view: "categories", label: "Categories", Screen: CategoriesScreen },
  { view: "collections", label: "Collections", Screen: CollectionsScreen },
] as const;

/** Everything about products in one place: the products themselves and how they are grouped. */
export function ProductsScreen() {
  const asked = useSearchParams().get("view");
  const { view, Screen } = VIEWS.find((v) => v.view === asked) ?? VIEWS[0];
  return (
    <>
      <nav aria-label="Products" className="mb-6 flex gap-1 overflow-x-auto border-b border-[#EAEAEA]">
        {VIEWS.map((v) => (
          <Link
            key={v.label}
            href={v.view ? `/admin/products?view=${v.view}` : "/admin/products"}
            aria-current={v.view === view ? "page" : undefined}
            className={cn("-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium transition-colors", v.view === view ? "border-[#111] text-[#111]" : "border-transparent text-[#666] hover:text-[#111]")}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      <Screen />
    </>
  );
}
