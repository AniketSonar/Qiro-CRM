import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Plus, Target, Trash2 } from "lucide-react";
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
import { crud, useLookups, useStaffRequests, useUsers } from "../lib/crm-store";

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
        <Field label="Email" required={mode !== "edit"} className="sm:col-span-2">
          <Input
            type="email"
            name="email"
            defaultValue={raw.email ?? ""}
            required={mode !== "edit"}
          />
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

function StaffApprovalModal({ request, onClose, onApproved }) {
  const submit = async (fd) => {
    const body = formValues(fd);
    await crud.users.approveStaffRequest(request.id, body);
    onApproved(request.full_name);
  };

  return (
    <FormModal
      key={request?.id ?? "staff-approval"}
      open={Boolean(request)}
      title={`Approve ${request?.full_name ?? "staff request"}`}
      description="Set the username and password. The new salesperson account will be activated after approval."
      submitLabel="Approve and activate"
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
        <p><span className="font-semibold">Phone:</span> {request?.phone}</p>
        <p className="mt-1"><span className="font-semibold">Role:</span> Sales Person</p>
      </div>
      <Field label="Username" required hint="3–32 letters, numbers, dots, underscores or hyphens.">
        <Input
          name="username"
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9._-]{3,32}"
          autoComplete="username"
          autoFocus
        />
      </Field>
      <Field label="Password" required hint="Use at least 8 characters. The password is securely hashed before it is stored.">
        <Input
          type="password"
          name="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
        />
      </Field>
    </FormModal>
  );
}

export default function Users() {
  const { data: users, loading } = useUsers();
  const { data: staffRequests, loading: requestsLoading } = useStaffRequests();
  const { roles } = useLookups();
  const [form, setForm] = useState(null);
  const [approvalRequest, setApprovalRequest] = useState(null);
  const [remove, setRemove] = useState(null);
  const [removeCustomerAccounts, setRemoveCustomerAccounts] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("staff");
  const allowedRoles = roles.filter((role) => ["ADMIN", "SALES_PERSON"].includes(String(role.name).toUpperCase()));
  const customerUsers = users.filter((u) => String(u.raw?.role ?? "").toUpperCase() === "CUSTOMER");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.username, u.email, u.phone, u.role].join(" ").toLowerCase().includes(q)
    );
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
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Staff management sections">
        {[
          ["staff", "Staff accounts"],
          ["requests", `Pending requests${staffRequests.length ? ` (${staffRequests.length})` : ""}`]
        ].map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeTab === tab
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "requests" ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Applicant</Th>
              <Th>Phone</Th>
              <Th>Role</Th>
              <Th>Requested</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {staffRequests.length === 0 ? (
              <EmptyRow colSpan={5} message={requestsLoading ? "Loading requests…" : "No pending staff requests"} />
            ) : (
              staffRequests.map((request) => (
                <tr key={request.id} className="transition-colors hover:bg-muted/50">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar initials={initialsOf(request.full_name)} />
                      <span className="font-semibold">{request.full_name}</span>
                    </div>
                  </Td>
                  <Td className="text-muted-foreground">{request.phone}</Td>
                  <Td><Chip tone="info">Sales Person</Chip></Td>
                  <Td className="text-sm text-muted-foreground">
                    {new Date(request.created_at).toLocaleDateString("en-IN")}
                  </Td>
                  <Td className="text-right">
                    <button
                      type="button"
                      onClick={() => setApprovalRequest(request)}
                      className="brand-surface inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold text-primary-foreground"
                    >
                      <CheckCircle2 className="size-4" /> Approve
                    </button>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableShell>
      ) : (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Search teammates…" className="max-w-sm" />
          <TableShell>
            <thead>
              <tr>
                <Th>Teammate</Th>
                <Th>Login</Th>
                <Th>Phone</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Last active</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={7} message={loading ? "Loading users…" : "No teammates found"} />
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
                      <Td className="text-muted-foreground">{u.username || u.email || "—"}</Td>
                      <Td className="text-muted-foreground">{u.phone || "—"}</Td>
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
        </>
      )}

      <UserForm
        key={`${form?.mode ?? "closed"}-${form?.user?.id ?? "new"}`}
        open={Boolean(form)}
        mode={form?.mode}
        user={form?.user}
        roles={allowedRoles}
        onClose={() => setForm(null)}
      />
      <StaffApprovalModal
        request={approvalRequest}
        onClose={() => setApprovalRequest(null)}
        onApproved={(name) => {
          setNotice(`${name} approved and activated as a salesperson.`);
          setApprovalRequest(null);
        }}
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
