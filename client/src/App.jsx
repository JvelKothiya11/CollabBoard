import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./api/queryClient";
import { useAuthStore } from "./store/authStore";
import { ProtectedRoute, PublicOnlyRoute } from "./features/auth/AuthRoutes";
import { SignInPage } from "./features/auth/SignInPage";
import { CreateAccountPage } from "./features/auth/CreateAccountPage";
import { ForgotPasswordPage } from "./features/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { ArchivePage } from "./features/boards/ArchivePage";
import { BoardPage } from "./features/boards/BoardPage";
import { MembersPage } from "./features/workspaces/MembersPage";
import { AppShell } from "./layouts/AppShell";
import { HomePage } from "./features/home/HomePage";

export default function App() {
  const bootstrapAuth = useAuthStore((s) => s.bootstrapAuth);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<SignInPage />} />
            <Route path="/register" element={<CreateAccountPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/boards/:boardId" element={<BoardPage />} />
              <Route path="/members" element={<MembersPage />} />
              <Route path="/archive" element={<ArchivePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
