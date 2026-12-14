import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "./store/authStore";
import { ProtectedRoute, PublicOnlyRoute } from "./features/auth/AuthRoutes";
import { SignInPage } from "./features/auth/SignInPage";
import { CreateAccountPage } from "./features/auth/CreateAccountPage";
import { ThemeSwitch } from "./components/ThemeSwitch";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function TempAuthenticatedHome() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <main className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-list border border-line bg-card p-6 shadow-rest space-y-4">
        <h1 className="font-display text-[30px] leading-[1.15] font-normal">
          Signed in as {user?.name}
        </h1>
        <p className="font-mono text-[12px] text-muted">{user?.email}</p>
        <ThemeSwitch />
        <button
          type="button"
          onClick={logout}
          className="h-[36px] px-4 rounded-ctl border border-dan text-dan text-[13.5px] font-medium hover:bg-dan-bg cursor-pointer"
        >
          Sign out
        </button>
      </div>
    </main>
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
            <Route path="/" element={<TempAuthenticatedHome />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}