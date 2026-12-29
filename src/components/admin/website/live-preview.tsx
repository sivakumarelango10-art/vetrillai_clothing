"use client";

import { useState } from "react";
import { pagePath } from "../admin-shell";
import { useEditor } from "../cms/editor-store";
import { PreviewFrame } from "../cms/preview-frame";
import { FilterSelect } from "../cms/ui";

export function LivePreview() {
  const pages = useEditor((s) => s.content.pages);
  const products = useEditor((s) => s.content.catalog.products);
  const collections = useEditor((s) => s.content.catalog.collections);
  const [path, setPath] = useState("/");
  const options = [
    ...pages.map((p) => ({ value: pagePath(p), label: p.kind === "home" ? "Homepage" : p.title })),
    { value: "/shop", label: "Shop" },
    ...(products[0] ? [{ value: `/product/${products[0].slug}`, label: `Product: ${products[0].name}` }] : []),
    ...collections.map((c) => ({ value: `/collections/${c.slug}`, label: `Collection: ${c.name}` })),
    { value: "/cart", label: "Bag" },
    { value: "/checkout", label: "Checkout" },
    { value: "/faq", label: "FAQ" },
  ];
  return (
    <div className="flex h-[calc(100dvh-5.5rem-var(--status-h,0px))] min-h-[480px] flex-col gap-3 sm:h-[calc(100dvh-6rem-var(--status-h,0px))]">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-base font-semibold">Live preview</h1>
        <FilterSelect label="Page to preview" value={path} onChange={setPath} options={options} />
        <p className="text-xs text-[#666]">Shows the draft with your unsaved edits. Visitors can&apos;t see it.</p>
      </div>
      <PreviewFrame path={path} className="flex-1" />
    </div>
  );
}
