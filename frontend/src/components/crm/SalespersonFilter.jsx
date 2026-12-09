import { getSalespeople } from "../../lib/salespeople";

export function SalespersonFilter({ users, value, onChange }) {
  const salespeople = getSalespeople(users);
  if (salespeople.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Filter by salesperson"
      className="flex min-w-0 items-center gap-2 overflow-x-auto py-1"
    >
      <button
        type="button"
        aria-pressed={!value}
        onClick={() => onChange("")}
        className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
          !value
            ? "border-primary bg-primary text-primary-foreground shadow-sm"
            : "border-border bg-card text-foreground hover:bg-muted"
        }`}
      >
        All salespeople
      </button>
      {salespeople.map((person) => {
        const selected = String(person.id) === value;
        return (
          <button
            key={person.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(String(person.id))}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              selected
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            {person.name}
          </button>
        );
      })}
    </div>
  );
}
