"use client";

import { useState, useEffect, useRef } from "react";
import {
  Terminal,
  Check,
  Zap,
  Shield,
  Clock,
  Crown,
  Gamepad2,
  ExternalLink,
  ChevronRight,
  MessageCircle,
  Cog,
  Rocket,
  Package,
  Share2,
  Star,
  MoreHorizontal,
  Minus,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { PLAN_CATALOG } from "@/lib/plans";
import { DISCORD_INVITE } from "@/lib/links";

// Same-origin now — no cross-domain fetch, no CORS config needed at all.

const GAMES = [
  {
    name: "99 Nights in the Forest",
    idLabel: "Place ID",
    id: "79546208627805",
    url: "https://www.roblox.com/games/79546208627805/99-Nights-in-the-Forest",
  },
  { name: "Grow a Garden", idLabel: "Place ID", id: "126884695634066", url: "https://www.roblox.com/games/126884695634066" },
  { name: "Plants vs Brainrots", idLabel: "Place ID", id: "127742093697776", url: "https://www.roblox.com/games/127742093697776" },
  {
    name: "Evade",
    idLabel: "Place ID",
    id: "9872472334",
    url: "https://www.roblox.com/games/9872472334/Evade",
  },
  {
    name: "Murder Mystery 2",
    idLabel: "Place ID",
    id: "142823291",
    url: "https://www.roblox.com/games/142823291/Murder-Mystery-2",
  },
  { name: "Dandy's World", idLabel: "Place ID", id: "16116270224", url: "https://www.roblox.com/games/16116270224" },
  {
    name: "Pet Simulator 99",
    idLabel: "Place ID",
    id: "8737899170",
    url: "https://www.roblox.com/games/8737899170/Pet-Simulator-99",
  },
  {
    name: "Be A Lucky Block",
    idLabel: "Place ID",
    id: "124473577469410",
    url: "https://www.roblox.com/games/124473577469410/Be-a-Lucky-Block",
  },
  {
    name: "Bite By Night",
    idLabel: "Place ID",
    id: "70845479499574",
    url: "https://www.roblox.com/games/70845479499574/Bite-By-Night",
  },
  {
    name: "Fish It",
    idLabel: "Place ID",
    id: "121864768012064",
    url: "https://www.roblox.com/games/121864768012064/Fish-It",
  },
  {
    name: "Slime RNG",
    idLabel: "Place ID",
    id: "92416421522960",
    url: "https://www.roblox.com/games/92416421522960/Slime-RNG",
  },
  { name: "Steal An Egg", idLabel: "Place ID", id: "107778070777162", url: "https://www.roblox.com/games/107778070777162" },
  { name: "Climb For Animals Eggs", idLabel: "Place ID", id: "85738654635245", url: "https://www.roblox.com/games/85738654635245" },
  { name: "Sell Fries!", idLabel: "Place ID", id: "94891079210424", url: "https://www.roblox.com/games/94891079210424" },
  { name: "Tap Simulator Reborn", idLabel: "Place ID", id: "72858262610964", url: "https://www.roblox.com/games/72858262610964" },
  { name: "Adopt Me!", idLabel: "Place ID", id: "920587237", url: "https://www.roblox.com/games/920587237" },
  { name: "Build an Ant Empire", idLabel: "Place ID", id: "78490532994307", url: "https://www.roblox.com/games/78490532994307" },
  { name: "+1 Skipping Stone", idLabel: "Place ID", id: "111543903102439", url: "https://www.roblox.com/games/111543903102439" },
  { name: "Anime Dice", idLabel: "Place ID", id: "113290951185459", url: "https://www.roblox.com/games/113290951185459" },
  { name: "Huss Valley", idLabel: "Place ID", id: "107535308163741", url: "https://www.roblox.com/games/107535308163741" },
  { name: "Throw Food For Animals", idLabel: "Place ID", id: "120219252362013", url: "https://www.roblox.com/games/120219252362013" },
  { name: "RIVALS", idLabel: "Place ID", id: "17625359962", url: "https://www.roblox.com/games/17625359962" },
  { name: "Legacy Toilet Tower Defense", idLabel: "Place ID", id: "13775256536", url: "https://www.roblox.com/games/13775256536" },
  { name: "Cameraman Tower Defense", idLabel: "Place ID", id: "132929771812494", url: "https://www.roblox.com/games/132929771812494" },
  { name: "Steal an Anime Pack", idLabel: "Place ID", id: "133151378618377", url: "https://www.roblox.com/games/133151378618377" },
];

const PLANS = [
  {
    id: "month",
    label: PLAN_CATALOG.month.label,
    price: "5",
    period: "one-time · 30 days",
    marker: "30-day access",
    icon: Clock,
    tagline: "Try the hub, no commitment",
    features: [
      `Full access — all ${GAMES.length} listed games`,
      "Key delivered instantly",
      "Update patches included",
      "Discord support channel",
    ],
    featured: false,
    checkoutPlan: "month",
  },
  {
    id: "three-month",
    label: PLAN_CATALOG["three-month"].label,
    price: "10",
    period: "one-time · 90 days",
    marker: "Save 33% vs monthly",
    icon: Zap,
    tagline: "Best balance of price and length",
    features: [
      `Full access — all ${GAMES.length} listed games`,
      "Key delivered instantly",
      "Update patches included",
      "Priority Discord support",
    ],
    featured: true,
    ribbon: "Best value",
    checkoutPlan: "three-month",
  },
  {
    id: "lifetime",
    label: PLAN_CATALOG.lifetime.label,
    price: "20",
    period: "one-time",
    marker: "Pay once · Keep forever",
    icon: Crown,
    tagline: "Pay once, own it forever",
    features: [
      `Full access — all ${GAMES.length} listed games`,
      "Key delivered instantly",
      "All future games included",
      "Priority Discord support",
      "Locked-in price, forever",
    ],
    featured: false,
    checkoutPlan: "lifetime",
  },
];

const TERMINAL_LINES = [
  "> booting infinity_x core...",
  "> target executor: xeno  [OK]",
  "> mounting universal script layer...",
  `> loading ${GAMES.length}/${GAMES.length} game modules...  [OK]`,
  "> integrity check...  [OK]",
  "> ready. drop key to continue_",
];

const PANEL_SIDEBAR = [
  { label: "Info", icon: Clock },
  { label: "Auto Farm", icon: Cog, active: true },
  { label: "Plot", icon: Package },
  { label: "Rewards", icon: Star },
  { label: "Character", icon: Shield },
  { label: "ESP", icon: ExternalLink },
  { label: "Webhook", icon: Share2 },
  { label: "Misc", icon: MoreHorizontal },
];

const PANEL_TOGGLES_TOP = [
  { label: "Steal Mode : Best Value", on: true, dropdown: true },
  { label: "Blacklist Rarities :", on: false, dropdown: true },
  { label: "Selected Areas : Any", on: true, dropdown: true },
  { label: "Movement Mode : Fly", on: true, dropdown: true },
];

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

function useInView(threshold = 0.15) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView];
}

