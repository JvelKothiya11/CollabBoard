import { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { queryClient } from "./api/queryClient";
import { getBoardDetailsRequest } from "./api/boards.api";
import { useAuthStore } from "./store/authStore";
import { ProtectedRoute, PublicOnlyRoute } from "./features/auth/AuthRoutes";
import { SignInPage } from "./features/auth/SignInPage";
import { CreateAccountPage } from "./features/auth/CreateAccountPage";
import { MembersPage } from "./features/workspaces/MembersPage";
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

function TempBoardPreview() {
  const { boardId } = useParams();
  const boardQuery = useQuery({
    queryKey: ["board", boardId],
    queryFn: () => getBoardDetailsRequest(boardId),
    enabled: Boolean(boardId),
  });

  if (boardQuery.isPending) {
    return <p className="text-[14px] text-muted">Loading board...</p>;
  }
  if (boardQuery.isError) {
    return <p className="text-[14px] text-dan">Could not load board.</p>;
  }

  const { board, lists } = boardQuery.data;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-[32px] leading-[1.15] font-normal">
        {board.title}
      </h1>
      <p className="text-[13.5px] text-muted">
        {lists.length} lists ready. Full Kanban lists and drag-and-drop come in
        Step 24.
      </p>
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
              <Route path="/boards/:boardId" element={<TempBoardPreview />} />
              <Route path="/members" element={<MembersPage />} />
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
