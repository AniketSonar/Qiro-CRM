import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Target, Trash2 } from "lucide-react";
import { AppShell, GhostButton, TableShell, Td, Th } from "../components/crm/AppShell";
import { Avatar, Chip, initialsOf, statusTone } from "../components/crm/ui-bits";
import {
  ConfirmModal,
  EmptyRow,
  Field,
  FormModal,
  Input,
  RowMenu,
  SearchField,
  Select,
  formValues
} from "../components/crm/form";
import { crud, useLookups, useUsers } from "../lib/crm-store";

function UserForm({ open, mode, user, roles, onClose }) {
  const raw = user?.raw ?? {};
  const [selectedRole, setSelectedRole] = useState(String(raw.role ?? roles[0]?.name ?? "SALES_PERSON").toUpperCase());
  const submit = async (fd) => {
    const body = formValues(fd);
    if (mode === "edit") {
      const { role, ...rest } = body;
      await crud.users.update(user.id, rest);
      if (role && role !== String(raw.role).toUpperCase()) await crud.users.setRole(user.id, role);
    } else {
      await crud.users.create(body);
    }
  };

  return (
    <FormModal
      key={`${mode}-${user?.id ?? "new"}-${open}`}
      open={open}
      title={mode === "edit" ? "Edit staff" : "Add staff"}
      description="Roles are enforced server side on every request."
      submitLabel={mode === "edit" ? "Save changes" : "Add staff"}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required className="sm:col-span-2">
          <Input name="name" defaultValue={raw.name ?? ""} required autoFocus />
        </Field>
        <Field label="Email" required className="sm:col-span-2">
          <Input type="email" name="email" defaultValue={raw.email ?? ""} required />
        </Field>
        {mode === "edit" ? null : (
          <Field label="Temporary password" required className="sm:col-span-2">
            <Input type="password" name="password" required minLength={6} />
          </Field>
        )}
        <Field label="Role" required>
          <Select
            name="role"
            value={selectedRole}
            onChange={(event) => setSelectedRole(event.target.value)}
          >
            {roles.map((role) => (
              <option key={role.id} value={role.name}>
                {role.name.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        </Field>
        {mode !== "edit" && selectedRole === "SALES_PERSON" && (
          <Field label="Monthly target (₹)" hint="Optional. You can also set this later from Target.">
            <Input type="number" name="target_amount" min="0" step="1000" placeholder="e.g. 500000" />
          </Field>
        )}
        <Field label="Phone">
          <Input name="phone" defaultValue={raw.phone ?? ""} />
        </Field>
      </div>
    </FormModal>
  );
}

export default function Users() {
  const { data: users, loading } = useUsers();
  const { roles } = useLookups();
  const [form, setForm] = useState(null);
  const [remove, setRemove] = useState(null);
  const [removeCustomerAccounts, setRemoveCustomerAccounts] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const allowedRoles = roles.filter((role) => ["ADMIN", "SALES_PERSON"].includes(String(role.name).toUpperCase()));
  const customerUsers = users.filter((u) => String(u.raw?.role ?? "").toUpperCase() === "CUSTOMER");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => [u.name, u.email, u.role].join(" ").toLowerCase().includes(q));
  }, [users, query]);

  return (
    <AppShell
      title="Staff Management"
      subtitle={`${users.length} accounts · role-based access enforced server side`}
      actions={
        <>
          <GhostButton onClick={() => setQuery("")}>Clear search</GhostButton>
          <Link
            to="/target"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <Target className="size-4" /> Manage targets
          </Link>
          {customerUsers.length > 0 && (
            <button
              type="button"
              onClick={() => setRemoveCustomerAccounts(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="size-4" /> Delete customer accounts ({customerUsers.length})
            </button>
          )}
          <button
            onClick={() => setForm({ mode: "create" })}
            className="brand-surface inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-4" /> Add Staff
          </button>
        </>
      }
    >
      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm font-semibold text-emerald-600">{notice}</p>}
      <SearchField value={query} onChange={setQuery} placeholder="Search teammates…" className="max-w-sm" />

      <TableShell>
        <thead>
          <tr>
            <Th>Teammate</Th>
            <Th>Email</Th>
            <Th>Role</Th>
            <Th>Status</Th>
            <Th>Last active</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow colSpan={6} message={loading ? "Loading users…" : "No teammates found"} />
          ) : (
            rows.map((u) => {
              const active = String(u.raw?.status ?? "ACTIVE").toUpperCase() === "ACTIVE";
              const isCustomerAccount = String(u.raw?.role ?? "").toUpperCase() === "CUSTOMER";
              return (
                <tr key={u.id} className="transition-colors hover:bg-muted/50">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar initials={initialsOf(u.name)} />
                      <span className="font-semibold">{u.name}</span>
                    </div>
                  </Td>
                  <Td className="text-muted-foreground">{u.email}</Td>
                  <Td>
                    {String(u.raw?.role ?? "").toUpperCase() === "CUSTOMER" ? (
                      <Chip tone="warning">Customer login</Chip>
                    ) : (
                      <Select
                        className="h-8 w-[150px] text-xs font-semibold"
                        value={String(u.raw?.role ?? "").toUpperCase()}
                        onChange={(e) => crud.users.setRole(u.id, e.target.value)}
                      >
                        {allowedRoles.map((role) => (
                          <option key={role.id} value={role.name}>
                            {role.name.replace(/_/g, " ")}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Td>
                  <Td>
                    <Chip tone={statusTone(u.status)} dot>
                      {u.status}
                    </Chip>
                  </Td>
                  <Td className="text-sm text-muted-foreground">{u.lastSeen}</Td>
                  <Td className="text-right">
                    <RowMenu
                      items={[
                        ...(!isCustomerAccount ? [
                          { label: "Edit staff", onSelect: () => setForm({ mode: "edit", user: u }) },
                          {
                            label: active ? "Deactivate" : "Activate",
                            onSelect: () => crud.users.setStatus(u.id, active ? "INACTIVE" : "ACTIVE")
                          }
                        ] : []),
                        { label: "Delete user", danger: true, onSelect: () => setRemove(u) }
                      ]}
                    />
                  </Td>
                </tr>
              );
            })
          )}
        </tbody>
      </TableShell>

      <UserForm
        key={`${form?.mode ?? "closed"}-${form?.user?.id ?? "new"}`}
        open={Boolean(form)}
        mode={form?.mode}
        user={form?.user}
        roles={allowedRoles}
        onClose={() => setForm(null)}
      />
      <ConfirmModal
        open={removeCustomerAccounts}
        title="Delete customer login accounts"
        message={`Permanently delete ${customerUsers.length} CUSTOMER login account${customerUsers.length === 1 ? "" : "s"}? CRM customer records will be kept. Accounts with linked records may block deletion.`}
        confirmLabel="Delete accounts"
        onClose={() => setRemoveCustomerAccounts(false)}
        onConfirm={async () => {
          const result = await crud.users.removeCustomerAccounts();
          const count = result?.data?.deletedCount ?? 0;
          setNotice(`${count} customer login account${count === 1 ? "" : "s"} deleted.`);
        }}
      />
      <ConfirmModal
        open={Boolean(remove)}
        title="Delete user"
        message={remove ? `${remove.name} will lose access immediately.` : ""}
        onClose={() => setRemove(null)}
        onConfirm={() => crud.users.remove(remove.id)}
      />
    </AppShell>
  );
}
