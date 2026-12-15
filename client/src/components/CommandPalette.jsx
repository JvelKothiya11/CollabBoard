import { useEffect, useMemo, useRef, useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Clock,
  Command,
  FolderKanban,
  Home,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  SunMoon,
  Users,
} from "lucide-react";
import {
  searchBoardCardsRequest,
  searchWorkspaceCardsRequest,
} from "../api/boards.api";
import { useRecentStore } from "../store/recentStore";
import { useThemeStore } from "../store/themeStore";

const SCOPES = ["all", "cards", "people", "actions"];
const SCOPE_LABELS = {
  all: "All",
  cards: "Cards",
  people: "People",
  actions: "Actions",
};

const SHORTCUTS = [
  { keys: ["Mod", "K"], desc: "Open search and commands" },
  { keys: ["?"], desc: "Show keyboard shortcuts" },
  { keys: ["N"], desc: "Add card to first list on board" },
  { keys: ["F"], desc: "Filter cards on board" },
  { keys: ["Shift", "A"], desc: "Toggle board activity drawer" },
  { keys: ["Space"], desc: "Lift or drop focused card (drag with arrows)" },
  { keys: ["Mod", "Enter"], desc: "Send comment in card modal" },
  { keys: ["Esc"], desc: "Close topmost modal, palette, or popover" },
];

function getModKeyLabel() {
  if (typeof navigator === "undefined") return "Ctrl";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "")
    ? "Cmd"
    : "Ctrl";
}

