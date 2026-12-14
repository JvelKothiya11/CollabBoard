import { useOutletContext } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { BoardTile } from "./BoardTile";

function getGreeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDateHeading(date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function HomePage() {
  const user = useAuthStore((s) => s.user);
  const { activeWorkspace, boards = [], boardsLoading, openNewBoard } =
    useOutletContext();

  const now = new Date();
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const canCreate = activeWorkspace?.role !== "viewer";

  return (
    <div className="max-w-[1160px] mx-auto">
      <p className="font-mono text-[12px] text-muted">
        {formatDateHeading(now)}
      </p>
      <h1 className="mt-1 font-display text-[34px] sm:text-[40px] leading-[1.1] font-normal">
        {getGreeting(now.getHours())}, {firstName}
      </h1>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Boards column */}
        <section aria-labelledby="home-boards-heading">
          <h2
            id="home-boards-heading"
            className="font-display text-[22px] leading-[1.2] font-normal"
          >
            Boards
          </h2>

          {boardsLoading ? (
            <div className="mt-4 rounded-list border border-line bg-card p-8 shadow-rest text-[14px] text-muted">
              Loading boards...
            </div>
          ) : boards.length === 0 ? (
            <div className="mt-4 rounded-list border border-line bg-card p-8 shadow-rest space-y-3">
              <p className="text-[14px] text-muted">No boards yet.</p>
              {canCreate && (
                <button
                  type="button"
                  onClick={openNewBoard}
                  className="h-[36px] px-4 rounded-ctl bg-acc text-acc-on text-[13.5px] font-medium hover:opacity-95 cursor-pointer"
                >
                  Create board
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 min-[1680px]:grid-cols-3 gap-5">
              {boards.map((board) => (
                <BoardTile key={board.id} board={board} />
              ))}
            </div>
          )}
        </section>

        {/* Up next for you column */}
        <section aria-labelledby="home-upnext-heading">
          <h2
            id="home-upnext-heading"
            className="font-display text-[22px] leading-[1.2] font-normal"
          >
            Up next for you
          </h2>

          <div className="mt-4 rounded-list border border-line bg-card p-4 shadow-rest">
            <p className="text-[12.5px] font-medium text-muted pb-3 border-b border-line">
              Due this week
            </p>
            <p className="pt-4 text-[13.5px] text-muted">
              Cards assigned to you with upcoming due dates will appear here.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
