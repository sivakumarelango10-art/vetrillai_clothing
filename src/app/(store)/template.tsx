/* Route-level entrance. It only moves (never hides) the page, so the content counts as visible from the first paint,
   and the transform ends at "none": fixed children such as drawers keep the window as their frame. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