function HighlightMatch({ text, query }) {
  const clean = query
    .replace(/(^|\s)[@#]\S*/g, " ")
    .replace(/(^|\s)due:\S*/gi, " ")
    .trim();

  if (!clean) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = String(text).split(new RegExp(`(${escaped})`, "gi"));

  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <strong key={idx} className="font-semibold text-acc">
        {part}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function CommandPaletteInner({
  initialQuery = "",
  workspace,
  members = [],
  boards = [],
  onOpenNewBoard,
  onClose,
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const boardMatch = useMatch("/boards/:boardId");
  const activeBoardId = boardMatch?.params?.boardId || null;

  const recentItems = useRecentStore((s) => s.items);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [scope, setScope] = useState("all");
  const [activeIndex, setActiveIndex] = useState(0);

  const listRef = useRef(null);
  const modKey = getModKeyLabel();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const isShortcutsMode = query.trim() === "?";
  const trimmed = query.trim();
  const hasSearchQuery = Boolean(debouncedQuery && debouncedQuery !== "?");

  // Backend search when user types non-empty search query (excluding pure @person prefix handled locally)
  const needsBackendCardSearch =
    hasSearchQuery && !/^@[^\s]*$/.test(debouncedQuery);

  const searchQuery = useQuery({
    queryKey: [
      "palette-search",
      activeBoardId || workspace?.id,
      Boolean(activeBoardId),
      debouncedQuery,
    ],
    queryFn: () =>
      activeBoardId
        ? searchBoardCardsRequest({
            boardId: activeBoardId,
            q: debouncedQuery,
            limit: 12,
          })
        : searchWorkspaceCardsRequest({
            workspaceId: workspace.id,
            q: debouncedQuery,
            limit: 12,
          }),
    enabled: Boolean(
      needsBackendCardSearch && (activeBoardId || workspace?.id)
    ),
    staleTime: 15_000,
  });

  const membersById = useMemo(
    () => new Map(members.map((m) => [String(m.id), m])),
    [members]
  );

  // Instant local matches for current board cards (also handles @person card lookup)
  const localBoardCards = useMemo(() => {
    if (!activeBoardId || !trimmed || isShortcutsMode) return [];
    const cached = queryClient.getQueryData(["board", activeBoardId]);
    if (!cached?.cards?.length) return [];

    const listMap = new Map(
      (cached.lists || []).map((l) => [String(l.id), l.title])
    );
    const lower = trimmed.toLowerCase();
    const atMatch = lower.match(/^@([^\s]+)$/);

    return cached.cards
      .filter((c) => {
        if (atMatch) {
          const needle = atMatch[1];
          return (c.assignees || []).some((id) =>
            membersById.get(String(id))?.name?.toLowerCase().includes(needle)
          );
        }
        if (lower.startsWith("#") && lower.length > 1) {
          const tag = lower.slice(1);
          return (c.labels || []).some((l) =>
            l.name?.toLowerCase().includes(tag)
          );
        }
        return (
          c.title.toLowerCase().includes(lower) ||
          (c.description || "").toLowerCase().includes(lower)
        );
      })
      .slice(0, 10)
      .map((c) => ({
        ...c,
        listTitle: listMap.get(String(c.listId)) || "",
        boardTitle: cached.board?.title || "",
      }));
  }, [activeBoardId, trimmed, isShortcutsMode, queryClient, membersById]);

  const cardResults = useMemo(() => {
    if (!trimmed || isShortcutsMode) return [];
    const byId = new Map();
    for (const c of searchQuery.data || []) byId.set(c.id, c);
    for (const c of localBoardCards) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values()).slice(0, 12);
  }, [trimmed, isShortcutsMode, searchQuery.data, localBoardCards]);

  const peopleResults = useMemo(() => {
    if (isShortcutsMode) return [];
    const lower = trimmed.toLowerCase();
    const peopleNeedle = lower.startsWith("@") ? lower.slice(1) : lower;
    if (!trimmed) return [];
    return members
      .filter(
        (m) =>
          m.name?.toLowerCase().includes(peopleNeedle) ||
          m.email?.toLowerCase().includes(peopleNeedle)
      )
      .slice(0, 6);
  }, [members, trimmed, isShortcutsMode]);

  const actionResults = useMemo(() => {
    if (isShortcutsMode) return [];
    const baseActions = [
      ...(activeBoardId
        ? peopleResults.slice(0, 2).map((m) => ({
            id: `filter-${m.id}`,
            label: `Filter this board by ${m.name}`,
            icon: SlidersHorizontal,
            shortcut: null,
            run: () => {
              navigate(`/boards/${activeBoardId}?assignee=${m.id}`);
              onClose();
            },
          }))
        : []),
      {
        id: "new-board",
        label: "Create new board",
        icon: Plus,
        shortcut: null,
        run: () => {
          onClose();
          onOpenNewBoard?.();
        },
      },
      {
        id: "go-home",
        label: "Go to Home",
        icon: Home,
        shortcut: null,
        run: () => {
          navigate("/");
          onClose();
        },
      },
      {
        id: "go-members",
        label: "Go to Team & Members",
        icon: Users,
        shortcut: null,
        run: () => {
          navigate("/members");
          onClose();
        },
      },
      {
        id: "go-archive",
        label: "Go to Archive",
        icon: Archive,
        shortcut: null,
        run: () => {
          navigate("/archive");
          onClose();
        },
      },
      {
        id: "toggle-theme",
        label:
          theme === "dark" ? "Switch to Light theme" : "Switch to Dark theme",
        icon: SunMoon,
        shortcut: null,
        run: () => {
          setTheme(theme === "dark" ? "light" : "dark");
          onClose();
        },
      },
      {
        id: "show-shortcuts",
        label: "View keyboard shortcuts",
        icon: Command,
        shortcut: "?",
        run: () => {
          setQuery("?");
        },
      },
    ];

    if (!trimmed) return baseActions.slice(0, 4);
    const lower = trimmed.toLowerCase();
    return baseActions.filter((a) => a.label.toLowerCase().includes(lower));
  }, [
    isShortcutsMode,
    activeBoardId,
    peopleResults,
    trimmed,
    navigate,
    onClose,
    onOpenNewBoard,
    theme,
    setTheme,
  ]);

  const recentBoardsOrItems = useMemo(() => {
    if (trimmed || isShortcutsMode) return [];
    if (recentItems.length > 0) return recentItems;
    return boards.slice(0, 4).map((b) => ({
      id: b.id,
      type: "board",
      title: b.title,
      subtitle: "Board",
      path: `/boards/${b.id}`,
    }));
  }, [trimmed, isShortcutsMode, recentItems, boards]);

  const flatItems = useMemo(() => {
    if (isShortcutsMode) return [];
    const items = [];

    if (!trimmed) {
      if (scope === "all" || scope === "cards") {
        for (const r of recentBoardsOrItems) {
          items.push({
            key: `recent-${r.type}-${r.id}`,
            group: "Recent",
            kind: "recent",
            data: r,
            run: () => {
              navigate(r.path);
              onClose();
            },
          });
        }
      }
      if (scope === "all" || scope === "actions") {
        for (const a of actionResults) {
          items.push({
            key: `action-${a.id}`,
            group: "Actions",
            kind: "action",
            data: a,
            run: a.run,
          });
        }
      }
      return items;
    }

    if (scope === "all" || scope === "cards") {
      for (const c of cardResults) {
        items.push({
          key: `card-${c.id}`,
          group: "Cards",
          kind: "card",
          data: c,
          run: () => {
            navigate(`/boards/${c.boardId}?card=${c.id}`);
            onClose();
          },
        });
      }
    }

    if (scope === "all" || scope === "people") {
      for (const m of peopleResults) {
        items.push({
          key: `person-${m.id}`,
          group: "People",
          kind: "person",
          data: m,
          run: () => {
            if (activeBoardId) {
              navigate(`/boards/${activeBoardId}?assignee=${m.id}`);
            } else {
              navigate("/members");
            }
            onClose();
          },
        });
      }
    }

    if (scope === "all" || scope === "actions") {
      for (const a of actionResults) {
        items.push({
          key: `action-${a.id}`,
          group: "Actions",
          kind: "action",
          data: a,
          run: a.run,
        });
      }
    }

    return items;
  }, [
    isShortcutsMode,
    trimmed,
    scope,
    recentBoardsOrItems,
    actionResults,
    cardResults,
    peopleResults,
    navigate,
    onClose,
    activeBoardId,
  ]);

  const safeActiveIndex =
    flatItems.length === 0 ? 0 : Math.min(activeIndex, flatItems.length - 1);

  const scopeCounts = {
    all: trimmed
      ? cardResults.length + peopleResults.length + actionResults.length
      : recentBoardsOrItems.length + actionResults.length,
    cards: trimmed ? cardResults.length : recentBoardsOrItems.length,
    people: peopleResults.length,
    actions: actionResults.length,
  };

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const idx = SCOPES.indexOf(scope);
      setScope(SCOPES[(idx + 1) % SCOPES.length]);
      setActiveIndex(0);
      return;
    }

    if (flatItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + flatItems.length) % flatItems.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      flatItems[safeActiveIndex]?.run();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[min(120px,12vh)] bg-[var(--overlay)]"
    >
      <div className="w-full max-w-[680px] rounded-modal border border-line bg-card shadow-lift overflow-hidden">
        {/* Search input */}
        <div className="px-4 py-3 border-b border-line flex items-center gap-3">
          <Search size={17} className="text-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search cards, @people, #labels, due:week, or ? for shortcuts"
            aria-label="Search commands and cards"
            className="flex-1 bg-transparent text-[14.5px] text-ink placeholder:text-muted/60 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
              }}
              className="text-[12px] text-muted hover:text-ink cursor-pointer"
            >
              Clear
            </button>
          )}
          <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded-chip bg-col border border-line text-muted">
            Esc
          </kbd>
        </div>

        {/* Scope chips */}
        {!isShortcutsMode && (
          <div className="px-4 py-2 border-b border-line/70 bg-rail/40 flex items-center gap-1.5 overflow-x-auto">
            {SCOPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setScope(s);
                  setActiveIndex(0);
                }}
                className={`h-[26px] px-2.5 rounded-chip text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  scope === s
                    ? "bg-acc-soft text-acc"
                    : "text-muted hover:text-ink hover:bg-col"
                }`}
              >
                <span>{SCOPE_LABELS[s]}</span>
                <span className="font-mono text-[10.5px] opacity-80">
                  {scopeCounts[s]}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div ref={listRef} className="max-h-[380px] overflow-y-auto p-2.5">
          {isShortcutsMode ? (
            <div className="p-2 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-ink">
                  Keyboard shortcuts
                </span>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-[12px] text-acc hover:underline cursor-pointer"
                >
                  Back to search
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SHORTCUTS.map((sc) => (
                  <div
                    key={sc.desc}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-ctl border border-line/70 bg-canvas/60 text-[12.5px]"
                  >
                    <span className="text-ink">{sc.desc}</span>
                    <span className="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                      {sc.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-1.5 py-0.5 rounded-chip bg-card border border-line text-muted"
                        >
                          {k === "Mod" ? modKey : k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : flatItems.length === 0 ? (
            <div className="py-10 text-center text-[13.5px] text-muted">
              {searchQuery.isFetching
                ? "Searching..."
                : trimmed
                  ? `No matches for "${trimmed}"`
                  : "Start typing to search cards, @people, or #labels."}
            </div>
          ) : (
            <div className="space-y-3">
              {["Recent", "Cards", "People", "Actions"].map((groupName) => {
                const groupItems = flatItems.filter(
                  (item) => item.group === groupName
                );
                if (groupItems.length === 0) return null;

                return (
                  <div key={groupName} className="space-y-1">
                    <span className="block px-2.5 text-[11px] font-semibold text-muted">
                      {groupName}
                    </span>

                    {groupItems.map((item) => {
                      const idx = flatItems.indexOf(item);
                      const isActive = idx === safeActiveIndex;

                      if (item.kind === "card") {
                        const c = item.data;
                        const assigneeNames = (c.assignees || [])
                          .map((id) => membersById.get(String(id))?.name)
                          .filter(Boolean);
                        const metaParts = [
                          assigneeNames.length > 0
                            ? `Assigned to ${assigneeNames.join(", ")}`
                            : null,
                          c.boardTitle && !activeBoardId ? c.boardTitle : null,
                          c.listTitle || null,
                        ].filter(Boolean);

                        return (
                          <button
                            key={item.key}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.run}
                            className={`w-full px-3 py-2 rounded-ctl text-left flex items-center justify-between gap-3 cursor-pointer ${
                              isActive ? "bg-acc-soft" : "hover:bg-col"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <LayoutGrid
                                size={15}
                                className={
                                  isActive ? "text-acc shrink-0" : "text-muted shrink-0"
                                }
                              />
                              <div className="min-w-0">
                                <p className="text-[13.5px] text-ink truncate">
                                  <HighlightMatch
                                    text={c.title}
                                    query={trimmed}
                                  />
                                </p>
                                {metaParts.length > 0 && (
                                  <p className="text-[11.5px] text-muted truncate">
                                    {metaParts.join(" · ")}
                                  </p>
                                )}
                              </div>
                            </div>
                            {c.dueDate && (
                              <span className="font-mono text-[11px] text-muted shrink-0 inline-flex items-center gap-1">
                                <Clock size={11} />
                                {new Intl.DateTimeFormat("en-GB", {
                                  day: "numeric",
                                  month: "short",
                                }).format(new Date(c.dueDate))}
                              </span>
                            )}
                          </button>
                        );
                      }

                      if (item.kind === "person") {
                        const m = item.data;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.run}
                            className={`w-full px-3 py-2 rounded-ctl text-left flex items-center justify-between gap-3 cursor-pointer ${
                              isActive ? "bg-acc-soft" : "hover:bg-col"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-full bg-col text-ink text-[11px] font-semibold flex items-center justify-center shrink-0">
                                {(m.name?.[0] || "?").toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13.5px] text-ink truncate">
                                  <HighlightMatch
                                    text={m.name}
                                    query={trimmed.replace(/^@/, "")}
                                  />
                                </p>
                                <p className="text-[11.5px] text-muted truncate">
                                  {activeBoardId
                                    ? `Filter board by ${m.name}`
                                    : m.email}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-muted capitalize shrink-0">
                              {m.role}
                            </span>
                          </button>
                        );
                      }

                      if (item.kind === "recent") {
                        const r = item.data;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.run}
                            className={`w-full px-3 py-2 rounded-ctl text-left flex items-center justify-between gap-3 cursor-pointer ${
                              isActive ? "bg-acc-soft" : "hover:bg-col"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FolderKanban
                                size={15}
                                className={
                                  isActive ? "text-acc shrink-0" : "text-muted shrink-0"
                                }
                              />
                              <div className="min-w-0">
                                <p className="text-[13.5px] text-ink truncate">
                                  {r.title}
                                </p>
                                {r.subtitle && (
                                  <p className="text-[11.5px] text-muted truncate">
                                    {r.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      }

                      const ActionIcon = item.data.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={item.run}
                          className={`w-full px-3 py-2 rounded-ctl text-left flex items-center justify-between gap-3 cursor-pointer ${
                            isActive ? "bg-acc-soft" : "hover:bg-col"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ActionIcon
                              size={15}
                              className={
                                isActive ? "text-acc shrink-0" : "text-muted shrink-0"
                              }
                            />
                            <span className="text-[13.5px] text-ink truncate">
                              {item.data.label}
                            </span>
                          </div>
                          {item.data.shortcut && (
                            <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded-chip bg-col border border-line text-muted">
                              {item.data.shortcut}
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-line bg-rail/40 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono px-1 rounded bg-card border border-line">
                ↑↓
              </kbd>{" "}
              move
            </span>
            <span>
              <kbd className="font-mono px-1 rounded bg-card border border-line">
                Enter
              </kbd>{" "}
              open
            </span>
            <span>
              <kbd className="font-mono px-1 rounded bg-card border border-line">
                Tab
              </kbd>{" "}
              scope
            </span>
            <span>
              <kbd className="font-mono px-1 rounded bg-card border border-line">
                ?
              </kbd>{" "}
              shortcuts
            </span>
          </div>
          <span className="font-mono text-[11px]">
            {activeBoardId ? "Searching this board" : "Searching workspace"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CommandPalette({
  open,
  initialQuery = "",
  workspace,
  members,
  boards,
  onOpenNewBoard,
  onClose,
}) {
  if (!open) return null;

  return (
    <CommandPaletteInner
      key={initialQuery}
      initialQuery={initialQuery}
      workspace={workspace}
      members={members}
      boards={boards}
      onOpenNewBoard={onOpenNewBoard}
      onClose={onClose}
    />
  );
}
