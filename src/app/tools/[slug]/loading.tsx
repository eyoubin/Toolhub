import { Skeleton } from "@/components/ui/skeleton";

export default function ToolLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-xl border" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-64 border" />
          <Skeleton className="h-4 w-96 max-w-full border" />
        </div>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Skeleton className="h-72 rounded-xl border" />
        <Skeleton className="h-72 rounded-xl border" />
      </div>
    </div>
  );
}
