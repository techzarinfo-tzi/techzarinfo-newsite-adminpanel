import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { forgotPassword, resetPassword } from "../api.js";
import { btnPrimary, card, input } from "../ui.js";
import { ErrorBox, SuccessBox } from "../components/Common.jsx";

function AuthCard({ title, subtitle, children, onSubmit }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-linear-to-br from-sky-soft via-sky-tint to-sky-mid px-4 py-10">
      <form className={`${card} relative w-full max-w-sm p-8 shadow-xl shadow-navy/10`} onSubmit={onSubmit}>
        <img src="/logo.svg" alt="Techzarinfo" width="206" height="41" className="mx-auto mb-6 h-9 w-auto" />
        <h1 className="text-center text-2xl font-bold text-navy">{title}</h1>
        <p className="mt-1 mb-7 text-center text-sm text-muted">{subtitle}</p>
        {children}
        <Link to="/login" className="mt-5 block text-center text-sm font-semibold text-brand hover:underline">
          ← Back to sign in
        </Link>
      </form>
    </div>
  );
}

// Run a request with busy/error/success state (no session needed on these pages)
function useSubmit() {
  const [state, setState] = useState({ busy: false, error: "", done: "" });
  const submit = async (action) => {
    setState({ busy: true, error: "", done: "" });
    try {
      const res = await action();
      setState({ busy: false, error: "", done: res.message || "Done." });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  };
  return [state, submit];
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, submit] = useSubmit();

  return (
    <AuthCard
      title="Forgot password"
      subtitle="We'll email you a link to set a new password."
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => forgotPassword(email.trim()));
      }}
    >
      <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-navy">
        Email
      </label>
      <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      <ErrorBox className="mt-4">{state.error}</ErrorBox>
      <SuccessBox className="mt-4">{state.done}</SuccessBox>
      <button type="submit" className={`${btnPrimary} mt-6 w-full py-3`} disabled={state.busy}>
        {state.busy ? "Sending…" : "Send reset link"}
      </button>
    </AuthCard>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [state, submit] = useSubmit();

  return (
    <AuthCard
      title="Set a new password"
      subtitle="Choose a password of 8 to 72 characters."
      onSubmit={(e) => {
        e.preventDefault();
        setMismatch(password !== confirm);
        if (password === confirm) submit(() => resetPassword(token, password));
      }}
    >
      {!state.done && (
        <>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-navy">
            New password
          </label>
          <input id="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <label htmlFor="confirm" className="mt-4 mb-1.5 block text-sm font-semibold text-navy">
            Confirm password
          </label>
          <input id="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
        </>
      )}
      <ErrorBox className="mt-4">{mismatch ? "The passwords don't match." : state.error}</ErrorBox>
      <SuccessBox className="mt-4">{state.done}</SuccessBox>
      {!state.done && (
        <button type="submit" className={`${btnPrimary} mt-6 w-full py-3`} disabled={state.busy}>
          {state.busy ? "Saving…" : "Set password"}
        </button>
      )}
    </AuthCard>
  );
}
