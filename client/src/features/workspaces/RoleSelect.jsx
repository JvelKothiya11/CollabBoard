import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

const ROLE_OPTIONS = [
  {
    id: "owner",
    label: "Owner",
    description: "Everything, including deleting boards and changing roles",
    disabled: true,
  },
  {
    id: "editor",
    label: "Editor",
    description: "Create, edit, move, and comment on cards",
    disabled: false,
  },
  {
    id: "viewer",
    label: "Viewer",
    description: "Read only. Cannot drag, edit, or comment",
    disabled: false,
  },
];

function formatRole(role) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function RoleSelect({ value, canEdit, disabled, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (value === "owner") {
    return (
      <span className="inline-flex items-center h-[26px] px-3 rounded-full bg-acc-soft border border-acc/40 text-acc text-[12.5px] font-medium">
        Owner
      </span>
    );
  }

  if (!canEdit) {
    return (
      <span className="inline-flex items-center h-[26px] px-2.5 rounded-ctl border border-line bg-col text-[12.5px] text-ink">
        {formatRole(value)}
      </span>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 h-[28px] px-2.5 rounded-ctl border border-line bg-card text-[12.5px] font-medium text-ink hover:bg-col disabled:opacity-50 cursor-pointer"
      >
        {formatRole(value)}
        <ChevronDown size={13} className="text-muted" />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-[280px] z-40 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-0.5">
          {ROLE_OPTIONS.map((opt) => {
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={opt.disabled}
                onClick={() => {
                  setOpen(false);
                  if (opt.id !== value) onChange(opt.id);
                }}
                className={`w-full px-2.5 py-2 rounded-ctl text-left flex items-start justify-between gap-2 ${
                  opt.disabled
                    ? "opacity-50 cursor-not-allowed"
                    : active
                      ? "bg-acc-soft text-ink cursor-pointer"
                      : "hover:bg-col text-ink cursor-pointer"
                }`}
              >
                <div>
                  <p className="text-[13px] font-semibold leading-tight">
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-muted leading-snug">
                    {opt.description}
                  </p>
                </div>
                {active && <Check size={14} className="text-acc shrink-0 mt-0.5" />}
              </button>
            );
          })}
          <p className="px-2.5 pt-1.5 pb-1 border-t border-line text-[11.5px] text-muted">
            Only owners can change roles.
          </p>
        </div>
      )}
    </div>
  );
}