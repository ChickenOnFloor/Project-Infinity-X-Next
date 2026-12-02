"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  CircleAlert,
  KeyRound,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";

const PLANS = [
  { id: "month", name: "Month" },
  { id: "three-month", name: "3 Months" },
  { id: "lifetime", name: "Lifetime" },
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
  const [salesData, setSalesData] = useState(null);
  const [searchSales, setSearchSales] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function loadSales({ quiet = false } = {}) {
    if (!quiet) setRefreshing(true);
    setLoadError("");
    try {
      const salesResponse = await fetch("/api/admin/sales", { cache: "no-store" });
      const sales = await parseResponse(salesResponse);
      setSalesData(sales);
      setAuthState("dashboard");
    } catch (error) {
      if (error.message.toLowerCase().includes("sign in")) {
        setAuthState("login");
        setSalesData(null);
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
        else if (data.authenticated) loadSales({ quiet: true });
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

  const visibleSales = useMemo(() => {
    const query = searchSales.trim().toLowerCase();
    if (!query) return salesData?.sales || [];
    return (salesData?.sales || []).filter((sale) =>
      [sale.email, sale.id, sale.plan].some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [salesData, searchSales]);

  function formatRevenue(revenue = []) {
    if (!revenue.length) return "—";
    return revenue.map(({ currency, amount }) => {
      try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
      } catch {
        return `${Number(amount).toFixed(2)} ${currency}`;
      }
    }).join(" · ");
  }

  function handleTabKeyDown(event) {
    const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
    const index = tabs.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" || event.key === "ArrowRight" ? index + 1
      : event.key === "ArrowUp" || event.key === "ArrowLeft" ? index - 1
        : event.key === "Home" ? 0
          : event.key === "End" ? tabs.length - 1
            : index;
    if (next === index || index < 0) return;
    event.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    target.focus();
    target.click();
  }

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
      await loadSales({ quiet: true });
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
    setSalesData(null);
    setAuthState("login");
    setLoginError("");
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
          <p className="admin-login-description">{loginView === "login" ? "Sign in to review sales and purchase delivery." : "We’ll email a one-time reset link to your recovery address."}</p>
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
        <nav className="admin-nav" aria-label="Admin navigation" role="tablist" aria-orientation="vertical" onKeyDown={handleTabKeyDown}>
          <button type="button" role="tab" id="admin-tab-overview" aria-selected={activeTab === "overview"} aria-controls="admin-panel-overview" className={`admin-nav-link ${activeTab === "overview" ? "active" : ""}`} onClick={() => setActiveTab("overview")}><Activity size={17} /><span>Overview</span>{activeTab === "overview" && <i />}</button>
          <button type="button" role="tab" id="admin-tab-purchases" aria-selected={activeTab === "purchases"} aria-controls="admin-panel-purchases" className={`admin-nav-link ${activeTab === "purchases" ? "active" : ""}`} onClick={() => setActiveTab("purchases")}><ShoppingBag size={17} /><span>Purchases</span>{activeTab === "purchases" && <i />}</button>
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-secure-status"><span className="admin-secure-dot" /><span>SECURE SESSION</span></div>
          <button type="button" className="admin-logout" onClick={handleLogout}><LogOut size={16} /><span>Sign out</span></button>
          <div className="admin-sidebar-version">PROJECT INFINITY X <span>·</span> 01</div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Workspace</span><b>/</b><strong>{activeTab === "overview" ? "Overview" : "Purchases"}</strong></div>
          <div className="admin-topbar-actions"><span className="admin-topbar-live"><i /> Checkout sync</span><button type="button" className="admin-icon-button" onClick={() => loadSales()} disabled={refreshing} aria-label="Refresh sales"><RefreshCw size={16} className={refreshing ? "spinning" : ""} /></button></div>
        </header>

        <div className="admin-content">
          <section className="admin-page-heading">
            <div><p className="admin-overline">CONTROL ROOM <span> / {activeTab === "overview" ? "OVERVIEW" : "PURCHASES"}</span></p><h1>{activeTab === "overview" ? "Sales overview." : "Purchases."}</h1><p>{activeTab === "overview" ? "A snapshot of checkout activity and customer delivery." : "Search and review your verified customer purchases."}</p></div>
            <div className="admin-heading-mark"><span>IX</span><small>PAYMENTS<br />& ORDERS</small></div>
          </section>

          <section id="admin-panel-overview" role="tabpanel" aria-labelledby="admin-tab-overview" hidden={activeTab !== "overview"} className="admin-tab-panel">
          <section className="admin-metric-grid" aria-label="Sales summary">
            <article className="admin-metric-card admin-metric-total"><div className="admin-metric-top"><span>TOTAL SALES</span><ShoppingBag size={17} /></div><div className="admin-metric-value">{salesData ? salesData.totalSales : "—"}</div><div className="admin-metric-caption">Verified Kelviq checkouts</div><div className="admin-metric-accent" /></article>
            <article className="admin-metric-card"><div className="admin-metric-top"><span>REVENUE</span><Activity size={17} /></div><div className="admin-metric-value admin-revenue-value">{salesData ? formatRevenue(salesData.revenue) : "—"}</div><div className="admin-metric-caption">Recorded checkout amounts</div></article>
            <article className="admin-metric-card"><div className="admin-metric-top"><span>EMAILS DELIVERED</span><ShieldCheck size={17} /></div><div className="admin-metric-value">{salesData ? salesData.deliveredSales : "—"}</div><div className="admin-metric-caption">Purchase emails sent to customers</div></article>
          </section>
          {loadError && <div className="admin-inline-error" role="alert"><CircleAlert size={16} />{loadError}<button type="button" onClick={() => loadSales()}>Retry</button></div>}

          <section className="admin-recent-sales" aria-labelledby="admin-recent-title">
            <div className="admin-section-heading"><div><p className="admin-overline">01 <span> / LATEST CHECKOUTS</span></p><h2 id="admin-recent-title">Recent purchases</h2></div><button type="button" className="admin-text-action" onClick={() => setActiveTab("purchases")}>View all purchases <ArrowRight size={14} /></button></div>
            <div className="admin-recent-list">
              {(salesData?.sales || []).slice(0, 5).map((sale) => <article className="admin-recent-row" key={sale.id}>
                <div className="admin-recent-customer"><span className="admin-recent-icon"><ShoppingBag size={15} /></span><span><strong>{sale.email || "Email unavailable"}</strong><small>{sale.id}</small></span></div>
                <span className="admin-sale-plan">{PLANS.find((item) => item.id === sale.plan)?.name || sale.plan}</span>
                <strong className="admin-sale-amount">{sale.amount ? `${sale.amount} ${sale.currency || ""}`.trim() : "—"}</strong>
                <span className={`admin-sale-status ${sale.status === "delivered" ? "is-delivered" : sale.status === "failed" ? "is-failed" : "is-pending"}`}><i />{sale.status === "delivered" ? "Emailed" : sale.status === "failed" ? "Delivery failed" : "Processing"}</span>
              </article>)}
              {(!salesData?.sales || salesData.sales.length === 0) && <p className="admin-recent-empty">Your latest verified purchases will appear here.</p>}
            </div>
          </section>
          </section>

          <section id="admin-panel-purchases" role="tabpanel" aria-labelledby="admin-tab-purchases" hidden={activeTab !== "purchases"} className="admin-tab-panel admin-sales-section">
            <div className="admin-section-heading"><div><p className="admin-overline">01 <span> / CHECKOUT RECORDS</span></p><h2>Purchase history</h2></div><label className="admin-sales-search"><span className="sr-only">Search sales</span><input value={searchSales} onChange={(event) => setSearchSales(event.target.value)} placeholder="Search email, plan or order" /></label></div>
            <div className="admin-sales-table-wrap">
              <table className="admin-sales-table">
                <thead><tr><th>ORDER / CUSTOMER</th><th>PLAN</th><th>AMOUNT</th><th>DELIVERY</th><th>DATE</th></tr></thead>
                <tbody>
                  {visibleSales.map((sale) => <tr key={sale.id}>
                    <td><strong>{sale.email || "Email unavailable"}</strong><small>{sale.id}</small></td>
                    <td><span className="admin-sale-plan">{PLANS.find((item) => item.id === sale.plan)?.name || sale.plan}</span></td>
                    <td className="admin-sale-amount">{sale.amount ? `${sale.amount} ${sale.currency || ""}`.trim() : "—"}</td>
                    <td><span className={`admin-sale-status ${sale.status === "delivered" ? "is-delivered" : sale.status === "failed" ? "is-failed" : "is-pending"}`}><i />{sale.status === "delivered" ? "Emailed" : sale.status === "failed" ? "Delivery failed" : "Processing"}</span></td>
                    <td className="admin-sale-date">{sale.purchasedAt ? new Date(sale.purchasedAt).toLocaleString() : "—"}</td>
                  </tr>)}
                  {visibleSales.length === 0 && <tr><td colSpan="5" className="admin-sales-empty">{salesData?.totalSales ? "No purchases match your search." : "No successful purchases recorded yet. New verified Kelviq checkouts will appear here."}</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="admin-sales-foot"><span>Showing {visibleSales.length} of {salesData?.totalSales || 0} purchases</span><span>Verified checkouts appear here automatically.</span></div>
            {loadError && <div className="admin-inline-error" role="alert"><CircleAlert size={16} />{loadError}<button type="button" onClick={() => loadSales()}>Retry</button></div>}
          </section>

          <footer className="admin-footer"><span>PROJECT INFINITY X</span><span>ADMIN CONSOLE <i>·</i> PRIVATE</span></footer>
        </div>
      </main>
    </div>
  );
}
