import { ChevronRight, Home } from "lucide-react";

import { type BreadcrumbItem } from "@/types/api";

interface BreadcrumbNavProps {
  rootLabel?: string;
  items: BreadcrumbItem[];
  onNavigate: (folderId: string | null) => void;
}

export function BreadcrumbNav({
  rootLabel = "My Folders",
  items,
  onNavigate,
}: BreadcrumbNavProps) {
  return (
    <nav aria-label="Folder breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
      <button
        type="button"
        onClick={() => onNavigate(null)}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <Home className="h-3.5 w-3.5" />
        <span>{rootLabel}</span>
      </button>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <div key={item.id} className="flex items-center gap-1">
            <ChevronRight className="h-4 w-4 text-slate-400" />
            <button
              type="button"
              onClick={() => onNavigate(item.id)}
              disabled={isLast}
              className={
                isLast
                  ? "rounded-md px-2 py-1 font-semibold text-slate-900"
                  : "rounded-md px-2 py-1 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              }
            >
              {item.name}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
