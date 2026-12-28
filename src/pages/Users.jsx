import { useState } from "react";
import { createAdmin, getDashboard } from "../api.js";
import { btnPrimary, card, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import { ErrorBox, Field, PageHeader, SuccessBox } from "../components/Common.jsx";

const EMPTY = { name: "", email: "", password: "", confirm: "" };

// The backend can create admin accounts and count them; it has no endpoint that lists,
// edits or deletes them.
export default function Users() {
  const stats = useApi(getDashboard, "users");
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
    stats.reload();
  };

  return (
    <section>
      <PageHeader title="Admin Users" description="Accounts that can sign in to this admin panel." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[18rem_1fr]">
        <div className={`${card} self-start p-6`}>
          <p className="text-sm font-medium text-muted">Admin accounts</p>
          <p className="mt-2 text-4xl font-bold text-navy">{stats.data ? (stats.data.usersCount ?? 0).toLocaleString() : "–"}</p>
          <ErrorBox className="mt-4">{stats.error}</ErrorBox>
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
    </section>
  );
}