// ---------------------------------------------------------------------------
// Terminal hero animation
// ---------------------------------------------------------------------------

function TerminalWindow() {
  const [visibleLines, setVisibleLines] = useState([]);
  const [charIndex, setCharIndex] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    if (lineIndex >= TERMINAL_LINES.length) return;
    const current = TERMINAL_LINES[lineIndex];

    if (charIndex <= current.length) {
      const t = setTimeout(() => {
        setVisibleLines((prev) => {
          const next = [...prev];
          next[lineIndex] = current.slice(0, charIndex);
          return next;
        });
        setCharIndex((c) => c + 1);
      }, 16 + Math.random() * 22);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => {
        setLineIndex((l) => l + 1);
        setCharIndex(0);
      }, 260);
      return () => clearTimeout(t);
    }
  }, [charIndex, lineIndex]);

  return (
    <div className="term-window">
      <div className="term-titlebar">
        <div className="term-dots">
          <span style={{ background: "#ff5f57" }} />
          <span style={{ background: "#febc2e" }} />
          <span style={{ background: "#28c840" }} />
        </div>
        <span className="term-title">infinity_x — universal.sh</span>
      </div>
      <div className="term-body">
        {visibleLines.map((line, i) => (
          <div key={i} className="term-line">
            {line}
            {i === lineIndex && <span className="term-cursor">▌</span>}
          </div>
        ))}
        {lineIndex >= TERMINAL_LINES.length && (
          <div className="term-line term-line-final">
            <span className="term-cursor">▌</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel preview mockup
// ---------------------------------------------------------------------------

function Toggle({ on }) {
  return (
    <div className={`pv-toggle ${on ? "pv-toggle-on" : ""}`}>
      <div className="pv-toggle-thumb" />
    </div>
  );
}

function PanelPreview() {
  const [sectionRef, inView] = useInView(0.2);

  return (
    <section id="preview" className="section" ref={sectionRef}>
      <div className="section-head">
        <span className="section-kicker">// live_panel_preview</span>
        <h2>The actual in-game panel</h2>
        <p className="section-sub">
          What you get after redeeming a key — a clean, organized UI with
          full control over every feature, per game.
        </p>
      </div>

      <div className={`panel-mock ${inView ? "panel-mock-visible" : ""}`}>
        <div className="panel-glow" aria-hidden="true" />

        <div className="panel-window">
          <div className="panel-topbar">
            <div className="panel-brand">
              <span className="panel-brand-dot" />
              Project Infinity X | Steal An Egg
            </div>
            <div className="panel-topbar-right">
              <span className="panel-keybind">[ RightControl ]</span>
              <Minus size={14} />
            </div>
          </div>

          <div className="panel-body">
            <div className="panel-sidebar">
              {PANEL_SIDEBAR.map((item, i) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`panel-nav-item ${item.active ? "panel-nav-active" : ""}`}
                    style={{ transitionDelay: `${i * 45}ms` }}
                  >
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="panel-content">
              {PANEL_TOGGLES_TOP.map((row) => (
                <div
                  key={row.label}
                  className={`panel-row ${row.highlight ? "panel-row-highlight" : ""}`}
                >
                  <span className="panel-row-label">
                    <Gamepad2 size={13} className="panel-row-icon" />
                    {row.label}
                  </span>
                  {row.dropdown ? <ChevronDown size={15} className="panel-chevron" /> : <Toggle on={row.on} />}
                </div>
              ))}

              <div className="panel-divider">
                <span>Auto Steal</span>
              </div>

              <div className="panel-row">
                <span className="panel-row-label">
                  <Rocket size={13} className="panel-row-icon" />
                  Additional Travel Speed (studs/s)
                </span>
                <span className="panel-input">0</span>
              </div>

              <div className="panel-help">
                <strong>Travel</strong>
                <span>Walk uses ground movement with obstacle routing. Fly follows the ground with a low hover. Sideways keeps your character facing across the travel direction. Walk, Fly, chasing, delivery, and escape prediction use your normal speed settings.</span>
              </div>
            </div>
          </div>
        </div>

        <p className="panel-caption">
          <span className="dot-live" aria-hidden="true" />
          Live preview — actual panel shown after redeeming a Project
          Infinity X key
        </p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="nav">
      <div className="nav-inner">
        <div className="brand">
          <img className="brand-mark" src="/image/logo-x-white.png" alt="" aria-hidden="true" />
          <span>
            PROJECT <span className="brand-accent">INFINITY X</span>
          </span>
        </div>
        <nav id="main-navigation" className={`nav-links${menuOpen ? " nav-links-open" : ""}`}>
          <a href="#preview" onClick={() => setMenuOpen(false)}>Preview</a>
          <a href="#games" onClick={() => setMenuOpen(false)}>Games</a>
          <a href="#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQ</a>
        </nav>
        <div className="nav-actions">
          <a className="nav-discord" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={14} />
            <span>Discord</span>
          </a>
          <a className="nav-cta" href="#pricing">
            Get a key <ChevronRight size={14} />
          </a>
          <button
            className="nav-toggle"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const heroRef = useRef(null);
  const [pointer, setPointer] = useState({ x: 50, y: 50 });

  function moveGlow(event) {
    const bounds = heroRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setPointer({
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 100,
    });
  }

  return (
    <section className="hero" ref={heroRef} onPointerMove={moveGlow} style={{ "--pointer-x": `${pointer.x}%`, "--pointer-y": `${pointer.y}%` }}>
      <div className="hero-grid" aria-hidden="true" />
      <div className="hero-index"><span>PX—001</span><span>UNIVERSAL SCRIPT HUB</span></div>
      <div className="hero-inner">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="dot-live" />
            {GAMES.length} GAME LISTINGS · UNIVERSAL HUB
          </div>
          <h1><span>One hub.</span><br /><em>Every game</em><br /><span>you play<span className="hero-period">.</span></span></h1>
          <p className="hero-sub">
            Project Infinity X is a Roblox script hub with {GAMES.length} supported games on one key. Choose a plan, get your key, and use the hub across every listed title.
          </p>
          <div className="hero-actions">
            <a href="#pricing" className="btn btn-primary">
              View plans <ChevronRight size={16} />
            </a>
            <a href="#games" className="btn btn-ghost">
              See supported games
            </a>
            <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className="btn btn-ghost hero-discord-cta">
              <MessageCircle size={16} />
              Join Discord
            </a>
          </div>
          <div className="hero-stats">
            <div>
              <strong>{GAMES.length}</strong>
              <span>games supported</span>
            </div>
            <div>
              <strong>$5</strong>
              <span>starting price</span>
            </div>
            <div>
              <strong>24/7</strong>
              <span>key delivery</span>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-orbit" aria-hidden="true"><span className="orbit-ring orbit-ring-one"/><span className="orbit-ring orbit-ring-two"/><span className="orbit-core">IX</span><span className="orbit-node orbit-node-one">{GAMES.length}<span>GAMES</span></span><span className="orbit-node orbit-node-two">01<span>KEY</span></span><span className="orbit-cross">+</span><span className="orbit-coordinate">40° 42′ 46.8″ N<br/>74° 00′ 21.5″ W</span></div>
          <div className="hero-terminal"><TerminalWindow /></div>
        </div>
      </div>
      <div className="hero-bottomline"><span>ONE SUBSCRIPTION. ZERO FRICTION.</span><a href="#preview">SCROLL TO EXPLORE <span>↓</span></a><span>EST. 2024 — EVERYWHERE</span></div>
    </section>
  );
}

function Games() {
  const [showAllGames, setShowAllGames] = useState(false);

  return (
    <section id="games" className="section">
      <div className="section-head">
        <span className="section-kicker">// supported_games</span>
        <h2>Built for the games you already have open</h2>
        <p className="section-sub">
          Every title below runs on the same key, same panel, same hub — no
          separate purchases per game. Click a game to open it on Roblox.
        </p>
      </div>
      <div className={`games-grid ${showAllGames ? "is-expanded" : ""}`}>
        {GAMES.map((g) => (
          <a
            className="game-card"
            key={g.name}
            href={g.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="game-icon">
              <Gamepad2 size={18} />
            </div>
            <div className="game-name">{g.name}</div>
            <div className="game-badge game-ids">
              <Shield size={11} />
              <span>{g.idLabel}: {g.id}</span>
            </div>
            <span className="game-link-row">
              Open game
              <ExternalLink size={12} />
            </span>
          </a>
        ))}
      </div>
      <button className="games-toggle" type="button" aria-expanded={showAllGames} onClick={() => setShowAllGames((value) => !value)}>
        {showAllGames ? "Show fewer games" : `Show all ${GAMES.length} games`}
        <ChevronDown size={15} className={showAllGames ? "is-rotated" : ""} />
      </button>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="section section-alt">
      <div className="section-head">
        <span className="section-kicker">// choose_plan</span>
        <h2>Simple pricing. No per-game upcharges.</h2>
        <p className="section-sub">
          Checkout is handled securely through Kelviq. Your key is delivered
          to your email after payment.
        </p>
      </div>
      <div className="pricing-grid">
        {PLANS.map((plan) => {
          const Icon = plan.icon;
          return (
            <div key={plan.id} className={`plan-card ${plan.featured ? "plan-featured" : ""}`}>
              {plan.ribbon && <div className="plan-ribbon">{plan.ribbon}</div>}
              <div className="plan-card-head">
                <div className="plan-icon"><Icon size={19} /></div>
                <span className="plan-index">0{PLANS.indexOf(plan) + 1} <i>/</i> 03</span>
              </div>
              <div className="plan-label">{plan.label}</div>
              <div className="plan-price">
                <span className="plan-currency">$</span>
                {plan.price}
                <span className="plan-period">{plan.period}</span>
              </div>
              <div className="plan-marker"><span />{plan.marker}</div>
              <p className="plan-tagline">{plan.tagline}</p>
              <ul className="plan-features">
                {plan.features.map((f) => (
                  <li key={f}>
                    <Check size={14} />
                    {f}
                  </li>
                ))}
              </ul>
              <div className="plan-delivery"><Check size={14} /> Key emailed after payment</div>
              <CheckoutButton plan={plan} featured={plan.featured} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CheckoutButton({ plan, featured }) {
  const [loading, setLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  async function startCheckout() {
    if (loading) return;
    setLoading(true);
    setCheckoutError("");

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.checkoutPlan }),
      });
      const result = await response.json();
      if (!response.ok || !result.checkoutUrl) {
        throw new Error(result.error || "Checkout could not be started. Please try again.");
      }
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setCheckoutError(err.message || "Checkout could not be started. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="plan-checkout">
      <button
        type="button"
        onClick={startCheckout}
        disabled={loading}
        className={`btn plan-btn ${featured ? "plan-btn-featured" : "plan-btn-standard"}`}
      >
        {loading ? "Opening checkout…" : "Buy with Kelviq"} <ExternalLink size={14} />
      </button>
      {checkoutError && <span className="checkout-error" role="alert">{checkoutError}</span>}
    </div>
  );
}

function FAQ() {
  const items = [
    {
      q: "How do I get my key after paying?",
      a: "After Kelviq confirms your payment, your key is sent to the email address you entered at checkout. Check your inbox and spam folder if it does not arrive shortly.",
    },
    {
      q: "Does one key work on every game?",
      a: `Yes. A single key unlocks all ${GAMES.length} listed games — you're not buying access per title.`,
    },
    {
      q: "What executor do I need?",
      a: "The hub works on any executor. All executors support sunc, but the level varies — executors with lower sunc, like Xeno, will run with some features limited.",
    },
    {
      q: "Can I switch from Month to 3 Months or Lifetime later?",
      a: "Keys aren't upgraded — each plan is its own purchase. If you want a longer plan, just buy that plan separately; your existing key keeps working until it expires.",
    },
  ];

  return (
    <section id="faq" className="section">
      <div className="section-head">
        <span className="section-kicker">// faq</span>
        <h2>Good to know</h2>
      </div>
      <div className="faq-list">
        {items.map((it) => (
          <details className="faq-item" key={it.q}>
            <summary className="faq-summary">
              <span>{it.q}</span>
              <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
            </summary>
            <p className="faq-answer">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="brand brand-sm">
          <img className="brand-mark" src="/image/logo-x-black.png" alt="" aria-hidden="true" />
          <span>
            PROJECT <span className="brand-accent">INFINITY X</span>
          </span>
        </div>
        <p>
          Scripts are provided for use on your own Roblox account. Use is
          subject to Roblox&apos;s Terms of Service.
        </p>
        <a className="footer-discord" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={14} />
          Join our Discord
        </a>
      </div>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function HomePage() {
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1050);
    const nodes = document.querySelectorAll(".section-head, .game-card, .plan-card, .panel-window, .panel-caption");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    nodes.forEach((node, index) => {
      node.style.setProperty("--reveal-delay", `${Math.min(index % 6, 5) * 75}ms`);
      observer.observe(node);
    });
    return () => { window.clearTimeout(timer); observer.disconnect(); };
  }, []);

  return (
    <div className={`page ${intro ? "intro-active" : "intro-done"}`}>
      <div className="intro-screen" aria-hidden="true"><div className="intro-mark">IX<span>.</span></div><div className="intro-progress"><i /></div><span className="intro-caption">ENTERING INFINITY</span></div>
      <Nav />
      <Hero />
      <PanelPreview />
      <Games />
      <Pricing />
      <FAQ />
      <Footer />
    </div>
  );
}
