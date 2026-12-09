const normalize = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export const getFilterableSalespeople = (users) =>
  users.filter((user) => {
    const role = String(user.role ?? user.raw?.role ?? "").toUpperCase().replace(/\s+/g, "_");
    const identity = normalize(`${user.name ?? user.raw?.name} ${user.email ?? user.raw?.email}`);
    return role === "SALES_PERSON" && (identity.includes("parth") || identity.includes("aniketsonar"));
  });

export const filterBySalesperson = (rows, salesperson) => {
  if (!salesperson) return rows;
  return rows.filter((row) => {
    const raw = row.raw ?? {};
    const assignedTo = raw.assigned_to ?? raw.assigned_to_id ?? raw.assigned_user_id;
    if (assignedTo !== undefined && assignedTo !== null && assignedTo !== "") {
      return String(assignedTo) === String(salesperson.id);
    }
    return normalize(row.owner ?? raw.assigned_user) === normalize(salesperson.name);
  });
};
