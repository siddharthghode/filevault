import { ShieldCheck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UploadDropzone } from "@/features/files/UploadDropzone";

export function UploadPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Upload Files</h1>
        <p className="mt-1 text-sm text-slate-500">
          Add files to your private encrypted vault. Select a destination folder or upload to root.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Encrypted Cloud Upload</CardTitle>
          <CardDescription>
            Every file is validated for type safety, hashed with SHA-256, and stored privately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UploadDropzone />
        </CardContent>
      </Card>

      <div className="flex items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-indigo-800">
        <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
        <span>
          Uploads are isolated under your private tenant prefix and never publicly accessible.
        </span>
      </div>
    </div>
  );
}
