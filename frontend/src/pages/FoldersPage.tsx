import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Folder as FolderIcon,
  FolderPlus,
  MoreVertical,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { foldersApi } from "@/api/folders";
import { BreadcrumbNav } from "@/components/BreadcrumbNav";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { FileBrowser } from "@/features/files/FileBrowser";
import { QuickUploadModal } from "@/features/files/QuickUploadModal";
import { FolderFormDialog } from "@/features/folders/FolderFormDialog";
import { type FileCategory, type FolderItem } from "@/types/api";
import { formatBytes } from "@/utils/format";

export function FoldersPage() {
  const { folderId } = useParams<{ folderId?: string }>();
  const currentFolderId = folderId || null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FileCategory | "all">("all");
  const [ordering, setOrdering] = useState("-created_at");

  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderItem | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<FolderItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data: currentFolder } = useQuery({
    queryKey: ["folders", "detail", currentFolderId],
    queryFn: () => foldersApi.get(currentFolderId!),
    enabled: Boolean(currentFolderId),
  });

  const { data: subfolders = [], isLoading: foldersLoading } = useQuery({
    queryKey: ["folders", "list", currentFolderId],
    queryFn: () => foldersApi.list({ parent: currentFolderId }),
  });

  const { data: filesData, isLoading: filesLoading } = useQuery({
    queryKey: ["files", "folder", currentFolderId, { search, category, ordering }],
    queryFn: () =>
      filesApi.list({
        folder: currentFolderId,
        search: search || undefined,
        category,
        ordering,
        page_size: 50,
      }),
  });

  const deleteFolderMutation = useMutation({
    mutationFn: (folder: FolderItem) =>
      foldersApi.delete(folder.id, folder.file_count > 0 || folder.subfolder_count > 0),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["storage-summary"] });
      toast.success("Folder deleted");
      setDeletingFolder(null);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to delete folder"));
    },
  });

  const navigateToFolder = (targetId: string | null) => {
    setSearch("");
    navigate(targetId ? `/folders/${targetId}` : "/folders");
  };

  const files = filesData?.results ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {currentFolder ? currentFolder.name : "My Folders"}
          </h1>
          <BreadcrumbNav
            items={currentFolder?.breadcrumbs ?? []}
            onNavigate={navigateToFolder}
          />
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
            <FolderPlus className="h-4 w-4" />
            New folder
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-4 w-4" />
            Upload here
          </Button>
        </div>
      </div>

      {/* Subfolders section */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Folders ({subfolders.length})
        </h2>

        {foldersLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : subfolders.length === 0 ? (
          currentFolderId === null && files.length === 0 ? (
            <EmptyState
              icon={FolderPlus}
              title="No folders yet"
              description="Create folders to organize documents, projects, media, and archives cleanly."
              action={
                <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
                  <FolderPlus className="h-4 w-4" />
                  Create your first folder
                </Button>
              }
            />
          ) : (
            <p className="text-xs text-slate-400">No subfolders in this directory.</p>
          )
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {subfolders.map((folder) => (
              <div
                key={folder.id}
                className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-soft transition-all hover:border-indigo-200 hover:shadow-card"
              >
                <button
                  type="button"
                  onClick={() => navigateToFolder(folder.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-100">
                    <FolderIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                      {folder.name}
                    </p>
                    <p className="tabular-nums text-xs text-slate-500">
                      {folder.file_count} files • {formatBytes(folder.total_size_bytes)}
                    </p>
                  </div>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditingFolder(folder)}>
                      <Pencil className="h-4 w-4 text-slate-500" />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeletingFolder(folder)}
                      className="text-red-600 focus:bg-red-50 focus:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Files in current folder */}
      <section className="space-y-3 pt-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Files in {currentFolder ? currentFolder.name : "Root Vault"}
        </h2>

        <FileBrowser
          files={files}
          isLoading={filesLoading}
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          ordering={ordering}
          onOrderingChange={setOrdering}
          onUploadClick={() => setUploadOpen(true)}
          emptyTitle="No files in this folder"
          emptyDescription="Upload files directly into this folder or move existing files here."
        />
      </section>

      <FolderFormDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        parentId={currentFolderId}
      />

      <FolderFormDialog
        open={Boolean(editingFolder)}
        onOpenChange={(open) => !open && setEditingFolder(null)}
        folder={editingFolder}
      />

      <ConfirmDialog
        open={Boolean(deletingFolder)}
        onOpenChange={(open) => !open && setDeletingFolder(null)}
        title="Delete folder?"
        description={
          deletingFolder && (deletingFolder.file_count > 0 || deletingFolder.subfolder_count > 0)
            ? `"${deletingFolder.name}" contains ${deletingFolder.file_count} files and ${deletingFolder.subfolder_count} subfolders. Deleting it will permanently remove everything inside.`
            : `"${deletingFolder?.name}" will be permanently deleted.`
        }
        confirmLabel="Delete folder"
        destructive
        isLoading={deleteFolderMutation.isPending}
        onConfirm={() => deletingFolder && deleteFolderMutation.mutate(deletingFolder)}
      />

      <QuickUploadModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        defaultFolderId={currentFolderId}
      />
    </div>
  );
}
