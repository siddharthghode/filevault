import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Upload } from "lucide-react";

import { filesApi } from "@/api/files";
import { Button } from "@/components/ui/button";
import { FileBrowser } from "@/features/files/FileBrowser";
import { QuickUploadModal } from "@/features/files/QuickUploadModal";
import { type FileCategory } from "@/types/api";

export function AllFilesPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FileCategory | "all">("all");
  const [ordering, setOrdering] = useState("-created_at");
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["files", "all", { search, category, ordering, page }],
    queryFn: () =>
      filesApi.list({
        search: search || undefined,
        category,
        ordering,
        page,
        page_size: 24,
      }),
  });

  const files = data?.results ?? [];
  const totalCount = data?.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">All Files</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, preview, and manage all {totalCount} files in your vault.
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" />
          Upload files
        </Button>
      </div>

      <FileBrowser
        files={files}
        isLoading={isLoading}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        category={category}
        onCategoryChange={(val) => {
          setCategory(val);
          setPage(1);
        }}
        ordering={ordering}
        onOrderingChange={(val) => {
          setOrdering(val);
          setPage(1);
        }}
        onUploadClick={() => setUploadOpen(true)}
      />

      {(data?.previous || data?.next) && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
          <span className="text-slate-500">
            Page {page} • {totalCount} total files
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!data?.previous}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!data?.next}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <QuickUploadModal open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
