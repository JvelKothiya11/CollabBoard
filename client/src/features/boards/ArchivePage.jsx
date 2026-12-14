import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  deleteBoardRequest,
  listWorkspaceBoardsRequest,
  updateBoardRequest,
} from "../../api/boards.api";
import { BOARD_COLOR_MAP } from "../../constants/boardColors";
import { useToastStore } from "../../store/toastStore";

export function ArchivePage() {
  const { activeWorkspace } = useOutletContext();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const [confirmBoardId, setConfirmBoardId] = useState(null);
  const [confirmTitle, setConfirmTitle] = useState("");

  const canEdit = activeWorkspace?.role !== "viewer";
  const isOwner = activeWorkspace?.role === "owner";

  const archivedQuery = useQuery({
    queryKey: ["boards", activeWorkspace?.id, "archived"],
    queryFn: () => listWorkspaceBoardsRequest(activeWorkspace.id, true),
    enabled: Boolean(activeWorkspace?.id),
  });

  const restoreMutation = useMutation({
    mutationFn: (boardId) => updateBoardRequest({ boardId, archived: false }),
    onSuccess: async (board) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["boards", activeWorkspace.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["boards", activeWorkspace.id, "archived"],
        }),
      ]);
      addToast({ message: `Restored "${board.title}"` });
    },
    onError: (err) => {
      addToast({
        message: getApiErrorMessage(err, "Could not restore board."),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBoardRequest,
    onSuccess: async () => {
      setConfirmBoardId(null);
      setConfirmTitle("");
      await queryClient.invalidateQueries({
        queryKey: ["boards", activeWorkspace.id, "archived"],
      });
      addToast({ message: "Board deleted forever" });
    },
    onError: (err) => {
      addToast({
        message: getApiErrorMessage(err, "Could not delete board."),
      });
    },
  });

  const archivedBoards = archivedQuery.data || [];

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      <div>
        <h1 className="font-display text-[34px] sm:text-[40px] leading-[1.1] font-normal">
          Archive
        </h1>
        <p className="mt-1.5 text-[14px] text-muted">
          Archived boards in {activeWorkspace?.name}.
        </p>
      </div>

      {archivedQuery.isPending ? (
        <p className="text-[14px] text-muted">Loading archived boards...</p>
      ) : archivedBoards.length === 0 ? (
        <div className="rounded-list border border-line bg-card p-8 shadow-rest text-[14px] text-muted">
          No archived boards.
        </div>
      ) : (
        <ul className="rounded-list border border-line bg-card shadow-rest divide-y divide-line">
          {archivedBoards.map((board) => {
            const tone = BOARD_COLOR_MAP[board.color] || BOARD_COLOR_MAP.blue;
            const confirming = confirmBoardId === board.id;

            return (
              <li key={board.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-3 h-3 shrink-0 rounded-[3px] ${tone.dot}`}
                    />
                    <span className="text-[15px] font-medium text-ink truncate">
                      {board.title}
                    </span>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={restoreMutation.isPending}
                        onClick={() => restoreMutation.mutate(board.id)}
                        className="h-[32px] px-3 rounded-ctl border border-line bg-canvas text-[13px] font-medium text-ink hover:bg-col cursor-pointer"
                      >
                        Restore
                      </button>

                      {isOwner && !confirming && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmBoardId(board.id);
                            setConfirmTitle("");
                          }}
                          className="h-[32px] px-3 rounded-ctl border border-dan text-[13px] font-medium text-dan hover:bg-dan-bg cursor-pointer"
                        >
                          Delete forever
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {confirming && isOwner && (
                  <div className="rounded-card border border-dan/40 bg-canvas p-4 space-y-2.5 max-w-[440px]">
                    <p className="text-[13px] text-ink">
                      Type{" "}
                      <span className="font-mono font-medium">
                        {board.title}
                      </span>{" "}
                      to confirm.
                    </p>
                    <input
                      type="text"
                      value={confirmTitle}
                      onChange={(e) => setConfirmTitle(e.target.value)}
                      placeholder={board.title}
                      className="w-full h-[34px] rounded-ctl border border-line bg-card px-2.5 text-[13px] text-ink focus:border-dan focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          confirmTitle !== board.title ||
                          deleteMutation.isPending
                        }
                        onClick={() => deleteMutation.mutate(board.id)}
                        className="h-[30px] px-3 rounded-ctl border border-dan text-dan text-[12.5px] font-medium hover:bg-dan-bg disabled:opacity-45 cursor-pointer"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmBoardId(null);
                          setConfirmTitle("");
                        }}
                        className="h-[30px] px-2.5 text-[12.5px] text-muted hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
