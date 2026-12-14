import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./api/queryClient";
import { useAuthStore } from "./store/authStore";
import { ProtectedRoute, PublicOnlyRoute } from "./features/auth/AuthRoutes";
import { SignInPage } from "./features/auth/SignInPage";
import { CreateAccountPage } from "./features/auth/CreateAccountPage";
import { AppShell } from "./layouts/AppShell";
import { HomePage } from "./features/home/HomePage";

function PlaceholderPage({ title, description }) {
  return (
    <div className="max-w-[900px] mx-auto">
      <h1 className="font-display text-[32px] leading-[1.15] font-normal">
        {title}
      </h1>
      <p className="mt-2 text-[14px] text-muted">{description}</p>
    </div>
  );
}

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
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/members"
                element={
                  <PlaceholderPage
                    title="Members"
                    description="Member roster, role management, and invites come in Step 20."
                  />
                }
              />
              <Route
                path="/archive"
                element={
                  <PlaceholderPage
                    title="Archive"
                    description="Archived boards and cards will appear here in Milestone 2."
                  />
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}