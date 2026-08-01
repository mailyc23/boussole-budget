import { useState, useEffect, useMemo, useRef } from "react";
import {
  Wallet, TrendingUp, TrendingDown, PiggyBank, Receipt, LineChart as LineChartIcon,
  Banknote, History, Settings as SettingsIcon, Plus, X, Pencil, Trash2, Search,
  Calendar as CalendarIcon, Target, AlertTriangle, CheckCircle2, Circle, Download,
  Upload, Compass, LayoutGrid, ChevronLeft, ChevronRight,
  CircleDollarSign, Landmark, ShoppingBag
} from "lucide-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis,
  CartesianGrid
} from "recharts";
import * as XLSX from "xlsx";
import { supabase, STATE_ROW_ID } from "./lib/supabaseClient";

/* ------------------------------------------------------------------ */
/* Theme                                                               */
/* ------------------------------------------------------------------ */
const THEME = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap');
  .bsl { --bg:#0B0F14; --surface:#141A22; --surface2:#1B2330; --surface3:#212B3A; --border:#26303F;
    --text:#EDEFF2; --muted:#8A94A6; --muted2:#5F6A7C; --teal:#2FD9C4; --teal-dim:#1B6E64;
    --gold:#E7B65C; --green:#3ECF8E; --orange:#F2A93C; --red:#F2555A; --blue:#5B9DF2;
    background:var(--bg); color:var(--text); font-family:'Inter',sans-serif; min-height:100vh; }
  .bsl * { box-sizing:border-box; }
  .f-display { font-family:'Space Grotesk',sans-serif; }
  .f-mono { font-family:'JetBrains Mono',monospace; }
  .bg-surface { background:var(--surface); }
  .bg-surface2 { background:var(--surface2); }
  .bg-surface3 { background:var(--surface3); }
  .border-line { border-color:var(--border); }
  .text-muted { color:var(--muted); }
  .text-muted2 { color:var(--muted2); }
  .text-teal { color:var(--teal); }
  .text-gold { color:var(--gold); }
  .text-green { color:var(--green); }
  .text-orange { color:var(--orange); }
  .text-red { color:var(--red); }
  .text-blue { color:var(--blue); }
  .bg-teal { background:var(--teal); }
  .bg-teal-dim { background:rgba(47,217,196,0.12); }
  .bg-gold-dim { background:rgba(231,182,92,0.12); }
  .bg-green-dim { background:rgba(62,207,142,0.12); }
  .bg-orange-dim { background:rgba(242,169,60,0.12); }
  .bg-red-dim { background:rgba(242,85,90,0.14); }
  .bg-blue-dim { background:rgba(91,157,242,0.12); }
  .card { background:var(--surface); border:1px solid var(--border); border-radius:18px; }
  .btn-primary { background:var(--teal); color:#062421; font-weight:600; border:none; }
  .btn-primary:hover { filter:brightness(1.08); }
  .btn-ghost { background:var(--surface2); color:var(--text); border:1px solid var(--border); }
  .btn-ghost:hover { background:var(--surface3); }
  .input { background:var(--surface2); border:1px solid var(--border); color:var(--text); }
  .input:focus { outline:none; border-color:var(--teal); }
  .input::placeholder { color:var(--muted2); }
  .navitem { color:var(--muted); transition:all .15s ease; }
  .navitem:hover { color:var(--text); background:var(--surface2); }
  .navitem.active { color:#062421; background:var(--teal); }
  .navitem-mobile.active { color:var(--teal); }
  .fade-in { animation:fadeIn .35s ease; }
  @keyframes fadeIn { from{opacity:0; transform:translateY(6px);} to{opacity:1; transform:translateY(0);} }
  .ring-anim { transition:stroke-dashoffset 1s cubic-bezier(.4,0,.2,1); }
  .scrollbar-none::-webkit-scrollbar{ display:none; }
  .divider { border-top:1px solid var(--border); }
  .modal-overlay { background:rgba(6,9,13,0.72); backdrop-filter:blur(3px); }
  .chip { border:1px solid var(--border); background:var(--surface2); }
  .chip.active { border-color:var(--teal); background:rgba(47,217,196,0.12); color:var(--teal); }
  ::selection { background:rgba(47,217,196,0.3); }
  .hover\\:text-red:hover { color:var(--red); }
  .hover\\:text-green:hover { color:var(--green); }
`;

const DEFAULT_CATEGORIES = ["Courses", "Restaurant", "Transport", "Loisirs", "Santé", "Shopping", "Essence", "Abonnements", "Autre"];
const DEFAULT_STATE = {
  incomes: [], expenses: [], charges: [], tradingOps: [], cashOps: [],
  categories: DEFAULT_CATEGORIES,
  settings: {
    seuilOrange: 400, seuilRouge: 100, cashObjectif: 1000,
    alertCompteMin: 200, alertCashMin: 50, alertTradingDispoMin: 100,
  },
  budgets: {},
};

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const todayISO = () => new Date().toISOString().slice(0, 10);
const eur = (n) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n || 0);
const monthKey = (d) => (d || "").slice(0, 7);
const MOIS_FR = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const monthLabel = (key) => { const [y, m] = key.split("-").map(Number); return `${MOIS_FR[m - 1]} ${y}`; };
const fmtDate = (d) => { if (!d) return ""; const dt = new Date(d + "T00:00:00"); return dt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }); };
const shiftMonth = (key, delta) => { const [y, m] = key.split("-").map(Number); const dt = new Date(y, m - 1 + delta, 1); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`; };
const daysInMonth = (key) => { const [y, m] = key.split("-").map(Number); return new Date(y, m, 0).getDate(); };

/* ------------------------------------------------------------------ */
/* Small UI atoms                                                      */
/* ------------------------------------------------------------------ */
function Field({ label, children }) {
  return (
    <label className="block mb-3">
      <span className="text-xs text-muted mb-1 block">{label}</span>
      {children}
    </label>
  );
}
function TInput(props) {
  return <input {...props} className={`input w-full rounded-xl px-3 py-2.5 text-sm ${props.className || ""}`} />;
}
function TSelect({ children, ...props }) {
  return <select {...props} className="input w-full rounded-xl px-3 py-2.5 text-sm">{children}</select>;
}
function Btn({ children, variant = "primary", className = "", ...props }) {
  const cls = variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : "";
  return (
    <button {...props} className={`${cls} rounded-xl px-4 py-2.5 text-sm inline-flex items-center justify-center gap-2 transition active:scale-[0.97] ${className}`}>
      {children}
    </button>
  );
}
function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className={`bg-surface border-line border rounded-t-3xl sm:rounded-3xl w-full ${wide ? "sm:max-w-lg" : "sm:max-w-md"} max-h-[92vh] overflow-y-auto scrollbar-none fade-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 divider sticky top-0 bg-surface z-10">
          <h3 className="f-display text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-white p-1"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
function StatCard({ icon: Icon, label, value, tone = "teal", sub }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-${tone}-dim`}>
          <Icon size={16} className={`text-${tone}`} />
        </div>
        <span className="text-xs text-muted">{label}</span>
      </div>
      <div className="f-mono text-xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  );
}
function EmptyState({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <Icon size={28} className="text-muted2 mb-3" />
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}
function Progress({ value, max, tone = "teal" }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const over = max > 0 && value > max;
  return (
    <div className="w-full h-2 rounded-full bg-surface3 overflow-hidden">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: over ? "var(--red)" : `var(--${tone})` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main App                                                             */
/* ------------------------------------------------------------------ */
export default function BoussoleApp() {
  const [state, setState] = useState(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [modal, setModal] = useState(null); // { type, payload }
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase.from("budget_state").select("data").eq("id", STATE_ROW_ID).single();
        if (!error && data && data.data && Object.keys(data.data).length) {
          const parsed = data.data;
          setState({ ...DEFAULT_STATE, ...parsed, settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) } });
        }
      } catch (e) { console.error("Chargement Supabase impossible :", e); }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setSaving(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await supabase.from("budget_state").upsert({ id: STATE_ROW_ID, data: state, updated_at: new Date().toISOString() });
      } catch (e) { console.error("Sauvegarde Supabase impossible :", e); }
      setSaving(false);
    }, 500);
    return () => clearTimeout(saveTimer.current);
  }, [state, loaded]);

  const showToast = (msg, tone = "teal") => { setToast({ msg, tone }); setTimeout(() => setToast(null), 2600); };

  /* ---------------- mutations ---------------- */
  const addIncome = (data) => {
    const income = { id: uid(), ...data };
    setState((s) => ({ ...s, incomes: [income, ...s.incomes] }));
    if (data.method === "cash" && data.destination && data.destination !== "garder") {
      const op = { id: uid(), date: data.date, amount: Number(data.amount),
        type: data.destination === "banque" ? "depot_banque" : "depense",
        category: data.destination === "depense" ? "Revenu dépensé" : undefined,
        note: "Lié au revenu en liquide" };
      setState((s) => ({ ...s, cashOps: [op, ...s.cashOps] }));
    }
    showToast("Revenu ajouté");
  };
  const updateIncome = (id, data) => setState((s) => ({ ...s, incomes: s.incomes.map((i) => (i.id === id ? { ...i, ...data } : i)) }));
  const deleteIncome = (id) => setState((s) => ({ ...s, incomes: s.incomes.filter((i) => i.id !== id) }));

  const addExpense = (data) => { setState((s) => ({ ...s, expenses: [{ id: uid(), ...data }, ...s.expenses] })); showToast("Dépense enregistrée", "red"); };
  const updateExpense = (id, data) => setState((s) => ({ ...s, expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...data } : e)) }));
  const deleteExpense = (id) => setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));

  const addCharge = (data) => { setState((s) => ({ ...s, charges: [{ id: uid(), paid: false, ...data }, ...s.charges] })); showToast("Charge ajoutée"); };
  const updateCharge = (id, data) => setState((s) => ({ ...s, charges: s.charges.map((c) => (c.id === id ? { ...c, ...data } : c)) }));
  const deleteCharge = (id) => setState((s) => ({ ...s, charges: s.charges.filter((c) => c.id !== id) }));
  const toggleCharge = (id) => setState((s) => ({ ...s, charges: s.charges.map((c) => (c.id === id ? { ...c, paid: !c.paid, paidDate: !c.paid ? todayISO() : undefined } : c)) }));

  const addTradingOp = (data) => { setState((s) => ({ ...s, tradingOps: [{ id: uid(), ...data }, ...s.tradingOps] })); showToast("Opération trading enregistrée", "blue"); };
  const deleteTradingOp = (id) => setState((s) => ({ ...s, tradingOps: s.tradingOps.filter((t) => t.id !== id) }));

  const addCashOp = (data) => { setState((s) => ({ ...s, cashOps: [{ id: uid(), ...data }, ...s.cashOps] })); showToast("Mouvement cash enregistré", "gold"); };
  const deleteCashOp = (id) => setState((s) => ({ ...s, cashOps: s.cashOps.filter((c) => c.id !== id) }));

  const updateSettings = (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const addCategory = (name) => { if (!name || state.categories.includes(name)) return; setState((s) => ({ ...s, categories: [...s.categories, name] })); };
  const removeCategory = (name) => setState((s) => ({ ...s, categories: s.categories.filter((c) => c !== name) }));
  const setBudget = (cat, amount) => setState((s) => ({ ...s, budgets: { ...s.budgets, [cat]: amount } }));

  /* ---------------- derived numbers (all-time balances) ---------------- */
  const sums = useMemo(() => {
    const S = (arr, pred, key = "amount") => arr.reduce((a, x) => (pred(x) ? a + Number(x[key] || 0) : a), 0);
    const compteBancaire =
      S(state.incomes, (i) => i.method === "compte")
      - S(state.expenses, (e) => e.method === "compte")
      - S(state.charges, (c) => c.paid)
      - S(state.cashOps, (c) => c.type === "retrait_banque")
      + S(state.cashOps, (c) => c.type === "depot_banque")
      - S(state.tradingOps, (t) => t.type === "depot")
      + S(state.tradingOps, (t) => t.type === "retrait");
    const cash =
      S(state.incomes, (i) => i.method === "cash")
      - S(state.expenses, (e) => e.method === "cash")
      + S(state.cashOps, (c) => c.type === "ajout")
      - S(state.cashOps, (c) => c.type === "depense")
      - S(state.cashOps, (c) => c.type === "depot_banque")
      + S(state.cashOps, (c) => c.type === "retrait_banque");
    const tradingDisponible =
      S(state.tradingOps, (t) => t.type === "depot")
      - S(state.tradingOps, (t) => t.type === "retrait")
      - S(state.tradingOps, (t) => t.type === "achat")
      + S(state.tradingOps, (t) => t.type === "vente")
      - S(state.expenses, (e) => e.method === "trading");
    const tradingInvesti = S(state.tradingOps, (t) => t.type === "achat") - S(state.tradingOps, (t) => t.type === "vente");
    const patrimoineTotal = compteBancaire + cash + tradingDisponible + tradingInvesti;
    return { compteBancaire, cash, tradingDisponible, tradingInvesti, patrimoineTotal };
  }, [state]);

  const monthData = useMemo(() => {
    const incomes = state.incomes.filter((i) => monthKey(i.date) === month);
    const expenses = state.expenses.filter((e) => monthKey(e.date) === month);
    const charges = state.charges.filter((c) => monthKey(c.date) === month);
    const totalIncomes = incomes.reduce((a, i) => a + Number(i.amount || 0), 0);
    const totalExpenses = expenses.reduce((a, e) => a + Number(e.amount || 0), 0);
    const totalCharges = charges.reduce((a, c) => a + Number(c.amount || 0), 0);
    const totalChargesPaid = charges.filter((c) => c.paid).reduce((a, c) => a + Number(c.amount || 0), 0);
    const resteAVivre = totalIncomes - totalCharges - totalExpenses;
    const byCat = {};
    expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount || 0); });
    const dim = daysInMonth(month);
    const today = new Date(); const isCurrentMonth = monthKey(todayISO()) === month;
    const elapsedDays = isCurrentMonth ? today.getDate() : dim;
    const dailyRate = elapsedDays > 0 ? totalExpenses / elapsedDays : 0;
    const projectedExpenses = dailyRate * dim;
    const projectedReste = totalIncomes - totalCharges - projectedExpenses;
    return { incomes, expenses, charges, totalIncomes, totalExpenses, totalCharges, totalChargesPaid, resteAVivre, byCat, projectedExpenses, projectedReste, dim, elapsedDays };
  }, [state, month]);

  const statusTone = monthData.resteAVivre >= state.settings.seuilOrange ? "green" : monthData.resteAVivre >= state.settings.seuilRouge ? "orange" : "red";
  const statusLabel = statusTone === "green" ? "Budget confortable" : statusTone === "orange" ? "Budget faible" : "Budget critique";

  const alerts = useMemo(() => {
    const list = [];
    if (sums.compteBancaire < state.settings.alertCompteMin) list.push({ msg: `Compte bancaire bas : ${eur(sums.compteBancaire)}`, tone: "red" });
    if (sums.cash < state.settings.alertCashMin) list.push({ msg: `Cash à la maison bas : ${eur(sums.cash)}`, tone: "orange" });
    if (sums.tradingDisponible < state.settings.alertTradingDispoMin) list.push({ msg: `Trading disponible faible : ${eur(sums.tradingDisponible)}`, tone: "blue" });
    if (monthData.resteAVivre < 0) list.push({ msg: `Budget du mois dépassé de ${eur(-monthData.resteAVivre)}`, tone: "red" });
    if (sums.cash >= state.settings.cashObjectif) list.push({ msg: "Objectif cash atteint 🎉", tone: "green" });
    Object.entries(state.budgets).forEach(([cat, max]) => {
      const spent = monthData.byCat[cat] || 0;
      if (max > 0 && spent > max) list.push({ msg: `Budget "${cat}" dépassé (${eur(spent)} / ${eur(max)})`, tone: "orange" });
    });
    return list;
  }, [sums, state, monthData]);

  /* ---------------- history (unified) ---------------- */
  const history = useMemo(() => {
    const items = [];
    state.incomes.forEach((i) => items.push({ id: i.id, kind: "revenu", date: i.date, label: i.category, amount: i.amount, sign: 1, detail: `Reçu · ${i.method === "compte" ? "Compte" : "Cash"}`, raw: i }));
    state.expenses.forEach((e) => items.push({ id: e.id, kind: "depense", date: e.date, label: e.description || e.category, amount: e.amount, sign: -1, detail: `${e.category} · ${e.method}`, raw: e }));
    state.charges.filter((c) => c.paid).forEach((c) => items.push({ id: c.id, kind: "charge", date: c.paidDate || c.date, label: c.name, amount: c.amount, sign: -1, detail: "Charge payée", raw: c }));
    state.tradingOps.forEach((t) => items.push({ id: t.id, kind: "trading", date: t.date, label: t.type === "achat" ? "Achat trading" : t.type === "vente" ? "Vente trading" : t.type === "depot" ? "Dépôt vers trading" : "Retrait du trading", amount: t.amount, sign: t.type === "vente" || t.type === "retrait" ? 1 : -1, detail: t.note || "Trading", raw: t }));
    state.cashOps.forEach((c) => items.push({ id: c.id, kind: "cash", date: c.date, label: c.type === "ajout" ? "Ajout de cash" : c.type === "retrait_banque" ? "Retrait au distributeur" : c.type === "depot_banque" ? "Dépôt en banque" : "Dépense cash", amount: c.amount, sign: c.type === "depense" || c.type === "depot_banque" ? -1 : 1, detail: c.note || "Cash", raw: c }));
    return items.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [state]);

  /* ---------------- upcoming charges (calendar) ---------------- */
  const upcoming = useMemo(() => state.charges.filter((c) => !c.paid).sort((a, b) => (a.date || "").localeCompare(b.date || "")), [state.charges]);

  /* ---------------- export / import ---------------- */
  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const sheet = (arr) => XLSX.utils.json_to_sheet(arr);
    XLSX.utils.book_append_sheet(wb, sheet(state.incomes), "Revenus");
    XLSX.utils.book_append_sheet(wb, sheet(state.expenses), "Depenses");
    XLSX.utils.book_append_sheet(wb, sheet(state.charges), "Charges");
    XLSX.utils.book_append_sheet(wb, sheet(state.tradingOps), "Trading");
    XLSX.utils.book_append_sheet(wb, sheet(state.cashOps), "Cash");
    XLSX.writeFile(wb, `boussole-budget-${todayISO()}.xlsx`);
    showToast("Export Excel généré");
  };
  const importExcel = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: "array" });
        const get = (name) => (wb.Sheets[name] ? XLSX.utils.sheet_to_json(wb.Sheets[name]) : []);
        setState((s) => ({
          ...s,
          incomes: get("Revenus").length ? get("Revenus") : s.incomes,
          expenses: get("Depenses").length ? get("Depenses") : s.expenses,
          charges: get("Charges").length ? get("Charges") : s.charges,
          tradingOps: get("Trading").length ? get("Trading") : s.tradingOps,
          cashOps: get("Cash").length ? get("Cash") : s.cashOps,
        }));
        showToast("Import réussi");
      } catch (err) { showToast("Échec de l'import — fichier invalide", "red"); }
    };
    reader.readAsArrayBuffer(file);
  };
  const exportPDF = () => window.print();

  if (!loaded) {
    return (
      <div className="bsl min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Compass size={30} className="text-teal animate-pulse" />
          <span className="text-sm text-muted">Chargement de Boussole…</span>
        </div>
      </div>
    );
  }

  const NAV = [
    { id: "dashboard", label: "Accueil", icon: LayoutGrid },
    { id: "revenus", label: "Revenus", icon: TrendingUp },
    { id: "charges", label: "Charges", icon: Receipt },
    { id: "depenses", label: "Dépenses", icon: ShoppingBag },
    { id: "trading", label: "Trading", icon: LineChartIcon },
    { id: "cash", label: "Cash", icon: Banknote },
    { id: "budgets", label: "Budgets", icon: Target },
    { id: "calendrier", label: "Calendrier", icon: CalendarIcon },
    { id: "historique", label: "Historique", icon: History },
    { id: "parametres", label: "Réglages", icon: SettingsIcon },
  ];

  return (
    <div className="bsl">
      <style>{THEME}</style>
      <input type="file" ref={fileInputRef} accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files[0] && importExcel(e.target.files[0])} />

      <div className="flex min-h-screen">
        {/* Sidebar (desktop) */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-line p-4 gap-1">
          <div className="flex items-center gap-2 px-2 py-3 mb-3">
            <Compass size={22} className="text-teal" />
            <span className="f-display font-semibold text-lg">Boussole</span>
          </div>
          {NAV.map((n) => (
            <button key={n.id} onClick={() => setTab(n.id)} className={`navitem rounded-xl px-3 py-2.5 text-sm flex items-center gap-2.5 ${tab === n.id ? "active" : ""}`}>
              <n.icon size={17} /> {n.label}
            </button>
          ))}
          <div className="mt-auto px-2 py-2 text-xs text-muted2 flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${saving ? "bg-orange" : "bg-green"}`} style={{ background: saving ? "var(--orange)" : "var(--green)" }} />
            {saving ? "Sauvegarde…" : "Synchronisé"}
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 pb-24 md:pb-8">
          {/* Mobile header */}
          <div className="md:hidden flex items-center justify-between px-4 pt-5 pb-2">
            <div className="flex items-center gap-2">
              <Compass size={20} className="text-teal" />
              <span className="f-display font-semibold">Boussole</span>
            </div>
            <span className={`w-1.5 h-1.5 rounded-full`} style={{ background: saving ? "var(--orange)" : "var(--green)" }} />
          </div>

          <div className="px-4 md:px-8 pt-4 md:pt-8 max-w-5xl mx-auto">
            {tab === "dashboard" && (
              <Dashboard
                month={month} setMonth={setMonth} sums={sums} monthData={monthData}
                statusTone={statusTone} statusLabel={statusLabel} alerts={alerts} settings={state.settings}
                openModal={setModal}
              />
            )}
            {tab === "revenus" && (
              <ListPage
                title="Revenus" icon={TrendingUp} tone="green"
                items={state.incomes.slice().sort((a, b) => b.date.localeCompare(a.date))}
                onAdd={() => setModal({ type: "income" })}
                renderItem={(i) => (
                  <RowItem key={i.id}
                    left={i.category} right={eur(i.amount)} rightTone="green"
                    sub={`${fmtDate(i.date)} · ${i.method === "compte" ? "Compte bancaire" : "Cash"}`}
                    onEdit={() => setModal({ type: "income", payload: i })}
                    onDelete={() => deleteIncome(i.id)}
                  />
                )}
              />
            )}
            {tab === "charges" && (
              <ChargesPage charges={state.charges} onAdd={() => setModal({ type: "charge" })}
                onEdit={(c) => setModal({ type: "charge", payload: c })}
                onToggle={toggleCharge} onDelete={deleteCharge} />
            )}
            {tab === "depenses" && (
              <DepensesPage expenses={state.expenses} categories={state.categories}
                onAdd={() => setModal({ type: "expense" })}
                onEdit={(e) => setModal({ type: "expense", payload: e })}
                onDelete={deleteExpense} />
            )}
            {tab === "trading" && (
              <TradingPage sums={sums} ops={state.tradingOps} onAdd={() => setModal({ type: "trading" })} onDelete={deleteTradingOp} />
            )}
            {tab === "cash" && (
              <CashPage sums={sums} ops={state.cashOps} settings={state.settings}
                onAdd={() => setModal({ type: "cash" })} onDelete={deleteCashOp} />
            )}
            {tab === "budgets" && (
              <BudgetsPage categories={state.categories} budgets={state.budgets} byCat={monthData.byCat}
                month={month} setMonth={setMonth} setBudget={setBudget} />
            )}
            {tab === "calendrier" && <CalendrierPage upcoming={upcoming} onToggle={toggleCharge} />}
            {tab === "historique" && (
              <HistoriquePage history={history} categories={state.categories}
                onEditItem={(item) => {
                  if (item.kind === "revenu") setModal({ type: "income", payload: item.raw });
                  else if (item.kind === "depense") setModal({ type: "expense", payload: item.raw });
                  else if (item.kind === "charge") setModal({ type: "charge", payload: item.raw });
                }}
                onDeleteItem={(item) => {
                  if (item.kind === "revenu") deleteIncome(item.id);
                  else if (item.kind === "depense") deleteExpense(item.id);
                  else if (item.kind === "charge") deleteCharge(item.id);
                  else if (item.kind === "trading") deleteTradingOp(item.id);
                  else if (item.kind === "cash") deleteCashOp(item.id);
                }}
              />
            )}
            {tab === "parametres" && (
              <ParametresPage settings={state.settings} updateSettings={updateSettings}
                categories={state.categories} addCategory={addCategory} removeCategory={removeCategory}
                onExportExcel={exportExcel} onExportPDF={exportPDF}
                onImportClick={() => fileInputRef.current?.click()} />
            )}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-line flex overflow-x-auto scrollbar-none z-40">
        {NAV.map((n) => (
          <button key={n.id} onClick={() => setTab(n.id)} className={`navitem-mobile flex flex-col items-center gap-1 py-2.5 px-3.5 min-w-[64px] text-[10px] shrink-0 ${tab === n.id ? "active" : "text-muted"}`}>
            <n.icon size={18} /> {n.label}
          </button>
        ))}
      </nav>

      {/* Floating add button */}
      <FabMenu onPick={(type) => setModal({ type })} />

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] card px-4 py-2.5 text-sm flex items-center gap-2 fade-in" style={{ borderColor: `var(--${toast.tone})` }}>
          <CheckCircle2 size={15} className={`text-${toast.tone}`} /> {toast.msg}
        </div>
      )}

      {/* Modals */}
      {modal?.type === "income" && (
        <IncomeModal payload={modal.payload} onClose={() => setModal(null)}
          onSave={(data) => { modal.payload ? updateIncome(modal.payload.id, data) : addIncome(data); setModal(null); }} />
      )}
      {modal?.type === "expense" && (
        <ExpenseModal payload={modal.payload} categories={state.categories} onClose={() => setModal(null)}
          onSave={(data) => { modal.payload ? updateExpense(modal.payload.id, data) : addExpense(data); setModal(null); }} />
      )}
      {modal?.type === "charge" && (
        <ChargeModal payload={modal.payload} onClose={() => setModal(null)}
          onSave={(data) => { modal.payload ? updateCharge(modal.payload.id, data) : addCharge(data); setModal(null); }} />
      )}
      {modal?.type === "trading" && (
        <TradingModal onClose={() => setModal(null)} onSave={(data) => { addTradingOp(data); setModal(null); }} />
      )}
      {modal?.type === "cash" && (
        <CashModal onClose={() => setModal(null)} onSave={(data) => { addCashOp(data); setModal(null); }} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Floating add menu                                                    */
/* ------------------------------------------------------------------ */
function FabMenu({ onPick }) {
  const [open, setOpen] = useState(false);
  const opts = [
    { type: "income", label: "Revenu", icon: TrendingUp, tone: "green" },
    { type: "expense", label: "Dépense", icon: ShoppingBag, tone: "red" },
    { type: "charge", label: "Charge", icon: Receipt, tone: "gold" },
    { type: "trading", label: "Trading", icon: LineChartIcon, tone: "blue" },
    { type: "cash", label: "Cash", icon: Banknote, tone: "gold" },
  ];
  return (
    <div className="fixed right-4 md:right-8 bottom-20 md:bottom-8 z-40 flex flex-col items-end gap-2">
      {open && opts.map((o, idx) => (
        <button key={o.type} onClick={() => { onPick(o.type); setOpen(false); }}
          className="card flex items-center gap-2 pl-3 pr-4 py-2.5 fade-in" style={{ animationDelay: `${idx * 30}ms` }}>
          <span className={`w-7 h-7 rounded-lg flex items-center justify-center bg-${o.tone}-dim`}><o.icon size={14} className={`text-${o.tone}`} /></span>
          <span className="text-sm">{o.label}</span>
        </button>
      ))}
      <button onClick={() => setOpen((v) => !v)} className="btn-primary w-14 h-14 rounded-full flex items-center justify-center shadow-lg">
        <Plus size={24} className={`transition-transform ${open ? "rotate-45" : ""}`} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */
function Dashboard({ month, setMonth, sums, monthData, statusTone, statusLabel, alerts, settings, openModal }) {
  const pieData = [
    { name: "Compte bancaire", value: Math.max(0, sums.compteBancaire), color: "var(--teal)" },
    { name: "Cash", value: Math.max(0, sums.cash), color: "var(--gold)" },
    { name: "Trading disponible", value: Math.max(0, sums.tradingDisponible), color: "var(--blue)" },
    { name: "Trading investi", value: Math.max(0, sums.tradingInvesti), color: "#8B6FE8" },
  ].filter((d) => d.value > 0);

  const catData = Object.entries(monthData.byCat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  const cashPct = Math.min(100, (sums.cash / (settings.cashObjectif || 1)) * 100);
  const circumference = 2 * Math.PI * 54;

  return (
    <div className="fade-in space-y-5">
      {/* Month switcher */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="f-display text-2xl font-semibold">Tableau de bord</h1>
          <p className="text-sm text-muted mt-0.5">Votre argent, sans calcul.</p>
        </div>
        <div className="flex items-center gap-1 card px-2 py-1.5">
          <button onClick={() => setMonth(shiftMonth(month, -1))} className="p-1.5 text-muted hover:text-white"><ChevronLeft size={16} /></button>
          <span className="text-sm f-mono px-1 capitalize w-28 text-center">{monthLabel(month)}</span>
          <button onClick={() => setMonth(shiftMonth(month, 1))} className="p-1.5 text-muted hover:text-white"><ChevronRight size={16} /></button>
        </div>
      </div>

      {/* Status ring + reste à vivre */}
      <div className="card p-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-32 h-32 shrink-0">
          <svg width="128" height="128" className="-rotate-90">
            <circle cx="64" cy="64" r="54" fill="none" stroke="var(--surface3)" strokeWidth="10" />
            <circle cx="64" cy="64" r="54" fill="none" stroke={`var(--${statusTone})`} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.min(1, Math.max(0.06, monthData.totalIncomes ? monthData.resteAVivre / monthData.totalIncomes : 0)))}
              className="ring-anim" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Compass size={18} className={`text-${statusTone} mb-1`} />
            <span className="text-[10px] text-muted text-center px-2">{statusLabel}</span>
          </div>
        </div>
        <div className="flex-1 w-full">
          <span className="text-xs text-muted">Reste à vivre — {monthLabel(month)}</span>
          <div className={`f-mono text-3xl font-semibold text-${statusTone}`}>{eur(monthData.resteAVivre)}</div>
          <div className="grid grid-cols-3 gap-3 mt-4 text-sm">
            <div><div className="text-muted text-xs">Revenus</div><div className="f-mono text-green">{eur(monthData.totalIncomes)}</div></div>
            <div><div className="text-muted text-xs">Charges</div><div className="f-mono text-gold">{eur(monthData.totalCharges)}</div></div>
            <div><div className="text-muted text-xs">Dépenses</div><div className="f-mono text-red">{eur(monthData.totalExpenses)}</div></div>
          </div>
        </div>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Landmark} label="Compte bancaire" value={eur(sums.compteBancaire)} tone="teal" />
        <StatCard icon={Banknote} label="Cash à la maison" value={eur(sums.cash)} tone="gold" />
        <StatCard icon={LineChartIcon} label="Trading disponible" value={eur(sums.tradingDisponible)} tone="blue" />
        <StatCard icon={Wallet} label="Patrimoine total" value={eur(sums.patrimoineTotal)} tone="green" />
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3"><AlertTriangle size={15} className="text-orange" /><span className="text-sm font-medium">Alertes</span></div>
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <div key={i} className={`text-sm px-3 py-2 rounded-lg bg-${a.tone}-dim text-${a.tone}`}>{a.msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-4">
          <span className="text-sm font-medium mb-2 block">Répartition du patrimoine</span>
          {pieData.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={3}>
                  {pieData.map((d, i) => <Cell key={i} fill={d.color} stroke="none" />)}
                </Pie>
                <Tooltip formatter={(v) => eur(v)} contentStyle={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyState icon={PiggyBank} text="Aucune donnée pour l'instant" />}
          <div className="flex flex-wrap gap-3 mt-2 justify-center">
            {pieData.map((d, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs text-muted"><span className="w-2 h-2 rounded-full" style={{ background: d.color }} />{d.name}</div>
            ))}
          </div>
        </div>
        <div className="card p-4">
          <span className="text-sm font-medium mb-2 block">Dépenses par catégorie — {monthLabel(month)}</span>
          {catData.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={catData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: "var(--muted)", fontSize: 11 }} width={80} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => eur(v)} contentStyle={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
                <Bar dataKey="value" fill="var(--teal)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState icon={ShoppingBag} text="Aucune dépense ce mois-ci" />}
        </div>
      </div>

      {/* Objectif cash + prévision */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3"><Target size={15} className="text-gold" /><span className="text-sm font-medium">Objectif cash</span></div>
          <Progress value={sums.cash} max={settings.cashObjectif} tone="gold" />
          <div className="flex justify-between mt-2 text-xs text-muted">
            <span>{eur(sums.cash)} / {eur(settings.cashObjectif)}</span>
            <span className={sums.cash >= settings.cashObjectif ? "text-green" : ""}>
              {sums.cash >= settings.cashObjectif ? "Objectif atteint 🎉" : `Encore ${eur(settings.cashObjectif - sums.cash)}`}
            </span>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3"><LineChartIcon size={15} className="text-teal" /><span className="text-sm font-medium">Prévision fin de mois</span></div>
          <div className={`f-mono text-xl font-semibold text-${monthData.projectedReste >= 0 ? "green" : "red"}`}>{eur(monthData.projectedReste)}</div>
          <p className="text-xs text-muted mt-1">Basé sur {eur(monthData.totalExpenses)} dépensés en {monthData.elapsedDays} jour(s), soit ~{eur(monthData.totalExpenses / Math.max(1, monthData.elapsedDays))}/jour.</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Generic list page (revenus)                                          */
/* ------------------------------------------------------------------ */
function ListPage({ title, icon: Icon, items, onAdd, renderItem }) {
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><Icon size={20} className="text-green" />{title}</h1>
        <Btn onClick={onAdd}><Plus size={16} /> Ajouter</Btn>
      </div>
      <div className="card">
        {items.length ? items.map(renderItem) : <EmptyState icon={Icon} text="Rien à afficher pour le moment." />}
      </div>
    </div>
  );
}
function RowItem({ left, sub, right, rightTone = "text", onEdit, onDelete }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 divider first:border-t-0" style={{ borderColor: "var(--border)" }}>
      <div className="min-w-0">
        <div className="text-sm font-medium truncate">{left}</div>
        <div className="text-xs text-muted truncate">{sub}</div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className={`f-mono text-sm text-${rightTone}`}>{right}</span>
        <button onClick={onEdit} className="text-muted2 hover:text-white p-1"><Pencil size={14} /></button>
        <button onClick={onDelete} className="text-muted2 hover:text-red p-1"><Trash2 size={14} /></button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Charges                                                              */
/* ------------------------------------------------------------------ */
function ChargesPage({ charges, onAdd, onEdit, onToggle, onDelete }) {
  const total = charges.reduce((a, c) => a + Number(c.amount || 0), 0);
  const sorted = charges.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><Receipt size={20} className="text-gold" />Charges obligatoires</h1>
        <Btn onClick={onAdd}><Plus size={16} /> Ajouter</Btn>
      </div>
      <div className="card p-4 flex items-center justify-between">
        <span className="text-sm text-muted">Total des charges</span>
        <span className="f-mono text-lg font-semibold text-gold">{eur(total)}</span>
      </div>
      <div className="card">
        {sorted.length ? sorted.map((c) => (
          <div key={c.id} className="flex items-center justify-between px-4 py-3 divider first:border-t-0" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => onToggle(c.id)} className={c.paid ? "text-green" : "text-muted2"}>
                {c.paid ? <CheckCircle2 size={20} /> : <Circle size={20} />}
              </button>
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${c.paid ? "line-through text-muted" : ""}`}>{c.name}</div>
                <div className="text-xs text-muted">{fmtDate(c.date)} {c.paid ? "· payé" : "· à payer"}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="f-mono text-sm text-gold">{eur(c.amount)}</span>
              <button onClick={() => onEdit(c)} className="text-muted2 hover:text-white p-1"><Pencil size={14} /></button>
              <button onClick={() => onDelete(c.id)} className="text-muted2 hover:text-red p-1"><Trash2 size={14} /></button>
            </div>
          </div>
        )) : <EmptyState icon={Receipt} text="Aucune charge enregistrée." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dépenses                                                             */
/* ------------------------------------------------------------------ */
function DepensesPage({ expenses, categories, onAdd, onEdit, onDelete }) {
  const [filter, setFilter] = useState("Toutes");
  const [q, setQ] = useState("");
  const filtered = expenses
    .filter((e) => filter === "Toutes" || e.category === filter)
    .filter((e) => !q || (e.description || "").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><ShoppingBag size={20} className="text-red" />Dépenses</h1>
        <Btn onClick={onAdd}><Plus size={16} /> Ajouter</Btn>
      </div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted2" />
          <TInput placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
        {["Toutes", ...categories].map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`chip px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 ${filter === c ? "active" : ""}`}>{c}</button>
        ))}
      </div>
      <div className="card">
        {filtered.length ? filtered.map((e) => (
          <RowItem key={e.id} left={e.description || e.category} sub={`${fmtDate(e.date)} · ${e.category} · ${e.method}`}
            right={`-${eur(e.amount)}`} rightTone="red" onEdit={() => onEdit(e)} onDelete={() => onDelete(e.id)} />
        )) : <EmptyState icon={ShoppingBag} text="Aucune dépense trouvée." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trading                                                              */
/* ------------------------------------------------------------------ */
function TradingPage({ sums, ops, onAdd, onDelete }) {
  const sorted = ops.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const labels = { achat: "Achat", vente: "Vente", depot: "Dépôt vers trading", retrait: "Retrait vers compte" };
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><LineChartIcon size={20} className="text-blue" />Trading</h1>
        <Btn onClick={onAdd}><Plus size={16} /> Ajouter</Btn>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={CircleDollarSign} label="Disponible (non investi)" value={eur(sums.tradingDisponible)} tone="blue" />
        <StatCard icon={TrendingUp} label="Total investi" value={eur(sums.tradingInvesti)} tone="green" />
      </div>
      <div className="card">
        {sorted.length ? sorted.map((t) => (
          <RowItem key={t.id} left={labels[t.type]} sub={`${fmtDate(t.date)}${t.note ? " · " + t.note : ""}`}
            right={eur(t.amount)} rightTone={t.type === "vente" || t.type === "retrait" ? "green" : "blue"} onEdit={() => {}} onDelete={() => onDelete(t.id)} />
        )) : <EmptyState icon={LineChartIcon} text="Aucune opération trading." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cash                                                                 */
/* ------------------------------------------------------------------ */
function CashPage({ sums, ops, settings, onAdd, onDelete }) {
  const sorted = ops.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const labels = { ajout: "Ajout de cash", retrait_banque: "Retrait au distributeur", depot_banque: "Dépôt en banque", depense: "Dépense cash" };
  const pct = Math.min(100, (sums.cash / (settings.cashObjectif || 1)) * 100);
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><Banknote size={20} className="text-gold" />Cash à la maison</h1>
        <Btn onClick={onAdd}><Plus size={16} /> Ajouter</Btn>
      </div>
      <div className="card p-5">
        <span className="text-xs text-muted">Cash disponible</span>
        <div className="f-mono text-3xl font-semibold text-gold mb-3">{eur(sums.cash)}</div>
        <Progress value={sums.cash} max={settings.cashObjectif} tone="gold" />
        <div className="flex justify-between mt-2 text-xs text-muted">
          <span>Objectif {eur(settings.cashObjectif)}</span>
          <span className={sums.cash >= settings.cashObjectif ? "text-green" : ""}>{sums.cash >= settings.cashObjectif ? "Objectif atteint" : `Encore ${eur(settings.cashObjectif - sums.cash)}`}</span>
        </div>
      </div>
      <div className="card">
        {sorted.length ? sorted.map((c) => (
          <RowItem key={c.id} left={labels[c.type]} sub={`${fmtDate(c.date)}${c.note ? " · " + c.note : ""}`}
            right={`${c.type === "depense" || c.type === "depot_banque" ? "-" : "+"}${eur(c.amount)}`}
            rightTone={c.type === "depense" || c.type === "depot_banque" ? "red" : "green"} onEdit={() => {}} onDelete={() => onDelete(c.id)} />
        )) : <EmptyState icon={Banknote} text="Aucun mouvement de cash." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Budgets par catégorie                                               */
/* ------------------------------------------------------------------ */
function BudgetsPage({ categories, budgets, byCat, month, setMonth, setBudget }) {
  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><Target size={20} className="text-teal" />Budgets par catégorie</h1>
        <div className="flex items-center gap-1 card px-2 py-1.5">
          <button onClick={() => setMonth(shiftMonth(month, -1))} className="p-1.5 text-muted hover:text-white"><ChevronLeft size={16} /></button>
          <span className="text-sm f-mono px-1 capitalize w-28 text-center">{monthLabel(month)}</span>
          <button onClick={() => setMonth(shiftMonth(month, 1))} className="p-1.5 text-muted hover:text-white"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="space-y-3">
        {categories.map((cat) => {
          const spent = byCat[cat] || 0;
          const max = budgets[cat] || 0;
          return (
            <div key={cat} className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{cat}</span>
                <div className="flex items-center gap-2">
                  <span className={`f-mono text-xs ${max > 0 && spent > max ? "text-red" : "text-muted"}`}>{eur(spent)}</span>
                  <span className="text-muted2 text-xs">/</span>
                  <input type="number" defaultValue={max || ""} placeholder="—" onBlur={(e) => setBudget(cat, Number(e.target.value) || 0)}
                    className="input w-20 rounded-lg px-2 py-1 text-xs f-mono text-right" />
                </div>
              </div>
              <Progress value={spent} max={max} tone={max > 0 && spent > max ? "red" : "teal"} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Calendrier                                                          */
/* ------------------------------------------------------------------ */
function CalendrierPage({ upcoming, onToggle }) {
  return (
    <div className="fade-in space-y-4">
      <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><CalendarIcon size={20} className="text-teal" />Paiements à venir</h1>
      <div className="card">
        {upcoming.length ? upcoming.map((c) => {
          const days = Math.ceil((new Date(c.date + "T00:00:00") - new Date(new Date().toDateString())) / 86400000);
          const soon = days <= 3;
          return (
            <div key={c.id} className="flex items-center justify-between px-4 py-3 divider first:border-t-0" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center gap-3">
                <button onClick={() => onToggle(c.id)} className="text-muted2 hover:text-green"><Circle size={20} /></button>
                <div>
                  <div className="text-sm font-medium">{c.name}</div>
                  <div className={`text-xs ${soon ? "text-orange" : "text-muted"}`}>{fmtDate(c.date)} {days >= 0 ? `· dans ${days} j` : `· en retard de ${-days} j`}</div>
                </div>
              </div>
              <span className="f-mono text-sm text-gold">{eur(c.amount)}</span>
            </div>
          );
        }) : <EmptyState icon={CalendarIcon} text="Aucun paiement en attente." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Historique                                                          */
/* ------------------------------------------------------------------ */
function HistoriquePage({ history, onEditItem, onDeleteItem }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("Tout");
  const kinds = { revenu: "Revenu", depense: "Dépense", charge: "Charge", trading: "Trading", cash: "Cash" };
  const filtered = history
    .filter((h) => kind === "Tout" || h.kind === kind)
    .filter((h) => !q || h.label.toLowerCase().includes(q.toLowerCase()) || h.detail.toLowerCase().includes(q.toLowerCase()));
  const toneFor = { revenu: "green", depense: "red", charge: "gold", trading: "blue", cash: "gold" };
  return (
    <div className="fade-in space-y-4">
      <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><History size={20} className="text-teal" />Historique</h1>
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted2" />
        <TInput placeholder="Rechercher une opération…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
      </div>
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
        {["Tout", "revenu", "depense", "charge", "trading", "cash"].map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`chip px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 ${kind === k ? "active" : ""}`}>{k === "Tout" ? "Tout" : kinds[k]}</button>
        ))}
      </div>
      <div className="card">
        {filtered.length ? filtered.map((h) => (
          <div key={h.kind + h.id} className="flex items-center justify-between px-4 py-3 divider first:border-t-0" style={{ borderColor: "var(--border)" }}>
            <div className="min-w-0 flex items-center gap-3">
              <span className={`text-[10px] px-2 py-0.5 rounded-full bg-${toneFor[h.kind]}-dim text-${toneFor[h.kind]} shrink-0`}>{kinds[h.kind]}</span>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{h.label}</div>
                <div className="text-xs text-muted truncate">{fmtDate(h.date)} · {h.detail}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className={`f-mono text-sm ${h.sign > 0 ? "text-green" : "text-red"}`}>{h.sign > 0 ? "+" : "-"}{eur(h.amount)}</span>
              {(h.kind === "revenu" || h.kind === "depense" || h.kind === "charge") && (
                <button onClick={() => onEditItem(h)} className="text-muted2 hover:text-white p-1"><Pencil size={14} /></button>
              )}
              <button onClick={() => onDeleteItem(h)} className="text-muted2 hover:text-red p-1"><Trash2 size={14} /></button>
            </div>
          </div>
        )) : <EmptyState icon={History} text="Aucune opération trouvée." />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Paramètres                                                           */
/* ------------------------------------------------------------------ */
function ParametresPage({ settings, updateSettings, categories, addCategory, removeCategory, onExportExcel, onExportPDF, onImportClick }) {
  const [newCat, setNewCat] = useState("");
  const num = (v) => (v === "" ? 0 : Number(v));
  return (
    <div className="fade-in space-y-5">
      <h1 className="f-display text-2xl font-semibold flex items-center gap-2"><SettingsIcon size={20} className="text-teal" />Réglages</h1>

      <div className="card p-4">
        <span className="text-sm font-medium mb-3 block">Seuils du budget mensuel (reste à vivre)</span>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Seuil orange (en dessous)">
            <TInput type="number" defaultValue={settings.seuilOrange} onBlur={(e) => updateSettings({ seuilOrange: num(e.target.value) })} />
          </Field>
          <Field label="Seuil rouge (en dessous)">
            <TInput type="number" defaultValue={settings.seuilRouge} onBlur={(e) => updateSettings({ seuilRouge: num(e.target.value) })} />
          </Field>
        </div>
      </div>

      <div className="card p-4">
        <span className="text-sm font-medium mb-3 block">Objectif & alertes</span>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Objectif cash (€)"><TInput type="number" defaultValue={settings.cashObjectif} onBlur={(e) => updateSettings({ cashObjectif: num(e.target.value) })} /></Field>
          <Field label="Alerte compte bancaire min (€)"><TInput type="number" defaultValue={settings.alertCompteMin} onBlur={(e) => updateSettings({ alertCompteMin: num(e.target.value) })} /></Field>
          <Field label="Alerte cash min (€)"><TInput type="number" defaultValue={settings.alertCashMin} onBlur={(e) => updateSettings({ alertCashMin: num(e.target.value) })} /></Field>
          <Field label="Alerte trading disponible min (€)"><TInput type="number" defaultValue={settings.alertTradingDispoMin} onBlur={(e) => updateSettings({ alertTradingDispoMin: num(e.target.value) })} /></Field>
        </div>
      </div>

      <div className="card p-4">
        <span className="text-sm font-medium mb-3 block">Catégories de dépenses</span>
        <div className="flex flex-wrap gap-2 mb-3">
          {categories.map((c) => (
            <span key={c} className="chip px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5">
              {c} <button onClick={() => removeCategory(c)} className="text-muted2 hover:text-red"><X size={12} /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <TInput placeholder="Nouvelle catégorie…" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <Btn onClick={() => { addCategory(newCat.trim()); setNewCat(""); }}><Plus size={16} /></Btn>
        </div>
      </div>

      <div className="card p-4">
        <span className="text-sm font-medium mb-3 block">Sauvegarde & export</span>
        <p className="text-xs text-muted mb-3">Toutes vos données sont enregistrées automatiquement. Vous pouvez exporter ou réimporter votre historique complet.</p>
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" onClick={onExportExcel}><Download size={15} /> Exporter en Excel</Btn>
          <Btn variant="ghost" onClick={onExportPDF}><Download size={15} /> Exporter en PDF</Btn>
          <Btn variant="ghost" onClick={onImportClick}><Upload size={15} /> Importer un fichier Excel</Btn>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modals: Income / Expense / Charge / Trading / Cash                  */
/* ------------------------------------------------------------------ */
function IncomeModal({ payload, onClose, onSave }) {
  const [date, setDate] = useState(payload?.date || todayISO());
  const [category, setCategory] = useState(payload?.category || "Salaire");
  const [amount, setAmount] = useState(payload?.amount || "");
  const [method, setMethod] = useState(payload?.method || "compte");
  const [destination, setDestination] = useState("garder");
  return (
    <Modal title={payload ? "Modifier le revenu" : "Nouveau revenu"} onClose={onClose}>
      <Field label="Date"><TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Catégorie"><TInput value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Salaire, prime, remboursement…" /></Field>
      <Field label="Montant (€)"><TInput type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label="Moyen de réception">
        <TSelect value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="compte">Compte bancaire</option>
          <option value="cash">Cash</option>
        </TSelect>
      </Field>
      {method === "cash" && !payload && (
        <Field label="Que faire de ce cash ?">
          <TSelect value={destination} onChange={(e) => setDestination(e.target.value)}>
            <option value="garder">Garder à la maison</option>
            <option value="banque">Déposer sur le compte bancaire</option>
            <option value="depense">Dépenser immédiatement</option>
          </TSelect>
        </Field>
      )}
      <Btn className="w-full mt-2" onClick={() => amount && category && onSave({ date, category, amount: Number(amount), method, destination })}>
        {payload ? "Enregistrer" : "Ajouter le revenu"}
      </Btn>
    </Modal>
  );
}

function ExpenseModal({ payload, categories, onClose, onSave }) {
  const [date, setDate] = useState(payload?.date || todayISO());
  const [description, setDescription] = useState(payload?.description || "");
  const [category, setCategory] = useState(payload?.category || categories[0]);
  const [amount, setAmount] = useState(payload?.amount || "");
  const [method, setMethod] = useState(payload?.method || "compte");
  const [note, setNote] = useState(payload?.note || "");
  return (
    <Modal title={payload ? "Modifier la dépense" : "Nouvelle dépense"} onClose={onClose}>
      <Field label="Date"><TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Description"><TInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex : Courses Carrefour" /></Field>
      <Field label="Catégorie">
        <TSelect value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </TSelect>
      </Field>
      <Field label="Montant (€)"><TInput type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label="Moyen de paiement">
        <TSelect value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="compte">Compte bancaire</option>
          <option value="cash">Cash</option>
          <option value="trading">Trading</option>
        </TSelect>
      </Field>
      <Field label="Note (justificatif, ticket…)"><TInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" /></Field>
      <Btn className="w-full mt-2" onClick={() => amount && onSave({ date, description, category, amount: Number(amount), method, note })}>
        {payload ? "Enregistrer" : "Ajouter la dépense"}
      </Btn>
    </Modal>
  );
}

function ChargeModal({ payload, onClose, onSave }) {
  const [name, setName] = useState(payload?.name || "");
  const [amount, setAmount] = useState(payload?.amount || "");
  const [date, setDate] = useState(payload?.date || todayISO());
  const [paid, setPaid] = useState(payload?.paid || false);
  return (
    <Modal title={payload ? "Modifier la charge" : "Nouvelle charge"} onClose={onClose}>
      <Field label="Nom"><TInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Loyer, téléphone, internet…" /></Field>
      <Field label="Montant (€)"><TInput type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label="Date d'échéance"><TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <label className="flex items-center gap-2 mb-3 text-sm">
        <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Déjà payée
      </label>
      <Btn className="w-full mt-2" onClick={() => name && amount && onSave({ name, amount: Number(amount), date, paid, paidDate: paid ? todayISO() : undefined })}>
        {payload ? "Enregistrer" : "Ajouter la charge"}
      </Btn>
    </Modal>
  );
}

function TradingModal({ onClose, onSave }) {
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState("achat");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <Modal title="Opération trading" onClose={onClose}>
      <Field label="Date"><TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Type d'opération">
        <TSelect value={type} onChange={(e) => setType(e.target.value)}>
          <option value="depot">Dépôt (compte → trading)</option>
          <option value="retrait">Retrait (trading → compte)</option>
          <option value="achat">Achat (investissement)</option>
          <option value="vente">Vente (désinvestissement)</option>
        </TSelect>
      </Field>
      <Field label="Montant (€)"><TInput type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label="Note"><TInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" /></Field>
      <Btn className="w-full mt-2" onClick={() => amount && onSave({ date, type, amount: Number(amount), note })}>Enregistrer</Btn>
    </Modal>
  );
}

function CashModal({ onClose, onSave }) {
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState("ajout");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <Modal title="Mouvement de cash" onClose={onClose}>
      <Field label="Date"><TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Type de mouvement">
        <TSelect value={type} onChange={(e) => setType(e.target.value)}>
          <option value="ajout">Ajouter du cash</option>
          <option value="retrait_banque">Retirer au distributeur (compte → cash)</option>
          <option value="depot_banque">Déposer sur le compte (cash → compte)</option>
          <option value="depense">Dépenser du cash</option>
        </TSelect>
      </Field>
      <Field label="Montant (€)"><TInput type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label="Note"><TInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" /></Field>
      <Btn className="w-full mt-2" onClick={() => amount && onSave({ date, type, amount: Number(amount), note })}>Enregistrer</Btn>
    </Modal>
  );
}
