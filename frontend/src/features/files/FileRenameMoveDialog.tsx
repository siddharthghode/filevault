import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { foldersApi } from "@/api/folders";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type FileItem } from "@/types/api";

const fileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "File name is required")
    .max(255, "File name is too long")
    .refine((v) => !v.includes("/") && !v.includes("\\") && !v.includes(".."), "Invalid filename"),
  folder: z.string(),
});

type FileUpdateFormValues = z.infer<typeof fileUpdateSchema>;

interface FileRenameMoveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: FileItem | null;
}

export function FileRenameMoveDialog({
  open,
  onOpenChange,
  file,
}: FileRenameMoveDialogProps) {
  const queryClient = useQueryClient();

  const { data: folderTree = [] } = useQuery({
    queryKey: ["folders", "tree"],
    queryFn: foldersApi.tree,
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FileUpdateFormValues>({
    resolver: zodResolver(fileUpdateSchema),
    defaultValues: {
      name: file?.name || "",
      folder: file?.folder || "root",
    },
  });

  useEffect(() => {
    if (open && file) {
      reset({
        name: file.name,
        folder: file.folder || "root",
      });
    }
  }, [open, file, reset]);

  const mutation = useMutation({
    mutationFn: async (values: FileUpdateFormValues) => {
      if (!file) return;
      return filesApi.update(file.id, {
        name: values.name,
        folder: values.folder === "root" ? null : values.folder,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      queryClient.invalidateQueries({ queryKey: ["storage-summary"] });
      toast.success("File updated");
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Unable to update file"));
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename or move file</DialogTitle>
          <DialogDescription>
            Update the file display name or move it into another folder.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="file-name">File name</Label>
            <Input id="file-name" {...register("name")} />
            {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="file-folder">Destination folder</Label>
            <select
              id="file-folder"
              {...register("folder")}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-900 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/20 focus-visible:border-indigo-500"
            >
              <option value="root">My Vault (Root)</option>
              {folderTree.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
