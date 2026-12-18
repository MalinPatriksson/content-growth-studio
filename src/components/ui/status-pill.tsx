import { cn } from "@/lib/utils";

const labels = {
  draft: "Utkast",
  review: "För granskning",
  approved: "Godkänd",
  rendered: "Exporterad",
};

export function StatusPill({ status }: { status: keyof typeof labels }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
        status === "draft" && "bg-[#ecece7] text-[#62665f]",
        status === "review" && "bg-[#fff0d4] text-[#8c571a]",
        status === "approved" && "bg-[#dff2e7] text-[#276847]",
        status === "rendered" && "bg-[#e6e2f5] text-[#5b4b84]",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {labels[status]}
    </span>
  );
}
