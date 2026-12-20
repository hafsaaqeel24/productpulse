import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, BarChart3, Bell, Check, ChevronDown, CircleHelp, Download,
  Filter, Inbox, Layers3, Lightbulb, LogOut, MessageSquare, MoreHorizontal, Plus,
  Search, Settings2, Sparkles, Tag, UserRound, Users, X, Zap
} from "lucide-react";
import { supabase } from "./lib/supabase";
import type { User } from "@supabase/supabase-js";

type Status = "New" | "Under review" | "Planned" | "In development" | "Completed";
type Kind = "Bug" | "Feature" | "Feedback";
type Priority = "Urgent" | "High" | "Medium" | "Low";
type Sentiment = "Positive" | "Neutral" | "Negative";
type Feedback = {
  id: string; title: string; body: string; kind: Kind; status: Status; priority: Priority;
  sentiment: Sentiment; author: string; email: string; company: string; source: string;
  votes: number; createdAt: string; tags: string[]; comments: { author: string; text: string; time: string }[];
};

const demoFeedback: Feedback[] = [
  { id: "PP-1048", title: "Bulk export is timing out for larger workspaces", body: "When exporting more than 5,000 rows, the download spins forever. A background export with an email notification would work well.", kind: "Bug", status: "In development", priority: "High", sentiment: "Negative", author: "Maya Chen", email: "maya@northstar.io", company: "Northstar Labs", source: "Intercom", votes: 18, createdAt: "2026-12-19T10:20:00Z", tags: ["exports", "performance"], comments: [{ author: "Jordan Lee", text: "Reproduced in the EU cluster. Patch is in staging.", time: "2h ago" }] },
  { id: "PP-1047", title: "Add custom date ranges to the retention report", body: "The preset ranges are helpful, but our board reporting uses 13-week cohorts. Can we choose an arbitrary start and end date?", kind: "Feature", status: "Planned", priority: "Medium", sentiment: "Positive", author: "Oliver Grant", email: "oliver@vela.co", company: "Vela Commerce", source: "Slack", votes: 42, createdAt: "2026-12-19T08:45:00Z", tags: ["analytics", "reporting"], comments: [] },
  { id: "PP-1046", title: "The new navigation is much easier to scan", body: "Just wanted to call out the improvements to the workspace navigation. It feels significantly faster to find the right report.", kind: "Feedback", status: "Completed", priority: "Low", sentiment: "Positive", author: "Priya Shah", email: "priya@commonroom.com", company: "Common Room", source: "Email", votes: 7, createdAt: "2026-12-18T16:30:00Z", tags: ["navigation", "ux"], comments: [] },
  { id: "PP-1045", title: "Webhook retries need a clearer error reason", body: "Our webhook is retrying, but the activity log only says failed. Showing the response code and next retry would help debug integrations.", kind: "Feature", status: "Under review", priority: "High", sentiment: "Neutral", author: "Ben Okafor", email: "ben@arcade.dev", company: "Arcade", source: "Linear", votes: 27, createdAt: "2026-12-18T12:10:00Z", tags: ["integrations", "developer"], comments: [{ author: "Alex Morgan", text: "Added to the integrations discovery doc.", time: "1d ago" }] },
  { id: "PP-1044", title: "Mobile filter chips overlap the table header", body: "On an iPhone 13 the filter chips wrap into the table header and make the first row hard to read.", kind: "Bug", status: "New", priority: "Medium", sentiment: "Negative", author: "Sam Rivera", email: "sam@orbit.fm", company: "Orbit FM", source: "In-app", votes: 9, createdAt: "2026-12-17T09:35:00Z", tags: ["mobile", "ui"], comments: [] },
  { id: "PP-1043", title: "Would love saved views for different teams", body: "We switch between product, support, and success views several times a day. Saving filter combinations would make this much faster.", kind: "Feature", status: "New", priority: "Medium", sentiment: "Positive", author: "Lena Brooks", email: "lena@harbor.ai", company: "Harbor AI", source: "Intercom", votes: 33, createdAt: "2026-12-16T14:05:00Z", tags: ["workflow", "teams"], comments: [] },
];

type FeedbackRow = {
  id: string; title: string; body: string; kind: Kind; status: Status; priority: Priority;
  sentiment: Sentiment; author_name: string; author_email: string | null; company: string | null;
  source: string; votes: number; tags: string[] | null; created_at: string;
};
type CommentRow = { id: string; feedback_id: string; author_id: string; body: string; created_at: string };
type Classification = { kind?: Kind; priority?: Priority; sentiment?: Sentiment; tags?: string[] };

