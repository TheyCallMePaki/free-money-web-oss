import { LoadingSkeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <LoadingSkeleton className="h-4 w-36" />
        <LoadingSkeleton className="h-10 w-72 max-w-full" />
        <LoadingSkeleton className="h-4 w-full max-w-2xl" />
      </div>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <LoadingSkeleton className="h-32" key={index} />
        ))}
      </section>
      <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <LoadingSkeleton className="h-80" />
        <LoadingSkeleton className="h-80" />
      </section>
    </div>
  );
}
