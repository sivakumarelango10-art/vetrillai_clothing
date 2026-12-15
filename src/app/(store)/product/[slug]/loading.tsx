export default function Loading() {
  return (
    <div className="container-luxe grid gap-10 pt-10 pb-20 lg:grid-cols-12">
      <div className="skeleton-shimmer aspect-[3/4] lg:col-span-7" />
      <div className="space-y-4 lg:col-span-4 lg:col-start-9">
        <div className="skeleton-shimmer h-3 w-24" />
        <div className="skeleton-shimmer h-12 w-4/5" />
        <div className="skeleton-shimmer h-5 w-32" />
        <div className="skeleton-shimmer mt-8 h-12 w-full" />
        <div className="skeleton-shimmer h-12 w-full" />
      </div>
    </div>
  );
}