function mapFeedback(row: FeedbackRow, comments: CommentRow[], currentUser?: User | null): Feedback {
  return { id: row.id, title: row.title, body: row.body, kind: row.kind, status: row.status, priority: row.priority,
    sentiment: row.sentiment, author: row.author_name, email: row.author_email || "", company: row.company || "",
    source: row.source, votes: row.votes, createdAt: row.created_at, tags: row.tags || [],
    comments: comments.filter((comment) => comment.feedback_id === row.id).map((comment) => ({
      author: comment.author_id === currentUser?.id ? "You" : "Team member", text: comment.body,
      time: formatRelativeTime(comment.created_at)
    })) };
}
function formatRelativeTime(date: string) {
  const age = Math.max(0, Date.now() - new Date(date).getTime());
  const minutes = Math.floor(age / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const statusMeta: Record<Status, { color: string; bg: string }> = {
  New: { color: "#65727f", bg: "#eef1f3" }, "Under review": { color: "#b7791f", bg: "#fff5df" }, Planned: { color: "#5269ad", bg: "#edf0ff" }, "In development": { color: "#b45a35", bg: "#fff0e8" }, Completed: { color: "#278267", bg: "#e7f6ef" }
};
const priorityColor: Record<Priority, string> = { Urgent: "#c94552", High: "#dd7c45", Medium: "#d8a441", Low: "#7e8d97" };

function formatDate(date: string) { return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(date)); }
function initials(name: string) { return name.split(" ").map((n) => n[0]).join("").slice(0, 2); }

function App() {
  const [feedback, setFeedback] = useState<Feedback[]>(demoFeedback);
  const [active, setActive] = useState<Feedback | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "All">("All");
  const [kind, setKind] = useState<Kind | "All">("All");
  const [view, setView] = useState("Inbox");
  const [showCreate, setShowCreate] = useState(false);
  const [showTeam, setShowTeam] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const demoMode = !supabase;

  async function loadFeedback(currentUser: User) {
    if (!supabase) return;
    const { data, error } = await supabase.from("feedback").select("*").eq("workspace_id", currentUser.id).order("created_at", { ascending: false });
    if (error) { setToast(`Could not load feedback: ${error.message}`); return; }
    const rows = (data || []) as FeedbackRow[];
    const { data: commentData, error: commentError } = rows.length
      ? await supabase.from("comments").select("*").in("feedback_id", rows.map((row) => row.id)).order("created_at")
      : { data: [], error: null };
    if (commentError) { setToast(`Could not load comments: ${commentError.message}`); return; }
    setFeedback(rows.map((row) => mapFeedback(row, (commentData || []) as CommentRow[], currentUser)));
  }

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => { if (mounted && data.user) { setUser(data.user); void loadFeedback(data.user); } });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setUser(session?.user || null);
      if (session?.user) { setShowAuth(false); void loadFeedback(session.user); }
      else if (event === "SIGNED_OUT") setFeedback(demoFeedback);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);
  const filtered = useMemo(() => feedback.filter((item) => {
    const text = `${item.title} ${item.body} ${item.author} ${item.company} ${item.tags.join(" ")}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (status === "All" || item.status === status) && (kind === "All" || item.kind === kind);
  }), [feedback, query, status, kind]);
  const metrics = useMemo(() => {
    const total = feedback.length;
    const completed = feedback.filter((item) => item.status === "Completed").length;
    return { total, open: total - completed, urgent: feedback.filter((item) => item.priority === "Urgent" || item.priority === "High").length, resolved: total ? Math.round((completed / total) * 100) : 0 };
  }, [feedback]);
  const sentiment = useMemo(() => {
    const counts = { Positive: 0, Neutral: 0, Negative: 0 } as Record<Sentiment, number>;
    feedback.forEach((item) => { counts[item.sentiment] += 1; });
    const total = feedback.length || 1;
    return { counts, percentages: { Positive: Math.round(counts.Positive / total * 100), Neutral: Math.round(counts.Neutral / total * 100), Negative: Math.round(counts.Negative / total * 100) } };
  }, [feedback]);
  const volume = useMemo(() => {
    const now = new Date(); now.setHours(23, 59, 59, 999);
    const days = Array.from({ length: 30 }, (_, index) => { const date = new Date(now); date.setDate(now.getDate() - (29 - index)); return date; });
    const counts = days.map((day) => { const next = new Date(day); next.setDate(day.getDate() + 1); return feedback.filter((item) => { const date = new Date(item.createdAt); return date >= day && date < next; }).length; });
    const max = Math.max(...counts, 1); const points = counts.map((count, index) => `${Math.round(index / 29 * 620)},${Math.round(150 - (count / max) * 125)}`);
    return { line: `M${points.join(" L")}`, area: `M${points.join(" L")} L620,180 L0,180Z`, max };
  }, [feedback]);

  async function updateStatus(next: Status) {
    if (!active) return;
    const updated = { ...active, status: next };
    setFeedback((items) => items.map((item) => item.id === active.id ? updated : item)); setActive(updated);
    if (supabase && user) { const { error } = await supabase.from("feedback").update({ status: next, updated_at: new Date().toISOString() }).eq("id", active.id).eq("workspace_id", user.id); if (error) setToast(`Could not save status: ${error.message}`); }
    setToast(`Moved to ${next}`); window.setTimeout(() => setToast(""), 2200);
  }
  function exportCsv() {
    const header = "ID,Title,Type,Status,Priority,Sentiment,Author,Company,Created\n";
    const rows = filtered.map((i) => [i.id, i.title, i.kind, i.status, i.priority, i.sentiment, i.author, i.company, i.createdAt].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([header + rows], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = "productpulse-feedback.csv"; a.click(); URL.revokeObjectURL(url);
  }
  async function createFeedback(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const title = String(form.get("title") || ""); const body = String(form.get("body") || ""); const selectedKind = String(form.get("kind") || "Feedback") as Kind;
    if (supabase && user) {
      let classification: Classification = { kind: selectedKind, priority: "Medium", sentiment: "Neutral", tags: ["new"] };
      const result = await supabase.functions.invoke("classify-feedback", { body: { title, body } });
      if (!result.error && result.data) classification = { ...classification, ...(result.data as Classification) };
      const { error } = await supabase.from("feedback").insert({ workspace_id: user.id, created_by: user.id, title, body, kind: classification.kind || selectedKind, status: "New", priority: classification.priority || "Medium", sentiment: classification.sentiment || "Neutral", author_name: user.user_metadata?.full_name || user.email || "You", author_email: user.email, company: "Your workspace", source: "Dashboard", tags: classification.tags || ["new"], votes: 0 });
      if (error) { setToast(`Could not add feedback: ${error.message}`); return; }
      await loadFeedback(user);
    } else {
      const item: Feedback = { id: `PP-${1050 + feedback.length}`, title, body, kind: selectedKind, status: "New", priority: "Medium", sentiment: "Neutral", author: "You", email: "you@company.com", company: "Your workspace", source: "Dashboard", votes: 0, createdAt: new Date().toISOString(), tags: ["new"], comments: [] };
      setFeedback((items) => [item, ...items]);
    }
    setShowCreate(false); setToast("Feedback added to your inbox"); window.setTimeout(() => setToast(""), 2200);
  }
  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return; setAuthBusy(true); setAuthError("");
    const form = new FormData(event.currentTarget); const email = String(form.get("email") || ""); const password = String(form.get("password") || "");
    const result = authMode === "signin" ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: String(form.get("name") || "") } } });
    setAuthBusy(false); if (result.error) setAuthError(result.error.message); else if (authMode === "signup" && !result.data.session) setAuthError("Account created. Check your email to confirm your account."); else setShowAuth(false);
  }
  async function signOut() { if (supabase) await supabase.auth.signOut(); }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sparkles size={16} /></div><span>Product<span className="brand-accent">Pulse</span></span></div>
      <div className="workspace-switcher"><div className="workspace-logo">N</div><div><strong>Northstar</strong><small>Product workspace</small></div><ChevronDown size={15} /></div>
      <nav className="nav"><div className="nav-label">Workspace</div><button className={view === "Inbox" ? "nav-item active" : "nav-item"} onClick={() => setView("Inbox")}><Inbox size={17} /> Inbox <span className="nav-count">{metrics.open}</span></button><button className={view === "Insights" ? "nav-item active" : "nav-item"} onClick={() => setView("Insights")}><BarChart3 size={17} /> Insights</button><button className={view === "Roadmap" ? "nav-item active" : "nav-item"} onClick={() => setView("Roadmap")}><Layers3 size={17} /> Roadmap</button><button className="nav-item" onClick={() => setShowTeam(true)}><Users size={17} /> Team</button><div className="nav-label nav-label-spaced">Manage</div><button className="nav-item"><Tag size={17} /> Tags</button><button className="nav-item"><Settings2 size={17} /> Settings</button></nav>
      <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Zap size={15} /></div><strong>Make every voice count</strong><p>Connect your customer channels to capture feedback automatically.</p><button onClick={() => setToast("Connectors are coming soon")}>Explore connectors <ArrowUpRight size={13} /></button></div><div className="user-row"><div className="avatar avatar-user">{initials(user?.user_metadata?.full_name || user?.email || "Alex Morgan")}</div><div><strong>{user?.user_metadata?.full_name || (user?.email ? user.email.split("@")[0] : "Alex Morgan")}</strong><small>{user?.email || "Product manager"}</small></div><MoreHorizontal size={16} /></div></div>
    </aside>
    <main className="main-content"><header className="topbar"><div className="breadcrumb"><span>Northstar</span><span className="slash">/</span><strong>{view}</strong></div><div className="top-actions"><div className="demo-pill"><span className="pulse-dot" /> {demoMode ? "Local demo" : "Connected"}</div><button className="icon-button"><CircleHelp size={18} /></button><button className="icon-button notification"><Bell size={18} /><i /></button>{supabase && (user ? <button className="auth-link" onClick={signOut}><LogOut size={14} /> Sign out</button> : <><button className="auth-link" onClick={() => { setAuthMode("signin"); setAuthError(""); setShowAuth(true); }}>Sign in</button><button className="primary-button auth-button" onClick={() => { setAuthMode("signup"); setAuthError(""); setShowAuth(true); }}>Sign up</button></>)}</div></header>
      <div className="page-wrap"><div className="page-heading"><div><div className="eyebrow"><Activity size={14} /> Feedback intelligence</div><h1>Good morning, {user?.user_metadata?.full_name?.split(" ")[0] || (user?.email ? user.email.split("@")[0] : "Alex")}</h1><p>Here’s what your customers are telling you this week.</p></div><div className="heading-actions"><button className="secondary-button" onClick={exportCsv}><Download size={16} /> Export CSV</button><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={17} /> Add feedback</button></div></div>
      <section className="metric-grid"><Metric label="Total feedback" value={metrics.total.toLocaleString()} change="12.4%" note="vs. last month" icon={<MessageSquare size={18} />} tone="teal" /><Metric label="Open items" value={metrics.open.toString()} change="8.1%" note="vs. last month" icon={<Inbox size={18} />} tone="orange" negative /><Metric label="High priority" value={metrics.urgent.toString()} change="3.2%" note="needs attention" icon={<Zap size={18} />} tone="red" negative /><Metric label="Resolution rate" value={`${metrics.resolved}%`} change="5.6%" note="vs. last month" icon={<Check size={18} />} tone="blue" /></section>
      <section className="analytics-grid"><div className="panel volume-panel"><div className="panel-header"><div><h2>Feedback volume</h2><p>Incoming feedback over the last 30 days</p></div><button className="select-button">Last 30 days <ChevronDown size={14} /></button></div><div className="chart-area"><div className="y-labels"><span>{volume.max}</span><span>{Math.ceil(volume.max * .66)}</span><span>{Math.ceil(volume.max * .33)}</span><span>0</span></div><div className="line-chart"><div className="grid-lines"><i /><i /><i /><i /></div><svg viewBox="0 0 620 180" preserveAspectRatio="none"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#36ad94" stopOpacity=".22" /><stop offset="1" stopColor="#36ad94" stopOpacity="0" /></linearGradient></defs><path d={volume.area} fill="url(#area)" /><path d={volume.line} fill="none" stroke="#32a88e" strokeWidth="3" strokeLinecap="round" /></svg><div className="x-labels"><span>Nov 21</span><span>Nov 28</span><span>Dec 5</span><span>Dec 12</span><span>Dec 19</span></div></div></div></div><div className="panel sentiment-panel"><div className="panel-header"><div><h2>Customer sentiment</h2><p>Across all feedback</p></div><button className="more-button"><MoreHorizontal size={18} /></button></div><div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(#45b49c 0 ${sentiment.percentages.Positive}%, #d8a441 ${sentiment.percentages.Positive}% ${sentiment.percentages.Positive + sentiment.percentages.Neutral}%, #cf6d65 ${sentiment.percentages.Positive + sentiment.percentages.Neutral}% 100%)` }}><div className="donut-hole"><strong>{feedback.length.toLocaleString()}</strong><span>responses</span></div></div><div className="legend"><Legend color="#45b49c" label="Positive" value={`${sentiment.percentages.Positive}%`} /><Legend color="#d8a441" label="Neutral" value={`${sentiment.percentages.Neutral}%`} /><Legend color="#cf6d65" label="Negative" value={`${sentiment.percentages.Negative}%`} /></div></div></div></section>
      <section className="content-header"><div><h2>Feedback inbox</h2><p>Review, triage, and turn customer signals into action.</p></div><div className="inbox-actions"><div className="search-box"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search feedback..." /></div><button className="filter-button"><Filter size={15} /> Filters <span className="filter-count">{(status !== "All" ? 1 : 0) + (kind !== "All" ? 1 : 0)}</span></button></div></section>
      <div className="filter-row"><button className={status === "All" ? "chip selected" : "chip"} onClick={() => setStatus("All")}>All feedback <span>{feedback.length}</span></button>{(["New", "Under review", "Planned", "In development", "Completed"] as Status[]).map((s) => <button key={s} className={status === s ? "chip selected" : "chip"} onClick={() => setStatus(s)}>{s} <span>{feedback.filter((i) => i.status === s).length}</span></button>)}<select value={kind} onChange={(e) => setKind(e.target.value as Kind | "All")}><option value="All">All types</option><option>Bug</option><option>Feature</option><option>Feedback</option></select></div>
      <div className="feedback-table"><div className="table-head"><span>Feedback</span><span>Type</span><span>Status</span><span>Priority</span><span>Received</span><span /></div>{filtered.map((item) => <button className="feedback-row" key={item.id} onClick={() => setActive(item)}><div className="feedback-cell"><div className={`kind-icon ${item.kind.toLowerCase()}`}>{item.kind === "Bug" ? <Zap size={15} /> : item.kind === "Feature" ? <Lightbulb size={15} /> : <MessageSquare size={15} />}</div><div className="feedback-text"><strong>{item.title}</strong><span>{item.author} · {item.company}</span></div></div><div><span className="type-label">{item.kind}</span></div><div><StatusPill status={item.status} /></div><div><span className="priority"><i style={{ background: priorityColor[item.priority] }} />{item.priority}</span></div><div className="received">{formatDate(item.createdAt)}</div><div className="row-arrow"><ArrowUpRight size={16} /></div></button>)}{filtered.length === 0 && <div className="empty-state">No feedback matches your filters.</div>}</div><div className="table-footer"><span>Showing {filtered.length} of {feedback.length} feedback items</span><button>View all feedback <ArrowUpRight size={14} /></button></div></div>
    </main>
    {active && <DetailDrawer item={active} onClose={() => setActive(null)} onStatus={updateStatus} onComment={async (text) => { const updated = { ...active, comments: [...active.comments, { author: user?.user_metadata?.full_name || "Alex Morgan", text, time: "just now" }] }; setActive(updated); setFeedback((items) => items.map((i) => i.id === updated.id ? updated : i)); if (supabase && user) { const { error } = await supabase.from("comments").insert({ feedback_id: active.id, author_id: user.id, body: text }); if (error) setToast(`Could not save comment: ${error.message}`); } }} />}
    {showAuth && <Modal title={authMode === "signin" ? "Welcome back" : "Create your account"} onClose={() => setShowAuth(false)}><form className="create-form" onSubmit={submitAuth}>{authMode === "signup" && <label>Name<input name="name" required placeholder="Your name" /></label>}<label>Email<input name="email" type="email" required placeholder="you@company.com" /></label><label>Password<input name="password" type="password" minLength={6} required placeholder="At least 6 characters" /></label>{authError && <div className="auth-error">{authError}</div>}<div className="form-actions"><button type="button" className="secondary-button" onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setAuthError(""); }}>{authMode === "signin" ? "Need an account? Sign up" : "Already have an account? Sign in"}</button><button className="primary-button" disabled={authBusy}>{authBusy ? "Working..." : authMode === "signin" ? "Sign in" : "Sign up"}</button></div></form></Modal>}
    {showCreate && <Modal title="Add feedback" onClose={() => setShowCreate(false)}><form className="create-form" onSubmit={createFeedback}><label>Type<select name="kind" defaultValue="Feedback"><option>Feedback</option><option>Bug</option><option>Feature</option></select></label><label>Title<input name="title" required placeholder="What did the customer say?" /></label><label>Details<textarea name="body" required rows={5} placeholder="Add context, impact, or a direct quote..." /></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>Cancel</button><button className="primary-button">Add feedback</button></div></form></Modal>}
    {showTeam && <Modal title="Team members" onClose={() => setShowTeam(false)}><div className="team-list"><TeamRow name="Alex Morgan" email="alex@northstar.io" role="Admin" color="teal" /><TeamRow name="Jordan Lee" email="jordan@northstar.io" role="Editor" color="orange" /><TeamRow name="Taylor Kim" email="taylor@northstar.io" role="Viewer" color="blue" /></div><button className="invite-button" onClick={() => setToast("Invite link copied")}> <Plus size={15} /> Invite teammate</button></Modal>}
    {toast && <div className="toast"><Check size={16} /> {toast}</div>}
  </div>;
}

