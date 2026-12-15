import { useEffect, useRef } from "react";
import { Bell, Menu, Plus, Search } from "lucide-react";
import { InboxPopover } from "../components/InboxPopover";

function getModKeyLabel() {
  if (typeof navigator === "undefined") return "Ctrl";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "")
    ? "Cmd"
    : "Ctrl";
}

export function TopBar({
  canInvite,
  onOpenMobileNav,
  onOpenInvite,
  onOpenPalette,
  inboxOpen = false,
  onToggleInbox,
  notifications = [],
  unreadCount = 0,
  inboxLoading = false,
}) {
  const modKey = getModKeyLabel();
  const inboxWrapRef = useRef(null);

  useEffect(() => {
    if (!inboxOpen) return;
    function onMouseDown(e) {
      if (inboxWrapRef.current && !inboxWrapRef.current.contains(e.target)) {
        onToggleInbox?.(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") {
        onToggleInbox?.(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inboxOpen, onToggleInbox]);

  return (
    <header className="h-[64px] shrink-0 border-b border-line bg-canvas px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="p-2 rounded-ctl border border-line bg-card text-ink lg:hidden cursor-pointer"
        >
          <Menu size={18} />
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          title={`Search or run a command (${modKey}+K)`}
          className="w-full max-w-[380px] h-[36px] rounded-card border border-line bg-card px-3 flex items-center justify-between gap-2 text-muted hover:border-muted/60 cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[13.5px] truncate">
            <Search size={15} strokeWidth={1.7} className="shrink-0" />
            <span className="truncate">
              Search cards, people, or run a command
            </span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 shrink-0 font-mono text-[11px]">
            <kbd className="px-1.5 py-0.5 rounded-chip bg-col border border-line">
              {modKey}
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded-chip bg-col border border-line">
              K
            </kbd>
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div ref={inboxWrapRef} className="relative">
          <button
            type="button"
            aria-label={
              unreadCount > 0 ? `Inbox (${unreadCount} unread)` : "Inbox"
            }
            aria-expanded={inboxOpen}
            onClick={() => onToggleInbox?.()}
            title="Inbox"
            className={`relative w-[36px] h-[36px] rounded-ctl flex items-center justify-center cursor-pointer transition-colors ${
              inboxOpen
                ? "bg-col text-ink"
                : "text-muted hover:text-ink hover:bg-col"
            }`}
          >
            <Bell size={18} strokeWidth={1.7} />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-dan ring-2 ring-canvas"
              />
            )}
          </button>

          {inboxOpen && (
            <div className="absolute right-0 top-11 z-40">
              <InboxPopover
                notifications={notifications}
                unreadCount={unreadCount}
                isLoading={inboxLoading}
                onClose={() => onToggleInbox?.(false)}
              />
            </div>
          )}
        </div>

        {canInvite && (
          <button
            type="button"
            onClick={onOpenInvite}
            className="h-[36px] px-3.5 rounded-ctl bg-acc text-acc-on text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
          >
            <Plus size={15} strokeWidth={2} />
            Invite
          </button>
        )}
      </div>
    </header>
  );
}