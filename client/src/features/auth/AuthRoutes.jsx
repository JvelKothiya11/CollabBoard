import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-canvas text-muted flex items-center justify-center text-[14px]">
      Restoring your session...
    </div>
  );
}

export function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const isAuthReady = useAuthStore((s) => s.isAuthReady);
  const location = useLocation();

  if (!isAuthReady) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const user = useAuthStore((s) => s.user);
  const isAuthReady = useAuthStore((s) => s.isAuthReady);

  if (!isAuthReady) return <AuthLoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}