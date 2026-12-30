import { useState } from "react";
import { createAdmin, listAdmins } from "../api.js";
import { formatDate } from "../format.js";
import { btnPrimary, card, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import { ErrorBox, Field, PageHeader, SuccessBox, Table } from "../components/Common.jsx";

const EMPTY = { name: "", email: "", password: "", confirm: "" };

// Lists the admin accounts (name, email, created date) and creates new ones. The backend has no
// endpoint that edits or deletes them.
export default function Users() {
  const admins = useApi(listAdmins, "users");
  const [values, setValues] = useState(EMPTY);
  const [created, setCreated] = useState("");
  const save = useAction();

  const change = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setCreated("");
    if (values.password !== values.confirm) return save.setError("The passwords don't match.");
    try {
      await save.run(() => createAdmin({ name: values.name.trim(), email: values.email.trim(), password: values.password }));
    } catch {
      return;
    }
    setCreated(`Admin account created for ${values.email.trim()}. They can sign in now.`);
    setValues(EMPTY);
    admins.reload();
  };

  return (
    <section>
      <PageHeader title="Admin Users" description="Accounts that can sign in to this admin panel." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[18rem_1fr]">
        <div className={`${card} self-start p-6`}>
          <p className="text-sm font-medium text-muted">Admin accounts</p>
          <p className="mt-2 text-4xl font-bold text-navy">{admins.data ? admins.data.length.toLocaleString() : "–"}</p>
          <p className="mt-4 text-sm text-muted">
            Every account has full access. Forgotten passwords can be reset from the sign-in page.
          </p>
        </div>

        <form onSubmit={onSubmit} className={`${card} flex flex-col gap-4 p-6`}>
          <h2 className="text-lg font-bold text-navy">Add an admin</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="u-name">
              <input id="u-name" className={input} required maxLength={100} value={values.name} onChange={change("name")} />
            </Field>
            <Field label="Email" htmlFor="u-email">
              <input id="u-email" type="email" autoComplete="off" className={input} required maxLength={254} value={values.email} onChange={change("email")} />
            </Field>
            <Field label="Password" htmlFor="u-password" hint="8 to 72 characters.">
              <input id="u-password" type="password" autoComplete="new-password" className={input} required minLength={8} maxLength={72} value={values.password} onChange={change("password")} />
            </Field>
            <Field label="Confirm password" htmlFor="u-confirm">
              <input id="u-confirm" type="password" autoComplete="new-password" className={input} required minLength={8} maxLength={72} value={values.confirm} onChange={change("confirm")} />
            </Field>
          </div>
          <ErrorBox>{save.error}</ErrorBox>
          <SuccessBox>{created}</SuccessBox>
          <div>
            <button type="submit" className={btnPrimary} disabled={save.busy}>
              {save.busy ? "Creating…" : "Create admin"}
            </button>
          </div>
        </form>
      </div>

      <h2 className="mt-8 mb-4 text-lg font-bold text-navy">All admins</h2>
      <ErrorBox className="mb-5">{admins.error}</ErrorBox>
      <Table
        head={["Name", "Email", "Created"]}
        dim={admins.loading && !!admins.data}
        empty={admins.data ? (admins.data.length ? null : "No admin accounts yet.") : admins.loading ? "Loading…" : null}
      >
        {admins.data?.map((u) => (
          <tr key={u._id} className="transition-colors hover:bg-sky-tint/70">
            <td className="px-5 py-4 font-semibold text-navy">
              {u.name}
              {u.isYou && <span className="ml-2 rounded-full bg-sky-soft px-2 py-0.5 text-xs font-semibold text-brand">You</span>}
            </td>
            <td className="px-5 py-4 text-sm text-navy/80">{u.email}</td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
