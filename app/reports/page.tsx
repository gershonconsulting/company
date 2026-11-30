"use client";

import { useMemo, useState } from "react";
import {
  FileBarChart, TrendingUp, TrendingDown, Trophy, Trash2, PlusCircle, Printer, Download,
  Copy, Check, Flame, Snowflake, Target, ExternalLink, Percent, CalendarDays,
} from "lucide-react";
import {
  useAnalytics, LoadingShim, ErrorShim, KpiTile, fmtMonth, MonthlyTrend, PipelineAnalytics,
} from "@/components/analytics-shared";

type Persona = "ceo" | "vp_sales" | "ops";

const streakUrl = (key: string) => `https://www.streak.com/a/boxes/${key}`;

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Fraction of the current month already elapsed (1 for past months). */
function monthProgress(month: string): number {
  if (month !== currentMonthKey()) return 1;
  const d = new Date();
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.min(1, d.getDate() / days);
}

function countAt(series: MonthlyTrend[], month: string): number {
  return series.find((d) => d.month === month)?.count ?? 0;
}

function prevMonth(months: string[], month: string): string | null {
  const i = months.indexOf(month);
  return i > 0 ? months[i - 1] : null;
}

/** Average of the 3 months before `month` (baseline). */
function baseline(series: MonthlyTrend[], month: string): number {
  const i = series.findIndex((d) => d.month === month);
  const prior = series.slice(Math.max(0, i - 3), Math.max(0, i));
  if (prior.length === 0) return 0;
  return prior.reduce((s, d) => s + d.count, 0) / prior.length;
}

