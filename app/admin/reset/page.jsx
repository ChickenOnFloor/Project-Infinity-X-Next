"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CircleAlert, KeyRound, ShieldCheck } from "lucide-react";

export default function AdminResetPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const resetToken = fragment.get("token") || query.get("token") || "";
    setToken(resetToken);
    if (resetToken) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Those passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not reset the password.");
      setSuccess(true);
      setPassword("");
      setConfirmation("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-auth-screen">
      <div className="admin-auth-noise" aria-hidden="true" />
      <section className="admin-login-card" aria-labelledby="admin-reset-title">
        <a className="admin-login-brand" href="/" aria-label="Project Infinity X home">
          <span className="admin-brand-symbol">IX</span>
          <span>PROJECT INFINITY <b>X</b></span>
        </a>
        <div className="admin-login-lock"><KeyRound size={19} strokeWidth={1.8} /></div>
        <p className="admin-overline">PRIVATE CONSOLE <span> / 02</span></p>
        <h1 id="admin-reset-title">{success ? "Password updated." : "Choose a new password."}</h1>
        <p className="admin-login-description">{success ? "Your password is changed and other admin sessions have been signed out." : "Use at least 14 characters. This one-time link expires after 30 minutes."}</p>
        {success ? (
          <div className="admin-recovery-success" role="status"><ShieldCheck size={17} /><span>Your admin password is ready. Sign in with the new password.</span><a href="/admin">Go to sign in <ArrowRight size={15} /></a></div>
        ) : !token ? (
          <div className="admin-login-error" role="alert"><CircleAlert size={15} />This reset link is missing or invalid. Request a fresh link from the sign-in page.</div>
        ) : (
          <form className="admin-login-form" onSubmit={submit}>
            <label htmlFor="admin-new-password">New password</label>
            <input autoComplete="new-password" id="admin-new-password" name="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={14} maxLength={128} placeholder="At least 14 characters" required />
            <label className="admin-confirm-label" htmlFor="admin-confirm-password">Confirm new password</label>
            <input autoComplete="new-password" id="admin-confirm-password" name="confirm-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={14} maxLength={128} placeholder="Enter it again" required />
            {error && <p className="admin-login-error" role="alert"><CircleAlert size={15} />{error}</p>}
            <button className="admin-login-submit" type="submit" disabled={busy}><span>{busy ? "Updating…" : "Update password"}</span><ArrowRight size={17} /></button>
          </form>
        )}
        <div className="admin-login-foot"><ShieldCheck size={15} /><span>One-time secure reset · Existing sessions revoked</span></div>
      </section>
      <div className="admin-auth-coordinates">INFINITY X <span>•</span> ACCOUNT RECOVERY</div>
    </main>
  );
}
