import {
  FileArchive,
  FileCode2,
  File as FileIcon,
  FileImage,
  FileMusic,
  FileText,
  FileVideo,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { type FileCategory } from "@/types/api";

interface FileTypeIconProps {
  category: FileCategory;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const STYLE_MAP: Record<
  FileCategory,
  { icon: typeof FileIcon; bg: string; fg: string }
> = {
  image: { icon: FileImage, bg: "bg-indigo-50", fg: "text-indigo-600" },
  document: { icon: FileText, bg: "bg-violet-50", fg: "text-violet-600" },
  video: { icon: FileVideo, bg: "bg-pink-50", fg: "text-pink-600" },
  audio: { icon: FileMusic, bg: "bg-sky-50", fg: "text-sky-600" },
  archive: { icon: FileArchive, bg: "bg-amber-50", fg: "text-amber-600" },
  code: { icon: FileCode2, bg: "bg-emerald-50", fg: "text-emerald-600" },
  other: { icon: FileIcon, bg: "bg-slate-100", fg: "text-slate-600" },
};

export function FileTypeIcon({ category, className, size = "md" }: FileTypeIconProps) {
  const { icon: Icon, bg, fg } = STYLE_MAP[category] || STYLE_MAP.other;
  const boxSize =
    size === "sm" ? "h-8 w-8 rounded-lg" : size === "lg" ? "h-12 w-12 rounded-xl" : "h-10 w-10 rounded-lg";
  const iconSize = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";

  return (
    <div className={cn("flex shrink-0 items-center justify-center", boxSize, bg, fg, className)}>
      <Icon className={iconSize} />
    </div>
  );
}