function sumWindow(series: MonthlyTrend[], month: string, n: number): number {
  const i = series.findIndex((d) => d.month === month);
  return series.slice(Math.max(0, i - n + 1), i + 1).reduce((s, d) => s + d.count, 0);
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function DeltaBadge({ now, prev, label = "vs prev. month", invert = false }: { now: number; prev: number; label?: string; invert?: boolean }) {
  const delta = Math.round(now - prev);
  if (delta === 0) return <span className="text-gray-500 font-medium text-sm">flat {label}</span>;
  const good = invert ? delta < 0 : delta > 0;
  const cls = good ? "text-emerald-600" : "text-red-600";
  return (
    <span className={`${cls} font-semibold text-sm flex items-center gap-1`}>
      {delta > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
      {delta > 0 ? "+" : ""}{delta} {label}
    </span>
  );
}

function MonthlyBar({
  series, color, selected, onSelect,
}: { series: MonthlyTrend[]; color: string; selected?: string; onSelect?: (m: string) => void }) {
  const max = Math.max(1, ...series.map((d) => d.count));
  const avg = series.length ? series.reduce((s, d) => s + d.count, 0) / series.length : 0;
  return (
    <div className="relative">
      <div className="flex items-end gap-1 h-40">
        {series.map((d) => {
          const isSel = d.month === selected;
          return (
            <button
              type="button"
              key={d.month}
              onClick={() => onSelect?.(d.month)}
              title={`${fmtMonth(d.month)}: ${d.count}`}
              className="flex-1 flex flex-col items-center gap-1 min-w-0 h-full group print:pointer-events-none"
            >
              <div className={`text-[10px] tabular-nums shrink-0 ${isSel ? "text-gray-900 font-extrabold" : "text-gray-600 font-semibold"}`} style={{ visibility: d.count > 0 ? "visible" : "hidden" }}>{d.count}</div>
              <div className={`flex-1 w-full rounded-t-md relative min-h-0 ${isSel ? "bg-gray-200 ring-2 ring-offset-1 ring-gray-400" : "bg-gray-100"}`}>
                <div
                  className="absolute bottom-0 left-0 right-0 rounded-t-md transition-all group-hover:opacity-80"
                  style={{ height: `${(d.count / max) * 100}%`, backgroundColor: color, opacity: selected && !isSel ? 0.55 : 1 }}
                />
              </div>
              <div className={`text-[10px] truncate w-full text-center shrink-0 ${isSel ? "text-gray-900 font-bold" : "text-gray-400"}`}>{fmtMonth(d.month)}</div>
            </button>
          );
        })}
      </div>
      {avg > 0 && (
        <div
          className="absolute left-0 right-0 border-t border-dashed border-gray-400 pointer-events-none"
          style={{ bottom: `calc(${(avg / max) * (100 - 22)}% + 18px)` }}
        >
          <span className="absolute right-0 -top-4 text-[10px] text-gray-500 bg-white/80 px-1">avg {avg.toFixed(1)}</span>
        </div>
      )}
    </div>
  );
}

function Card({ title, sub, children, className = "" }: { title: string; sub?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl shadow p-5 break-inside-avoid ${className}`}>
      <h3 className="text-sm font-bold text-gray-700">{title}</h3>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function LeadTable({ rows, empty }: { rows: { key: string; name: string; stage: string; days: number; tag?: string }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-gray-400">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
        <tr><th className="text-left py-2 font-bold">Lead</th><th className="text-left py-2 font-bold">Stage</th><th className="text-right py-2 font-bold">Days idle</th></tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map((r) => (
          <tr key={r.key} className="hover:bg-gray-50">
            <td className="py-2">
              <a href={streakUrl(r.key)} target="_blank" rel="noreferrer" className="text-gray-800 font-medium hover:text-[color:var(--brand)] inline-flex items-center gap-1">
                {r.name} <ExternalLink size={11} className="opacity-40 print:hidden" />
              </a>
              {r.tag && <span className="ml-2 text-[10px] font-bold uppercase text-[color:var(--brand)]">{r.tag}</span>}
            </td>
            <td className="py-2 text-gray-500">{r.stage}</td>
            <td className={`py-2 text-right tabular-nums ${r.days > 30 ? "text-red-600 font-semibold" : ""}`}>{r.days}d</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function buildRows(data: PipelineAnalytics) {
  return data.monthlyAllIntake.map((row) => {
    const m = row.month;
    const newAll = row.count;
    const newHi = countAt(data.monthlyHighIntake, m);
    const reached = countAt(data.monthlyReachedClosing, m);
    const rem = countAt(data.monthlyRemoved, m);
    return { month: m, newAll, newHi, reached, rem, net: newAll - rem, conv: pct(reached, newAll) };
  });
}

function downloadCsv(data: PipelineAnalytics) {
  const lines = ["Month,New Leads,New High Priority,Reached Closing,Removed,Net Change,Closing/New %"];
  for (const r of buildRows(data)) lines.push([r.month, r.newAll, r.newHi, r.reached, r.rem, r.net, r.conv].join(","));
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `company-pipeline-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ReportsPage() {
  const [persona, setPersona] = useState<Persona>("ceo");
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { data, error, loading } = useAnalytics();

  const months = useMemo(() => data?.monthlyAllIntake.map((d) => d.month) ?? [], [data]);

  // Default to the last COMPLETE month, so we never compare a half-month against a full one.
  const defaultMonth = useMemo(() => {
    if (months.length === 0) return null;
    const last = months[months.length - 1];
    if (last === currentMonthKey() && monthProgress(last) < 0.9 && months.length > 1) return months[months.length - 2];
    return last;
  }, [months]);
  const month = pickedMonth && months.includes(pickedMonth) ? pickedMonth : defaultMonth;

  const tabs: { key: Persona; label: string; icon: string }[] = [
    { key: "ceo",      label: "CEO — Pipeline Overview", icon: "👔" },
    { key: "vp_sales", label: "VP Sales — Movement",     icon: "📣" },
    { key: "ops",      label: "Ops — Hygiene",           icon: "🧹" },
  ];

  const m = useMemo(() => {
    if (!data || !month) return null;
    const prev = prevMonth(months, month);
    const progress = monthProgress(month);
    const partial = progress < 1;
    const get = (s: MonthlyTrend[]) => countAt(s, month);
    const getPrev = (s: MonthlyTrend[]) => (prev ? countAt(s, prev) : 0);
    const newAll = get(data.monthlyAllIntake);
    const newHi = get(data.monthlyHighIntake);
    const reached = get(data.monthlyReachedClosing);
    const removed = get(data.monthlyRemoved);
    return {
      prev, partial, progress,
      newAll, newHi, reached, removed,
      prevNewAll: getPrev(data.monthlyAllIntake),
      prevNewHi: getPrev(data.monthlyHighIntake),
      prevReached: getPrev(data.monthlyReachedClosing),
      prevRemoved: getPrev(data.monthlyRemoved),
      baseNew: baseline(data.monthlyAllIntake, month),
      baseReached: baseline(data.monthlyReachedClosing, month),
      net: newAll - removed,
      conv: pct(reached, newAll),
      hiShare: pct(newHi, newAll),
      projectedNew: partial && progress > 0 ? Math.round(newAll / progress) : newAll,
    };
  }, [data, month, months]);

  const label = month ? fmtMonth(month) : "this month";

  const summaryText = useMemo(() => {
    if (!data || !m) return "";
    const lines = [
      `Company pipeline report — ${label}${m.partial ? " (month to date)" : ""}`,
      `• New leads: ${m.newAll} (${m.newHi} High Priority) — prev. month ${m.prevNewAll}, 3-mo avg ${m.baseNew.toFixed(1)}`,
      `• Reached closing: ${m.reached} — prev. month ${m.prevReached}`,
      `• Removed / recycled: ${m.removed}`,
      `• Net pipeline change: ${m.net >= 0 ? "+" : ""}${m.net} · Active pipeline: ${data.totalLeads}`,
      `• Hot leads to push: ${data.hotLeads.length} · Stale leads (> ${data.staleThresholdDays}d): ${data.staleLeadsTotal}`,
    ];
    return lines.join("\n");
  }, [data, m, label]);

  const copySummary = async () => {
    try { await navigator.clipboard.writeText(summaryText); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  const btn = "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-gray-200 bg-white text-gray-700 hover:border-[color:var(--brand)] hover:text-[color:var(--brand)] transition-colors";

  return (
    <main className="min-h-screen p-6 md:p-10 print:p-0">
      <div className="mb-6 flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <FileBarChart size={24} className="text-[color:var(--brand)]" />
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Monthly Reports</h1>
            <p className="text-sm text-gray-500 mt-1">
              How the pipeline moved in <strong className="text-gray-700">{label}</strong>
              {m?.partial ? " (month to date)" : ""} — and what to do about it.
            </p>
          </div>
        </div>
        {data && (
          <div className="flex items-center gap-2 flex-wrap print:hidden">
            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
              <CalendarDays size={14} />
              <select
                value={month ?? ""}
                onChange={(e) => setPickedMonth(e.target.value)}
                className="border border-gray-200 rounded-full px-3 py-1.5 bg-white text-gray-800 font-bold"
              >
                {[...months].reverse().map((mo) => (
                  <option key={mo} value={mo}>{fmtMonth(mo)}{mo === currentMonthKey() ? " (in progress)" : ""}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={copySummary} className={btn}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy summary"}
            </button>
            <button type="button" onClick={() => downloadCsv(data)} className={btn}><Download size={14} /> CSV</button>
            <button type="button" onClick={() => window.print()} className={btn}><Printer size={14} /> Print / PDF</button>
          </div>
        )}
      </div>

      {/* Persona tabs */}
      <div className="flex gap-2 flex-wrap mb-6 print:hidden">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setPersona(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-colors border ${
              persona === t.key
                ? "bg-[color:var(--brand)] text-white border-[color:var(--brand)] shadow-sm"
                : "bg-white text-gray-700 border-gray-200 hover:border-[color:var(--brand)] hover:text-[color:var(--brand)]"
            }`}
          >
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <LoadingShim label="Building report…" />}
      {error   && <ErrorShim message={error} />}

      {data && m && month && (() => {
        const select = (mo: string) => setPickedMonth(mo);
        const partialNote = m.partial && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-2">
            {label} is still in progress ({Math.round(m.progress * 100)}% of the month elapsed). At this pace it will end around{" "}
            <strong>{m.projectedNew}</strong> new leads. Comparisons below are not final.
          </div>
        );

        if (persona === "ceo") {
          const stages = [...data.funnel].filter((s) => !s.isRemoved).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          const maxStage = Math.max(1, ...stages.map((s) => s.count));
          const rows = buildRows(data);
          return (
            <div className="flex flex-col gap-6">
              {partialNote}

              {/* Narrative */}
              <div className="bg-white rounded-xl shadow p-5 border-l-4 border-[color:var(--brand)] break-inside-avoid">
                <h3 className="text-sm font-bold text-gray-700 mb-3">What happened in {label}</h3>
                <p className="text-base text-gray-800 leading-relaxed">
                  We added <strong className="text-[color:var(--brand)]">{m.newAll}</strong> new leads
                  {" "}({m.newAll >= m.baseNew ? "above" : "below"} the 3-month average of {m.baseNew.toFixed(1)});
                  {" "}<strong>{m.newHi}</strong> of them ({m.hiShare}%) were High Priority.
                  {" "}<strong className="text-emerald-700">{m.reached}</strong> leads moved into closing stages
                  {m.newAll > 0 && <> — a <strong>{m.conv}%</strong> closing-to-intake ratio</>}
                  , and we retired <strong className="text-amber-700">{m.removed}</strong> dead leads.
                  {" "}Net pipeline change: <strong className={m.net >= 0 ? "text-emerald-700" : "text-red-700"}>{m.net >= 0 ? "+" : ""}{m.net}</strong>.
                  {" "}Active pipeline today: <strong>{data.totalLeads}</strong> leads.
                </p>
              </div>

              {/* KPI tiles */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <KpiTile label="New Leads" value={m.newAll} accent="brand" icon={<PlusCircle size={16} className="text-[color:var(--brand)]" />} sub={<DeltaBadge now={m.newAll} prev={m.prevNewAll} />} />
                <KpiTile label="New High Priority" value={m.newHi} accent="red" icon={<Flame size={16} className="text-red-500" />} sub={<DeltaBadge now={m.newHi} prev={m.prevNewHi} />} />
                <KpiTile label="Reached Closing" value={m.reached} accent="green" icon={<Trophy size={16} className="text-emerald-500" />} sub={<DeltaBadge now={m.reached} prev={m.prevReached} />} />
                <KpiTile label="Removed / Recycled" value={m.removed} accent="yellow" icon={<Trash2 size={16} className="text-amber-500" />} sub={<DeltaBadge now={m.removed} prev={m.prevRemoved} invert />} />
                <KpiTile label="Closing / New" value={`${m.conv}%`} accent="purple" icon={<Percent size={16} className="text-purple-500" />} sub={<span className="text-xs text-gray-500">leads reaching closing per new lead</span>} />
              </div>

              {/* Focus for next month */}
              <FocusCard data={data} />

              {/* 12-month bars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card title="New leads / month" sub={`Last ${data.monthlyAllIntake.length} months · click a bar to report on that month`}>
                  <MonthlyBar series={data.monthlyAllIntake} color="#FE1B04" selected={month} onSelect={select} />
                </Card>
                <Card title="Reached closing / month" sub={data.closingStageNames.length ? `Stages: ${data.closingStageNames.join(", ")}` : undefined}>
                  <MonthlyBar series={data.monthlyReachedClosing} color="#10B981" selected={month} onSelect={select} />
                </Card>
              </div>

              {/* Funnel snapshot */}
              {stages.length > 0 && (
                <Card title="Where the active pipeline sits today" sub={`${data.totalLeads} active leads by stage`}>
                  <div className="flex flex-col gap-1.5">
                    {stages.map((s) => (
                      <div key={s.stageKey} className="flex items-center gap-3 text-sm">
                        <div className="w-44 shrink-0 truncate text-gray-700">{s.stageName}</div>
                        <div className="flex-1 bg-gray-100 rounded h-5 relative">
                          <div className="h-5 rounded" style={{ width: `${(s.count / maxStage) * 100}%`, backgroundColor: s.isClosing ? "#10B981" : "var(--brand)" }} />
                        </div>
                        <div className="w-12 text-right tabular-nums font-semibold">{s.count}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Month-by-month table */}
              <Card title="Month-by-month detail" sub="Click a row to report on that month">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
                      <tr>
                        <th className="text-left py-2 font-bold">Month</th>
                        <th className="text-right py-2 font-bold">New Leads</th>
                        <th className="text-right py-2 font-bold">New High Pri</th>
                        <th className="text-right py-2 font-bold">Reached Closing</th>
                        <th className="text-right py-2 font-bold">Closing / New</th>
                        <th className="text-right py-2 font-bold">Removed</th>
                        <th className="text-right py-2 font-bold">Net Δ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {[...rows].reverse().map((r) => (
                        <tr key={r.month} onClick={() => select(r.month)} className={`cursor-pointer ${r.month === month ? "bg-red-50/60" : "hover:bg-gray-50"}`}>
                          <td className="py-2 text-gray-800 font-medium">{fmtMonth(r.month)}{r.month === currentMonthKey() && <span className="ml-1 text-[10px] text-amber-600 font-bold">MTD</span>}</td>
                          <td className="py-2 text-right tabular-nums">{r.newAll}</td>
                          <td className="py-2 text-right tabular-nums text-[color:var(--brand)] font-semibold">{r.newHi}</td>
                          <td className="py-2 text-right tabular-nums text-emerald-700 font-semibold">{r.reached}</td>
                          <td className="py-2 text-right tabular-nums text-purple-700">{r.newAll ? `${r.conv}%` : "—"}</td>
                          <td className="py-2 text-right tabular-nums text-amber-700 font-semibold">{r.rem}</td>
                          <td className={`py-2 text-right tabular-nums font-bold ${r.net >= 0 ? "text-emerald-700" : "text-red-700"}`}>{r.net >= 0 ? "+" : ""}{r.net}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          );
        }

        if (persona === "vp_sales") {
          const hi3 = sumWindow(data.monthlyHighIntake, month, 3);
          const reach3 = sumWindow(data.monthlyReachedClosing, month, 3);
          const new3 = sumWindow(data.monthlyAllIntake, month, 3);
          return (
            <div className="flex flex-col gap-6">
              {partialNote}
              <div className="bg-white rounded-xl shadow p-5 border-l-4 border-[color:var(--brand)] break-inside-avoid">
                <h3 className="text-sm font-bold text-gray-700 mb-3">Sales movement — 3 months to {label}</h3>
                <p className="text-base text-gray-800 leading-relaxed">
                  Over the last 3 months we generated <strong className="text-[color:var(--brand)]">{hi3}</strong> new High Priority leads
                  {" "}(out of {new3} total) and pushed <strong className="text-emerald-700">{reach3}</strong> into closing stages — roughly
                  {" "}<strong>{pct(reach3, new3)}%</strong> of intake. In {label} alone, {m.reached} reached closing vs a 3-month average of {m.baseReached.toFixed(1)}.
                  {" "}<strong>{data.hotLeads.length}</strong> high-priority leads have recent activity and are worth pushing this week.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <KpiTile label="New High Pri (3mo)" value={hi3} accent="brand" icon={<Flame size={16} className="text-[color:var(--brand)]" />} />
                <KpiTile label="Reached Closing (3mo)" value={reach3} accent="green" icon={<Trophy size={16} className="text-emerald-500" />} />
                <KpiTile label="Closing / New (3mo)" value={`${pct(reach3, new3)}%`} accent="purple" icon={<Percent size={16} className="text-purple-500" />} />
                <KpiTile label="Hot Leads to Push" value={data.hotLeads.length} accent="yellow" icon={<Target size={16} className="text-amber-500" />} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card title="Reaching closing — by month">
                  <MonthlyBar series={data.monthlyReachedClosing} color="#10B981" selected={month} onSelect={select} />
                </Card>
                <Card title="New High Priority — by month">
                  <MonthlyBar series={data.monthlyHighIntake} color="#FE1B04" selected={month} onSelect={select} />
                </Card>
              </div>

              <Card title="Hot leads to push this week" sub="High priority, recently active — click to open in Streak">
                <LeadTable
                  rows={[...data.hotLeads].sort((a, b) => a.daysSinceTouch - b.daysSinceTouch).map((r) => ({ key: r.key, name: r.name, stage: r.stageName, days: r.daysSinceTouch }))}
                  empty="No hot leads right now."
                />
              </Card>
            </div>
          );
        }

        // Ops
        const removed3 = sumWindow(data.monthlyRemoved, month, 3);
        const stalePct = data.totalLeads > 0 ? (data.staleLeadsTotal / data.totalLeads) * 100 : 0;
        const f = data.freshness;
        const fresh = [
          { k: "Touched recently", v: f.high, c: "#10B981" },
          { k: "Warm", v: f.medium, c: "#0EA5E9" },
          { k: "Cooling", v: f.low, c: "#F59E0B" },
          { k: "Stale", v: f.stale, c: "#DC2626" },
          { k: "Never touched", v: f.never, c: "#94A3B8" },
        ];
        const fTotal = Math.max(1, f.total);
        return (
          <div className="flex flex-col gap-6">
            {partialNote}
            <div className="bg-white rounded-xl shadow p-5 border-l-4 border-[color:var(--brand)] break-inside-avoid">
              <h3 className="text-sm font-bold text-gray-700 mb-3">Pipeline hygiene snapshot</h3>
              <p className="text-base text-gray-800 leading-relaxed">
                We retired <strong className="text-amber-700">{removed3}</strong> leads in the 3 months to {label}
                {" "}(stages: {data.removedStageNames.join(", ") || "none configured"}).
                {" "}<strong>{data.staleLeadsTotal}</strong> active leads ({stalePct.toFixed(0)}% of pipeline) haven&apos;t been touched in &gt;{data.staleThresholdDays} days
                {stalePct > 25 ? " — that's above the 25% healthy ceiling, a cleanup pass is due." : " — within a healthy range."}
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KpiTile label="Removed (3mo)" value={removed3} accent="yellow" icon={<Trash2 size={16} className="text-amber-500" />} />
              <KpiTile label="Stale Leads" value={data.staleLeadsTotal} accent={data.staleLeadsTotal > 0 ? "brand" : "green"} icon={<Snowflake size={16} className="text-[color:var(--brand)]" />} />
              <KpiTile label="Stale Share" value={`${stalePct.toFixed(0)}%`} accent={stalePct > 25 ? "brand" : "green"} icon={<TrendingDown size={16} className="text-gray-500" />} sub={<span className="text-xs text-gray-500">target: under 25%</span>} />
            </div>

            <Card title="Pipeline freshness" sub={`${f.total} leads by how recently they were touched`}>
              <div className="flex h-6 rounded overflow-hidden">
                {fresh.filter((x) => x.v > 0).map((x) => (
                  <div key={x.k} title={`${x.k}: ${x.v}`} style={{ width: `${(x.v / fTotal) * 100}%`, backgroundColor: x.c }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-600">
                {fresh.map((x) => (
                  <span key={x.k} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: x.c }} />
                    {x.k} <strong className="text-gray-800">{x.v}</strong> ({pct(x.v, fTotal)}%)
                  </span>
                ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card title="Removed leads — by month">
                <MonthlyBar series={data.monthlyRemoved} color="#F59E0B" selected={month} onSelect={select} />
              </Card>
              <Card title="Stalest leads — clean up or recycle" sub="Oldest first · click to open in Streak">
                <LeadTable
                  rows={[...data.staleLeads].sort((a, b) => b.daysInactive - a.daysInactive).slice(0, 10).map((r) => ({ key: r.key, name: r.name, stage: r.stageName, days: r.daysInactive, tag: r.priority === "High" ? "High" : undefined }))}
                  empty="No stale leads — nice."
                />
              </Card>
            </div>
          </div>
        );
      })()}
    </main>
  );
}

/** Three concrete priorities derived from the data — the "so what" of the report. */
function FocusCard({ data }: { data: PipelineAnalytics }) {
  const hot = [...data.hotLeads].sort((a, b) => a.daysSinceTouch - b.daysSinceTouch).slice(0, 3);
  const staleHigh = data.staleLeads.filter((s) => s.priority === "High").sort((a, b) => b.daysInactive - a.daysInactive).slice(0, 3);
  const items: { icon: React.ReactNode; title: string; body: React.ReactNode }[] = [
    {
      icon: <Target size={16} className="text-emerald-600" />,
      title: `Close: push ${data.hotLeads.length} hot lead${data.hotLeads.length === 1 ? "" : "s"}`,
      body: hot.length ? hot.map((h) => <LeadLink key={h.key} k={h.key} name={h.name} note={h.stageName} />) : <span className="text-gray-400">No hot leads right now.</span>,
    },
    {
      icon: <Flame size={16} className="text-[color:var(--brand)]" />,
      title: `Re-engage: ${staleHigh.length ? "High Priority leads gone quiet" : "no High Priority leads gone quiet"}`,
      body: staleHigh.length ? staleHigh.map((s) => <LeadLink key={s.key} k={s.key} name={s.name} note={`${s.daysInactive}d idle`} />) : <span className="text-gray-400">All High Priority leads touched recently.</span>,
    },
    {
      icon: <Snowflake size={16} className="text-sky-600" />,
      title: `Clean up: ${data.staleLeadsTotal} stale lead${data.staleLeadsTotal === 1 ? "" : "s"}`,
      body: <span className="text-gray-600">Untouched for &gt;{data.staleThresholdDays} days — recycle or follow up so the pipeline numbers stay honest.</span>,
    },
  ];
  return (
    <Card title="Focus for the coming weeks" sub="Derived from the live pipeline">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {items.map((it) => (
          <div key={it.title} className="rounded-lg border border-gray-100 bg-gray-50 p-4">
            <div className="flex items-center gap-2 mb-2 font-bold text-sm text-gray-800">{it.icon}{it.title}</div>
            <div className="flex flex-col gap-1 text-sm">{it.body}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function LeadLink({ k, name, note }: { k: string; name: string; note: string }) {
  return (
    <a href={streakUrl(k)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 hover:text-[color:var(--brand)]">
      <span className="truncate font-medium text-gray-800">{name}</span>
      <span className="text-xs text-gray-500 shrink-0">{note}</span>
    </a>
  );
}
