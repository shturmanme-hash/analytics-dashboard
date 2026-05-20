"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

interface Totals { costs: number; leads: number; deals: number; revenue: number; deal_sum_oplaty: number; roi: number; }
interface Row { date: string; utm_source: string; utm_medium: string; utm_campaign: string; utm_content: string; utm_term: string; channel: string; costs: number; leads: number; deals: number; revenue: number; deal_sum_oplaty: number; }
interface Filters { utm_sources: string[]; utm_mediums: string[]; utm_campaigns: string[]; channels: string[]; deal_stages: string[]; deal_categories: string[]; lead_statuses: string[]; assigned_users: string[]; date_min: string; date_max: string; }
interface DashboardData { rows: Row[]; filters: Filters; totals: Totals; }

function fmt(n: number, d = 0): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(d);
}

function cur(n: number): string {
  return new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + " \u20BD";
}

function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 6, padding: "10px 14px", fontSize: 12, fontFamily: "var(--font-mono)", boxShadow: "var(--shadow-md)" }}>
      <div style={{ color: "var(--text-secondary)", marginBottom: 6 }}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color, marginBottom: 2 }}>{p.name}: {cur(p.value)}</div>
      ))}
    </div>
  );
}

function Kpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: "18px 20px", position: "relative", overflow: "hidden", boxShadow: "var(--shadow-sm)" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: `linear-gradient(90deg, ${color}, transparent)` }} />
      <div style={{ fontSize: 11, fontWeight: 500, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "var(--font-mono)", marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color, letterSpacing: "-0.03em", lineHeight: 1 }}>{value}</div>
    </div>
  );
}

