import { Select } from "./form";
import { getFilterableSalespeople } from "../../lib/salespeople";

export function SalespersonFilter({ users, value, onChange }) {
  const salespeople = getFilterableSalespeople(users);
  if (salespeople.length === 0) return null;

  return (
    <Select
      aria-label="Filter by salesperson"
      className="w-full sm:w-56"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">All salespeople</option>
      {salespeople.map((person) => (
        <option key={person.id} value={String(person.id)}>
          {person.name}
        </option>
      ))}
    </Select>
  );
}
