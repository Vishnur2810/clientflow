export const formFieldBase = [
  "w-full bg-card",
  "border border-border rounded-[var(--radius-md)]",
  "px-3.5 py-2.5 text-sm text-foreground",
  "placeholder:text-muted-foreground",
  "transition-[box-shadow,border-color,background] duration-fast ease-out",
  "hover:border-tint-3",
  "focus-visible:outline-none focus-visible:border-[color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");
