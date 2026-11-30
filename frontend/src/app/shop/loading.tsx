export default function Loading() {
  return (
    <div className="pt-10 animate-pulse" aria-busy="true">
      <div className="h-3 w-24 bg-stone-100 mb-4" /><div className="h-10 w-64 bg-stone-100 mb-10" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 md:gap-x-6 gap-y-10">
        {Array.from({ length: 8 }).map((_, i) => (<div key={i}><div className="aspect-[3/4] bg-stone-100" /><div className="h-3 w-3/4 bg-stone-100 mt-3" /><div className="h-3 w-1/3 bg-stone-100 mt-2" /></div>))}
      </div>
    </div>
  );
}
