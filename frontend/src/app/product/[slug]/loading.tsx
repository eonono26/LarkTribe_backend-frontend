export default function Loading() {
  return (
    <div className="pt-10 grid md:grid-cols-2 gap-8 animate-pulse" aria-busy="true">
      <div className="aspect-[3/4] bg-stone-100" />
      <div><div className="h-8 w-2/3 bg-stone-100 mb-4" /><div className="h-5 w-24 bg-stone-100 mb-8" /><div className="h-12 w-full bg-stone-100" /></div>
    </div>
  );
}
