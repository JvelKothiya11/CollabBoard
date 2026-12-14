import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";

export function QuickAddCard({ isOpen, onOpen, onClose, onCreate, isPending }) {
  const [title, setTitle] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  async function handleSubmit(e) {
    e?.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || isPending) return;
    await onCreate(trimmed);
    setTitle("");
    inputRef.current?.focus();
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="w-full h-[32px] px-2 rounded-ctl flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink hover:bg-card/60 cursor-pointer"
      >
        <Plus size={15} />
        Add a card
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <textarea
        ref={inputRef}
        rows={2}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
          } else if (e.key === "Escape") {
            setTitle("");
            onClose();
          }
        }}
        placeholder="Card title"
        className="w-full rounded-card border border-acc bg-card p-2.5 text-[13.5px] text-ink placeholder:text-muted/60 resize-none focus:outline-none"
      />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending || !title.trim()}
          className="h-[30px] px-3 rounded-ctl bg-acc text-acc-on text-[12.5px] font-medium disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Adding" : "Add card"}
        </button>
        <button
          type="button"
          onClick={() => {
            setTitle("");
            onClose();
          }}
          className="h-[30px] px-2.5 rounded-ctl text-[12.5px] text-muted hover:text-ink cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}