function Metric({ label, value, change, note, icon, tone, negative }: { label: string; value: string; change: string; note: string; icon: React.ReactNode; tone: string; negative?: boolean }) { return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}<span className={negative ? "change negative" : "change"}>↗ {change}</span></div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div>; }
function Legend({ color, label, value }: { color: string; label: string; value: string }) { return <div className="legend-item"><i style={{ background: color }} /><span>{label}</span><strong>{value}</strong></div>; }
function StatusPill({ status }: { status: Status }) { const meta = statusMeta[status]; return <span className="status-pill" style={{ color: meta.color, background: meta.bg }}><i />{status}</span>; }
function DetailDrawer({ item, onClose, onStatus, onComment }: { item: Feedback; onClose: () => void; onStatus: (s: Status) => void; onComment: (text: string) => void }) { const [comment, setComment] = useState(""); return <><div className="drawer-backdrop" onClick={onClose} /><aside className="detail-drawer"><div className="drawer-header"><span className="drawer-id">{item.id}</span><button onClick={onClose}><X size={19} /></button></div><div className="drawer-body"><div className={`kind-icon ${item.kind.toLowerCase()} large`}>{item.kind === "Bug" ? <Zap size={17} /> : item.kind === "Feature" ? <Lightbulb size={17} /> : <MessageSquare size={17} />}</div><h2>{item.title}</h2><div className="detail-meta"><span className="avatar avatar-teal">{initials(item.author)}</span><div><strong>{item.author}</strong><span>{item.company} · {formatDate(item.createdAt)}</span></div></div><div className="detail-controls"><label>Status<select value={item.status} onChange={(e) => onStatus(e.target.value as Status)}>{Object.keys(statusMeta).map((s) => <option key={s}>{s}</option>)}</select></label><label>Priority<select defaultValue={item.priority}><option>Urgent</option><option>High</option><option>Medium</option><option>Low</option></select></label></div><p className="detail-copy">{item.body}</p><div className="detail-tags">{item.tags.map((tag) => <span key={tag}># {tag}</span>)}</div><div className="section-heading"><h3>Conversation</h3><span>{item.comments.length} comments</span></div>{item.comments.map((c, index) => <div className="comment" key={index}><div className="avatar avatar-orange">{initials(c.author)}</div><div><div className="comment-meta"><strong>{c.author}</strong><span>{c.time}</span></div><p>{c.text}</p></div></div>)}<div className="comment-box"><textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write an internal comment..." rows={3} /><button disabled={!comment.trim()} onClick={() => { onComment(comment); setComment(""); }}><ArrowUpRight size={16} /></button></div></div></aside></>; }
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <><div className="modal-backdrop" onClick={onClose} /><div className="modal"><div className="modal-header"><h2>{title}</h2><button onClick={onClose}><X size={18} /></button></div>{children}</div></>; }
function TeamRow({ name, email, role, color }: { name: string; email: string; role: string; color: string }) { return <div className="team-row"><div className={`avatar avatar-${color}`}>{initials(name)}</div><div><strong>{name}</strong><span>{email}</span></div><select defaultValue={role}><option>Admin</option><option>Editor</option><option>Viewer</option></select></div>; }
export default App;
