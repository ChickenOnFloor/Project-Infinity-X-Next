"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Boxes,
  Check,
  CircleAlert,
  KeyRound,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const PLANS = [
  { id: "month", name: "Month", duration: "30 days" },
  { id: "three-month", name: "3 Months", duration: "90 days" },
  { id: "lifetime", name: "Lifetime", duration: "No expiry" },
];

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export default function AdminPage() {
  const [authState, setAuthState] = useState("loading");
  const [authConfigured, setAuthConfigured] = useState(true);
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginView, setLoginView] = useState("login");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [stock, setStock] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [plan, setPlan] = useState("month");
  const [keysText, setKeysText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState(null);

  async function loadStock({ quiet = false } = {}) {
    if (!quiet) setRefreshing(true);
    setLoadError("");
    try {
      const response = await fetch("/api/admin/stock", { cache: "no-store" });
      const data = await parseResponse(response);
      setStock(data);
      setAuthState("dashboard");
    } catch (error) {
      if (error.message.toLowerCase().includes("sign in")) {
        setAuthState("login");
        setStock(null);
      } else {
        setLoadError(error.message);
      }
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/login", { cache: "no-store" })
      .then(parseResponse)
      .then((data) => {
        if (!active) return;
        setAuthConfigured(data.configured);
        if (!data.configured) setAuthState("login");
        else if (data.authenticated) loadStock({ quiet: true });
        else setAuthState("login");
      })
      .catch(() => {
        if (active) {
          setAuthConfigured(false);
          setAuthState("login");
        }
      });
    return () => { active = false; };
  }, []);

  const totals = useMemo(() => PLANS.reduce((result, item) => {
    result.unused += stock?.[item.id]?.unused || 0;
    result.used += stock?.[item.id]?.used || 0;
    return result;
  }, { unused: 0, used: 0 }), [stock]);

  async function handleLogin(event) {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      await parseResponse(await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      }));
      setCredentials((current) => ({ ...current, password: "" }));
      await loadStock({ quiet: true });
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    setRecoveryBusy(true);
    setRecoveryError("");
    setRecoveryMessage("");
    try {
      const result = await parseResponse(await fetch("/api/admin/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: recoveryEmail }),
      }));
      setRecoveryMessage(result.message);
    } catch (error) {
      setRecoveryError(error.message);
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/login", { method: "DELETE" }).catch(() => {});
    setStock(null);
    setAuthState("login");
    setLoginError("");
  }

  async function handleImport(event) {
    event.preventDefault();
    const keys = keysText.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (!keys.length) {
      setImportMessage({ type: "error", text: "Paste at least one key to import." });
      return;
    }

    setImporting(true);
    setImportMessage(null);
    try {
      const result = await parseResponse(await fetch("/api/admin/keys/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, keys }),
      }));
      setImportMessage({
        type: "success",
        text: `${result.inserted} added · ${result.skipped} duplicate${result.skipped === 1 ? "" : "s"} skipped`,
      });
      setKeysText("");
      await loadStock({ quiet: true });
    } catch (error) {
      if (error.message.toLowerCase().includes("sign in")) setAuthState("login");
      setImportMessage({ type: "error", text: error.message });
    } finally {
      setImporting(false);
    }
  }

  if (authState === "loading") {
    return <main className="admin-auth-screen"><div className="admin-loading-mark"><span>IX</span><i /></div></main>;
  }

  if (authState === "login") {
    return (
      <main className="admin-auth-screen">
        <div className="admin-auth-noise" aria-hidden="true" />
        <section className="admin-login-card" aria-labelledby="admin-login-title">
          <a className="admin-login-brand" href="/" aria-label="Project Infinity X home">
            <span className="admin-brand-symbol">IX</span>
            <span>PROJECT INFINITY <b>X</b></span>
          </a>
          <div className="admin-login-lock">{loginView === "login" ? <LockKeyhole size={19} strokeWidth={1.8} /> : <KeyRound size={19} strokeWidth={1.8} />}</div>
          <p className="admin-overline">PRIVATE CONSOLE <span> / 01</span></p>
          <h1 id="admin-login-title">{loginView === "login" ? "Welcome back." : "Reset password."}</h1>
          <p className="admin-login-description">{loginView === "login" ? "Sign in to manage your key inventory." : "We’ll email a one-time reset link to your recovery address."}</p>
          {!authConfigured ? (
            <div className="admin-login-config" role="alert">
              <CircleAlert size={17} />
              <span>Admin login needs <code>ADMIN_USERNAME</code>, <code>ADMIN_PASSWORD</code>, and <code>ADMIN_SESSION_SECRET</code> in your server environment.</span>
            </div>
          ) : loginView === "forgot" ? (
            <form className="admin-login-form" onSubmit={handleForgotPassword}>
              <label htmlFor="admin-recovery-email">Recovery email</label>
              <input autoComplete="email" id="admin-recovery-email" name="email" type="email" value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} placeholder="Your configured recovery email" maxLength={320} required />
              {recoveryError && <p className="admin-login-error" role="alert"><CircleAlert size={15} />{recoveryError}</p>}
              {recoveryMessage && <p className="admin-recovery-success" role="status"><ShieldCheck size={16} />{recoveryMessage}</p>}
              <button className="admin-login-submit" type="submit" disabled={recoveryBusy}>
                <span>{recoveryBusy ? "Sending…" : "Send reset link"}</span><ArrowRight size={17} />
              </button>
              <button className="admin-back-to-login" type="button" onClick={() => { setLoginView("login"); setRecoveryError(""); setRecoveryMessage(""); }}>Back to sign in</button>
            </form>
          ) : (
            <form className="admin-login-form" onSubmit={handleLogin}>
              <label htmlFor="admin-username">Username or recovery email</label>
              <input
                autoComplete="username"
                id="admin-username"
                name="username"
                value={credentials.username}
                onChange={(event) => setCredentials({ ...credentials, username: event.target.value })}
                placeholder="Username or recovery email"
                required
              />
              <div className="admin-password-label"><label htmlFor="admin-password">Password</label><span>SESSION · 8 HOURS</span></div>
              <div className="admin-password-input">
                <input
                  autoComplete="current-password"
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={credentials.password}
                  onChange={(event) => setCredentials({ ...credentials, password: event.target.value })}
                  placeholder="Enter your password"
                  required
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "HIDE" : "SHOW"}</button>
              </div>
              {loginError && <p className="admin-login-error" role="alert"><CircleAlert size={15} />{loginError}</p>}
              <button className="admin-login-submit" type="submit" disabled={loggingIn}>
                <span>{loggingIn ? "Signing in…" : "Sign in"}</span><ArrowRight size={17} />
              </button>
              <button className="admin-forgot-link" type="button" onClick={() => { setLoginView("forgot"); setLoginError(""); }}>Forgot password?</button>
            </form>
          )}
          <div className="admin-login-foot"><ShieldCheck size={15} /><span>Encrypted session · Your credentials stay on the server</span></div>
        </section>
        <div className="admin-auth-coordinates">INFINITY X <span>•</span> CONTROL ROOM</div>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-sidebar-brand" href="/">
          <span className="admin-brand-symbol">IX</span>
          <span><strong>INFINITY X</strong><small>ADMIN CONSOLE</small></span>
        </a>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          <a className="admin-nav-link active" href="#overview"><Activity size={17} /><span>Overview</span><i /></a>
          <a className="admin-nav-link" href="#inventory"><Boxes size={17} /><span>Key inventory</span></a>
          <a className="admin-nav-link" href="#import-keys"><ArrowDownToLine size={17} /><span>Import keys</span></a>
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-secure-status"><span className="admin-secure-dot" /><span>SECURE SESSION</span></div>
          <button type="button" className="admin-logout" onClick={handleLogout}><LogOut size={16} /><span>Sign out</span></button>
          <div className="admin-sidebar-version">PROJECT INFINITY X <span>·</span> 01</div>
        </div>
      </aside>

      <main className="admin-main" id="overview">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Workspace</span><b>/</b><strong>Overview</strong></div>
          <div className="admin-topbar-actions"><span className="admin-topbar-live"><i /> All systems operational</span><button type="button" className="admin-icon-button" onClick={() => loadStock()} disabled={refreshing} aria-label="Refresh inventory"><RefreshCw size={16} className={refreshing ? "spinning" : ""} /></button></div>
        </header>

        <div className="admin-content">
          <section className="admin-page-heading">
            <div><p className="admin-overline">CONTROL ROOM <span> / OVERVIEW</span></p><h1>Good to see you.</h1><p>Here’s the current state of your key inventory.</p></div>
            <div className="admin-heading-mark"><span>IX</span><small>OPERATIONS<br />DASHBOARD</small></div>
          </section>

          <section className="admin-metric-grid" aria-label="Inventory summary">
            <article className="admin-metric-card admin-metric-total"><div className="admin-metric-top"><span>TOTAL STORED KEYS</span><Boxes size={17} /></div><div className="admin-metric-value">{stock ? totals.unused + totals.used : "—"}</div><div className="admin-metric-caption">Across all three plans</div><div className="admin-metric-accent" /></article>
            <article className="admin-metric-card"><div className="admin-metric-top"><span>UNUSED INVENTORY</span><KeyRound size={17} /></div><div className="admin-metric-value">{stock ? totals.unused : "—"}</div><div className="admin-metric-caption">Legacy keys ready to assign</div></article>
            <article className="admin-metric-card"><div className="admin-metric-top"><span>REDEEMED KEYS</span><Check size={17} /></div><div className="admin-metric-value">{stock ? totals.used : "—"}</div><div className="admin-metric-caption">Previously assigned keys</div></article>
          </section>

          <section className="admin-inventory-section" id="inventory">
            <div className="admin-section-heading"><div><p className="admin-overline">01 <span> / PLAN BREAKDOWN</span></p><h2>Key inventory</h2></div><button type="button" className="admin-refresh-button" onClick={() => loadStock()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? "spinning" : ""} />Refresh</button></div>
            <div className="admin-inventory-table">
              <div className="admin-inventory-head"><span>PLAN</span><span>AVAILABLE</span><span>REDEEMED</span><span>STATUS</span></div>
              {PLANS.map((item, index) => {
                const counts = stock?.[item.id] || { unused: 0, used: 0 };
                const low = counts.unused <= 5;
                return <div className="admin-inventory-row" key={item.id} style={{ "--row-index": index }}>
                  <div className="admin-plan-cell"><span className="admin-plan-icon"><KeyRound size={16} /></span><span><strong>{item.name}</strong><small>{item.duration}</small></span></div>
                  <strong className="admin-count">{stock ? counts.unused : "—"}</strong>
                  <span className="admin-count-muted">{stock ? counts.used : "—"}</span>
                  <span className={`admin-inventory-status ${low ? "needs-attention" : "ready"}`}><i />{!stock ? "Loading" : low ? "Low stock" : "Available"}</span>
                </div>;
              })}
            </div>
            <div className="admin-inventory-note"><span className="admin-note-mark">i</span><p>These counts are imported MongoDB inventory. New checkout purchases are issued directly by FlowAuth and are not included here.</p></div>
            {loadError && <div className="admin-inline-error" role="alert"><CircleAlert size={16} />{loadError}<button type="button" onClick={() => loadStock()}>Retry</button></div>}
          </section>

          <section className="admin-import-section" id="import-keys">
            <div className="admin-import-copy"><p className="admin-overline">02 <span> / MANUAL ACTION</span></p><h2>Import legacy keys</h2><p>Store existing FlowAuth keys in the legacy inventory database. New purchases bypass this inventory and generate keys through the checkout flow.</p><div className="admin-import-caution"><CircleAlert size={16} /><span>Imported keys do not change automatic checkout delivery.</span></div></div>
            <form className="admin-import-form" onSubmit={handleImport}>
              <label htmlFor="admin-plan">Assign to plan</label>
              <select id="admin-plan" value={plan} onChange={(event) => setPlan(event.target.value)}>
                {PLANS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.duration}</option>)}
              </select>
              <label htmlFor="admin-key-list">Keys <span>ONE PER LINE</span></label>
              <textarea id="admin-key-list" value={keysText} onChange={(event) => setKeysText(event.target.value)} placeholder={"Paste keys here\nOne key per line"} rows={5} />
              <div className="admin-import-footer"><span>{keysText.split(/\r?\n/).filter((line) => line.trim()).length} keys entered</span><button type="submit" className="admin-import-submit" disabled={importing}><span>{importing ? "Importing…" : "Import keys"}</span><ArrowRight size={16} /></button></div>
              {importMessage && <div className={`admin-import-message ${importMessage.type}`} role="status">{importMessage.type === "success" ? <Check size={15} /> : <CircleAlert size={15} />}{importMessage.text}</div>}
            </form>
          </section>

          <footer className="admin-footer"><span>PROJECT INFINITY X</span><span>ADMIN CONSOLE <i>·</i> PRIVATE</span></footer>
        </div>
      </main>
    </div>
  );
}
