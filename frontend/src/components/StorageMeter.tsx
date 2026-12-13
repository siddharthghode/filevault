import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/utils/format";

interface StorageMeterProps {
  usedBytes: number;
  quotaBytes: number;
  percent: number;
  compact?: boolean;
  className?: string;
}

export function StorageMeter({
  usedBytes,
  quotaBytes,
  percent,
  compact = false,
  className,
}: StorageMeterProps) {
  const indicatorClass =
    percent >= 90 ? "bg-red-500" : percent >= 75 ? "bg-amber-500" : "bg-indigo-600";

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">
          {compact ? "Storage" : "Storage used"}
        </span>
        <span className="tabular-nums text-slate-500">
          {percent.toFixed(1)}%
        </span>
      </div>
      <Progress value={percent} indicatorClassName={indicatorClass} className="h-2" />
      <p className="tabular-nums text-xs text-slate-500">
        <span className="font-medium text-slate-800">{formatBytes(usedBytes)}</span> of{" "}
        {formatBytes(quotaBytes)}
      </p>
    </div>
  );
}