const S: Record<string, React.CSSProperties> = {
  app: { minHeight: "100vh", padding: "24px", maxWidth: "1400px", margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28, flexWrap: "wrap" as const, gap: 16 },
  title: { fontSize: 26, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)" },
  subtitle: { fontSize: 13, color: "var(--text-secondary)", fontFamily: "var(--font-mono)", marginTop: 4 },
  filtersBar: { display: "flex", gap: 10, flexWrap: "wrap" as const, marginBottom: 24, padding: 16, background: "var(--bg-card)", borderRadius: "var(--radius)", border: "1px solid var(--border)", boxShadow: "var(--shadow-sm)" },
  select: { padding: "8px 12px", background: "var(--bg-primary)", border: "1px solid var(--border)", borderRadius: 6, color: "var(--text-primary)", fontSize: 12, fontFamily: "var(--font-sans)", cursor: "pointer", minWidth: 140, outline: "none" },
  dateInput: { padding: "8px 12px", background: "var(--bg-primary)", border: "1px solid var(--border)", borderRadius: 6, color: "var(--text-primary)", fontSize: 12, fontFamily: "var(--font-mono)", outline: "none", cursor: "pointer" },
  kpiGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 24 },
  chartGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 },
  chartCard: { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 20, boxShadow: "var(--shadow-sm)" },
  chartTitle: { fontSize: 12, color: "var(--text-secondary)", fontFamily: "var(--font-mono)", marginBottom: 16 },
  tableWrap: { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius)", overflow: "hidden", boxShadow: "var(--shadow-sm)" },
  tableHeader: { padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" },
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 12 },
  th: { padding: "10px 14px", textAlign: "left" as const, fontWeight: 500, color: "var(--text-muted)", fontSize: 10, textTransform: "uppercase" as const, letterSpacing: "0.06em", borderBottom: "1px solid var(--border)", background: "var(--bg-tertiary)", fontFamily: "var(--font-mono)", cursor: "pointer", userSelect: "none" as const, whiteSpace: "nowrap" as const },
  td: { padding: "10px 14px", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" as const, fontFamily: "var(--font-mono)", fontSize: 12 },
  tdNum: { textAlign: "right" as const },
  loading: { display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontSize: 14, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" },
  error: { background: "var(--red-bg)", border: "1px solid rgba(220,38,38,0.15)", borderRadius: "var(--radius)", padding: 20, color: "var(--red)", fontFamily: "var(--font-mono)", fontSize: 13 },
  applyBtn: { padding: "8px 20px", background: "var(--accent)", border: "none", borderRadius: 6, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-sans)" },
  resetBtn: { padding: "8px 14px", background: "transparent", border: "1px solid var(--border)", borderRadius: 6, color: "var(--text-secondary)", fontSize: 12, cursor: "pointer", fontFamily: "var(--font-sans)" },
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [channel, setChannel] = useState("");
  const [dealStage, setDealStage] = useState("");
  const [dealCategory, setDealCategory] = useState("");
  const [leadStatus, setLeadStatus] = useState("");
  const [assigned, setAssigned] = useState("");
  const [sortField, setSortField] = useState<keyof Row>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const p = new URLSearchParams();
    if (dateFrom) p.set("date_from", dateFrom);
    if (dateTo) p.set("date_to", dateTo);
    if (utmSource) p.set("utm_source", utmSource);
    if (utmMedium) p.set("utm_medium", utmMedium);
    if (utmCampaign) p.set("utm_campaign", utmCampaign);
    if (channel) p.set("channel", channel);
    if (dealStage) p.set("deal_stage", dealStage);
    if (dealCategory) p.set("deal_category", dealCategory);
    if (leadStatus) p.set("lead_status", leadStatus);
    if (assigned) p.set("assigned", assigned);
    const tk = new URLSearchParams(window.location.search).get("token");
    if (tk) p.set("token", tk);
    try {
      const r = await fetch(`/api/analytics?${p}`);
      if (!r.ok) { const e = await r.json(); throw new Error(e.error || `HTTP ${r.status}`); }
      setData(await r.json());
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }, [dateFrom, dateTo, utmSource, utmMedium, utmCampaign, channel, dealStage, dealCategory, leadStatus, assigned]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const reset = () => {
    setDateFrom(""); setDateTo(""); setUtmSource(""); setUtmMedium("");
    setUtmCampaign(""); setChannel(""); setDealStage(""); setDealCategory("");
    setLeadStatus(""); setAssigned("");
  };

  const handleSort = (f: keyof Row) => {
    if (sortField === f) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(f); setSortDir("desc"); }
  };

  const sorted = data ? [...data.rows].sort((a, b) => {
    const va = a[sortField], vb = b[sortField];
    const c = typeof va === "number" ? (va as number) - (vb as number) : String(va).localeCompare(String(vb));
    return sortDir === "asc" ? c : -c;
  }) : [];

  const daily = data ? Object.values(
    data.rows.reduce((acc, r) => {
      if (!acc[r.date]) acc[r.date] = { date: r.date, costs: 0, revenue: 0, leads: 0, deals: 0 };
      acc[r.date].costs += r.costs;
      acc[r.date].revenue += r.revenue;
      acc[r.date].leads += r.leads;
      acc[r.date].deals += r.deals;
      return acc;
    }, {} as Record<string, any>)
  ).sort((a: any, b: any) => a.date.localeCompare(b.date)) : [];

  const camps = data ? Object.values(
    data.rows.reduce((acc, r) => {
      if (!acc[r.utm_campaign]) acc[r.utm_campaign] = { campaign: r.utm_campaign, costs: 0, leads: 0 };
      acc[r.utm_campaign].costs += r.costs;
      acc[r.utm_campaign].leads += r.leads;
      return acc;
    }, {} as Record<string, any>)
  ).sort((a: any, b: any) => b.costs - a.costs).slice(0, 10) : [];

  if (loading && !data) return <div style={S.loading}><span>Загрузка данных из BigQuery...</span></div>;
  if (error && !data) return <div style={{ ...S.app, paddingTop: 60 }}><div style={S.error}><strong>Ошибка подключения</strong><br />{error}</div></div>;
  if (!data) return null;
  const t = data.totals;

  return (
    <div style={S.app}>
      <header style={S.header}>
        <div>
          <div style={S.title}>Сквозная аналитика</div>
          <div style={S.subtitle}>{data.filters.date_min} &rarr; {data.filters.date_max} &middot; {data.rows.length} строк</div>
        </div>
        {loading && <span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>обновление...</span>}
      </header>

      <div style={S.filtersBar}>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>с</span>
          <input type="date" style={S.dateInput} value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>по</span>
          <input type="date" style={S.dateInput} value={dateTo} onChange={e => setDateTo(e.target.value)} />
        </div>
        <select style={S.select} value={utmSource} onChange={e => setUtmSource(e.target.value)}>
          <option value="">Все источники</option>
          {data.filters.utm_sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={utmMedium} onChange={e => setUtmMedium(e.target.value)}>
          <option value="">Все medium</option>
          {data.filters.utm_mediums.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={utmCampaign} onChange={e => setUtmCampaign(e.target.value)}>
          <option value="">Все кампании</option>
          {data.filters.utm_campaigns.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={channel} onChange={e => setChannel(e.target.value)}>
          <option value="">Все каналы</option>
          {data.filters.channels.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={dealStage} onChange={e => setDealStage(e.target.value)}>
          <option value="">Все стадии сделок</option>
          {data.filters.deal_stages.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={dealCategory} onChange={e => setDealCategory(e.target.value)}>
          <option value="">Все воронки</option>
          {data.filters.deal_categories.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={leadStatus} onChange={e => setLeadStatus(e.target.value)}>
          <option value="">Все статусы лидов</option>
          {data.filters.lead_statuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select style={S.select} value={assigned} onChange={e => setAssigned(e.target.value)}>
          <option value="">Все менеджеры</option>
          {data.filters.assigned_users.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <button style={S.applyBtn} onClick={fetchData}>Применить</button>
        <button style={S.resetBtn} onClick={reset}>Сброс</button>
      </div>

      <div style={S.kpiGrid}>
        <Kpi label="Расходы" value={cur(t.costs)} color="var(--amber)" />
        <Kpi label="Лиды" value={fmt(t.leads)} color="var(--blue)" />
        <Kpi label="Сделки" value={fmt(t.deals)} color="var(--green)" />
        <Kpi label="Бюджет сделок" value={cur(t.revenue)} color="var(--accent)" />
        <Kpi label="Оплаты 1С" value={cur(t.deal_sum_oplaty)} color="var(--green)" />
        <Kpi label="CPL" value={t.leads > 0 ? cur(t.costs / t.leads) : "\u2014"} color="var(--text-secondary)" />
        <Kpi label="CPD" value={t.deals > 0 ? cur(t.costs / t.deals) : "\u2014"} color="var(--text-secondary)" />
        <Kpi label="ROI" value={`${t.roi.toFixed(0)}%`} color={t.roi >= 0 ? "var(--green)" : "var(--red)"} />
      </div>

      <div style={S.chartGrid}>
        <div style={S.chartCard}>
          <div style={S.chartTitle}>Расходы и бюджет сделок по дням</div>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--amber)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="var(--amber)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--green)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="var(--green)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} tickFormatter={(v: string) => v.slice(5)} stroke="var(--border)" />
              <YAxis tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} tickFormatter={(v: number) => fmt(v)} stroke="var(--border)" />
              <Tooltip content={<ChartTip />} />
              <Area type="monotone" dataKey="costs" name="Расходы" stroke="var(--amber)" fill="url(#gC)" strokeWidth={2} />
              <Area type="monotone" dataKey="revenue" name="Бюджет сделок" stroke="var(--green)" fill="url(#gR)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div style={S.chartCard}>
          <div style={S.chartTitle}>Топ-10 кампаний по расходам</div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={camps} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} tickFormatter={(v: number) => fmt(v)} stroke="var(--border)" />
              <YAxis type="category" dataKey="campaign" width={120} tick={{ fontSize: 10, fill: "var(--text-secondary)", fontFamily: "var(--font-mono)" }} stroke="var(--border)" />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="costs" name="Расходы" radius={[0, 4, 4, 0]}>
                {camps.map((_: any, i: number) => (
                  <Cell key={i} fill={i === 0 ? "var(--accent)" : "var(--border)"} stroke={i === 0 ? "var(--accent)" : "var(--border)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={S.tableWrap}>
        <div style={S.tableHeader}>
          <span style={{ fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>Детализация</span>
          <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>{sorted.length} строк</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                {([
                  ["date", "Дата"], ["utm_source", "Source"], ["utm_medium", "Medium"],
                  ["utm_campaign", "Campaign"], ["channel", "Канал"], ["costs", "Расходы"],
                  ["leads", "Лиды"], ["deals", "Сделки"], ["revenue", "Бюджет"], ["deal_sum_oplaty", "Оплаты 1С"],
                ] as [keyof Row, string][]).map(([f, l]) => (
                  <th key={f} style={{ ...S.th, ...(typeof sorted[0]?.[f] === "number" ? S.tdNum : {}) }} onClick={() => handleSort(f)}>
                    {l}{sortField === f && (sortDir === "asc" ? " \u2191" : " \u2193")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, 100).map((r, i) => (
                <tr key={i}
                  style={{ background: i % 2 === 0 ? "transparent" : "var(--bg-tertiary)" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-hover)")}
                  onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "var(--bg-tertiary)")}
                >
                  <td style={S.td}>{r.date}</td>
                  <td style={S.td}>{r.utm_source}</td>
                  <td style={S.td}>{r.utm_medium}</td>
                  <td style={S.td}>{r.utm_campaign}</td>
                  <td style={S.td}>{r.channel}</td>
                  <td style={{ ...S.td, ...S.tdNum, color: "var(--amber)" }}>{cur(r.costs)}</td>
                  <td style={{ ...S.td, ...S.tdNum, color: "var(--blue)" }}>{r.leads}</td>
                  <td style={{ ...S.td, ...S.tdNum, color: "var(--green)" }}>{r.deals}</td>
                  <td style={{ ...S.td, ...S.tdNum }}>{r.revenue > 0 ? cur(r.revenue) : "\u2014"}</td>
                  <td style={{ ...S.td, ...S.tdNum, color: r.deal_sum_oplaty > 0 ? "var(--green)" : "var(--text-muted)" }}>
                    {r.deal_sum_oplaty > 0 ? cur(r.deal_sum_oplaty) : "\u2014"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 24, padding: 16, textAlign: "center", fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
        BigQuery &rarr; Next.js &rarr; Vercel &middot; Cache 5 min
      </div>
    </div>
  );
}
