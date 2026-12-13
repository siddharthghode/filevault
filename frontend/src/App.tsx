import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "@/layouts/AppLayout";
import { AllFilesPage } from "@/pages/AllFilesPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { FilePreviewPage } from "@/pages/FilePreviewPage";
import { FoldersPage } from "@/pages/FoldersPage";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { RecentFilesPage } from "@/pages/RecentFilesPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { StorageUsagePage } from "@/pages/StorageUsagePage";
import { UploadPage } from "@/pages/UploadPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/files" element={<AllFilesPage />} />
          <Route path="/files/:fileId/preview" element={<FilePreviewPage />} />
          <Route path="/folders" element={<FoldersPage />} />
          <Route path="/folders/:folderId" element={<FoldersPage />} />
          <Route path="/recent" element={<RecentFilesPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/storage" element={<StorageUsagePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
