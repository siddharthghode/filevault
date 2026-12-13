export type FileCategory =
  | "image"
  | "document"
  | "video"
  | "audio"
  | "archive"
  | "code"
  | "other";

export interface UserProfile {
  avatar_url: string;
  storage_quota_bytes: number;
  storage_used_bytes: number;
  storage_remaining_bytes: number;
  storage_used_percent: number;
}

export interface UserAccount {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  date_joined: string;
  profile: UserProfile;
}

export interface BreadcrumbItem {
  id: string;
  name: string;
}

export interface FolderItem {
  id: string;
  name: string;
  parent: string | null;
  file_count: number;
  subfolder_count: number;
  total_size_bytes: number;
  breadcrumbs: BreadcrumbItem[];
  created_at: string;
  updated_at: string;
}

export interface FolderTreeItem {
  id: string;
  name: string;
  parent: string | null;
  file_count: number;
  created_at: string;
}

export interface FileItem {
  id: string;
  name: string;
  folder: string | null;
  folder_name: string | null;
  breadcrumbs: BreadcrumbItem[];
  size_bytes: number;
  mime_type: string;
  extension: string;
  category: FileCategory;
  checksum_sha256: string;
  is_previewable: boolean;
  is_text_previewable: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface PresignedFileUrl {
  url: string;
  filename: string;
  mime_type: string;
  category: FileCategory;
  is_previewable: boolean;
  is_text_previewable: boolean;
  expires_in: number;
}

export interface CategoryBreakdown {
  category: FileCategory;
  count: number;
  total_bytes: number;
  percentage: number;
}

export interface StorageSummary {
  total_files: number;
  total_folders: number;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  storage_remaining_bytes: number;
  storage_used_percent: number;
  breakdown: CategoryBreakdown[];
  largest_files: FileItem[];
  recent_uploads: FileItem[];
}

export interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}
