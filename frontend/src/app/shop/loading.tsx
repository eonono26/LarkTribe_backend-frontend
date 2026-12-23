export default function Loading() {
  return (
    <div className="pt-16 animate-pulse" aria-busy="true">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-0.5 gap-y-10">
        {Array.from({ length: 8 }).map((_, i) => (<div key={i}><div className="aspect-[2/3] bg-stone-100" /><div className="h-3 w-3/4 bg-stone-100 mt-3 mx-2" /><div className="h-3 w-1/3 bg-stone-100 mt-2 mx-2" /></div>))}
      </div>
    </div>
  );
}
