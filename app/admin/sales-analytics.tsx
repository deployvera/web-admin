import { useEffect, useMemo, useState } from "react";
import { BarChart3, CalendarDays, Receipt, Sigma } from "lucide-react";
import type { AdminOverviewFx, AdminRevenueMonth } from "../api/client";
import { Card } from "../clientarea/ui";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { revenueAmount, sumRevenue, type RevenueBasis } from "./net-revenue";

const copy = {
  title: { tr: "Satış performansı", en: "Sales performance",
 de: "Verkaufsleistung",
 fr: "Résultats des ventes", zh: "销售表现" },
  lead: { tr: "X ekseni ayı, Y ekseni tahsil edilen gerçek fatura toplamını gösterir.", en: "The X axis shows the month and the Y axis shows actual paid invoice revenue.",
 de: "Die X-Achse zeigt den Monat und die Y-Achse die tatsächlichen bezahlten Rechnungseinnahmen.",
 fr: "L'axe des X indique le mois et l'axe des Y indique les recettes réelles des factures payées.", zh: "X 轴显示月份，Y 轴显示实际已付款发票收入。" },
  total: { tr: "Dönem cirosu", en: "Period revenue",
 de: "Einnahmen des Berichtszeitraumes",
 fr: "Recettes de l'exercice", zh: "周期收入" },
  average: { tr: "Ortalama sipariş", en: "Average order",
 de: "Durchschnittlicher Bestellwert",
 fr: "Montant moyen des commandes", zh: "平均订单" },
  orders: { tr: "Ödenen fatura", en: "Paid invoices",
 de: "Bezahlte Rechnungen",
 fr: "Factures payées", zh: "已付款发票" },
  best: { tr: "En güçlü ay", en: "Best month",
 de: "Der beste Monat",
 fr: "Meilleur mois", zh: "最佳月份" },
  monthlyAverage: { tr: "Aylık ortalama", en: "Monthly average",
 de: "Monatlicher Durchschnitt",
 fr: "Moyenne mensuelle", zh: "月均值" },
  noData: { tr: "Bu para biriminde henüz tahsil edilmiş fatura yok.", en: "There are no paid invoices in this currency yet.",
 de: "Es gibt noch keine bezahlten Rechnungen in dieser Währung.",
 fr: "Il n'y a pas encore de factures payées dans cette monnaie.", zh: "此币种暂无已付款发票。" },
  chartLabel: { tr: "Aylara göre tahsil edilen ciro çizgi grafiği", en: "Line chart of paid revenue by month",
 de: "Liniendiagramm der bezahlten Einnahmen pro Monat",
 fr: "Tableau linéaire des recettes payées par mois", zh: "按月统计的已付款收入折线图" },
};

const basisCopy = {
  netLead: { tr: "X ekseni ayı, Y ekseni net geliri gösterir: tahsilat eksi KDV eksi Paddle komisyonu.", en: "The X axis shows the month and the Y axis shows net revenue: collected minus VAT minus the Paddle fee.",
 de: "Die X-Achse zeigt den Monat, die Y-Achse den Nettoumsatz: Einnahmen minus MwSt. minus Paddle-Gebühr.",
 fr: "L'axe des X indique le mois, l'axe des Y le revenu net : encaissé moins TVA moins frais Paddle.", zh: "X 轴为月份，Y 轴为净收入：收款减增值税减 Paddle 手续费。" },
  netTotal: { tr: "Net gelir", en: "Net revenue", de: "Nettoumsatz", fr: "Revenu net", zh: "净收入" },
  grossTotal: { tr: "Brüt tahsilat (KDV dahil)", en: "Gross collected (incl. VAT)", de: "Brutto eingenommen (inkl. MwSt.)", fr: "Encaissé brut (TVA incluse)", zh: "收款总额（含增值税）" },
  net: { tr: "Net", en: "Net", de: "Netto", fr: "Net", zh: "净额" },
  gross: { tr: "Brüt", en: "Gross", de: "Brutto", fr: "Brut", zh: "总额" },
  vat: { tr: "KDV", en: "VAT", de: "MwSt.", fr: "TVA", zh: "增值税" },
  fee: { tr: "Paddle komisyonu", en: "Paddle fee", de: "Paddle-Gebühr", fr: "Frais Paddle", zh: "Paddle 手续费" },
  feeNote: { tr: "Paddle kaydı olan faturalarda gerçek komisyon; olmayanlarda %5 + 50 sent tahmini (yalnız USD/EUR).", en: "Actual fee for invoices linked to Paddle; for others estimated at 5% + 50 cents (USD/EUR only).",
 de: "Tatsächliche Gebühr bei mit Paddle verknüpften Rechnungen, sonst 5 % + 50 Cent geschätzt (nur USD/EUR).",
 fr: "Frais réels pour les factures liées à Paddle, sinon estimés à 5 % + 50 centimes (USD/EUR seulement).", zh: "已关联 Paddle 的发票使用实际手续费，其余按 5% + 50 美分估算（仅 USD/EUR）。" },
};

const number = (value: string | number | null | undefined) => Number(value ?? 0) || 0;

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthStart(value: string) {
  const date = new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function monthRange(count: number) {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (count - index - 1), 1)));
}

function compact(value: number, lang: string, currency: string) {
  return new Intl.NumberFormat(lang, {
    style: "currency",
    currency,
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 0,
  }).format(value);
}

export function SalesAnalytics({ rows, fx }: { rows: AdminRevenueMonth[]; fx?: AdminOverviewFx | null }) {
  const { pick, lang } = usePreferences();
  const currencies = useMemo(() => [...new Set(rows.map((row) => row.currency))].sort(), [rows]);
  const [currency, setCurrency] = useState(currencies[0] ?? "TRY");
  const [period, setPeriod] = useState<6 | 12>(12);
  const [basis, setBasis] = useState<RevenueBasis>("net");

  useEffect(() => {
    if (currencies.length && !currencies.includes(currency)) setCurrency(currencies[0]);
  }, [currencies, currency]);

  const series = useMemo(() => {
    const byMonth = new Map(
      rows
        .filter((row) => row.currency === currency)
        .map((row) => [monthKey(monthStart(row.month)), row]),
    );
    return monthRange(period).map((date) => {
      const row = byMonth.get(monthKey(date));
      return {
        date,
        revenue: row ? revenueAmount(row, basis) : 0,
        orders: number(row?.invoice_count),
      };
    });
  }, [rows, currency, period, basis]);

  const combinedPeriod = useMemo(() => {
    if (!fx || !fx.usdToTry) return null;
    const allowedMonths = new Set(monthRange(period).map(monthKey));
    let totalTry = 0;
    let totalUsd = 0;
    for (const row of rows) {
      if (!allowedMonths.has(monthKey(monthStart(row.month)))) continue;
      const amt = revenueAmount(row, basis);
      if (row.currency === "TRY") {
        totalTry += amt;
        totalUsd += amt / fx.usdToTry;
      } else if (row.currency === "USD") {
        totalUsd += amt;
        totalTry += amt * fx.usdToTry;
      } else if (row.currency === "EUR") {
        totalTry += amt * fx.eurToTry;
        totalUsd += amt * fx.eurToUsd;
      }
    }
    return {
      totalTry: Math.round(totalTry * 100) / 100,
      totalUsd: Math.round(totalUsd * 100) / 100,
    };
  }, [rows, period, fx, basis]);

  const breakdown = useMemo(() => {
    const allowedMonths = new Set(monthRange(period).map(monthKey));
    return sumRevenue(rows.filter((row) => row.currency === currency && allowedMonths.has(monthKey(monthStart(row.month)))));
  }, [rows, currency, period]);
  const total = series.reduce((sum, point) => sum + point.revenue, 0);
  const orders = series.reduce((sum, point) => sum + point.orders, 0);
  const averageOrder = orders ? total / orders : 0;
  const monthlyAverage = total / period;
  const best = series.reduce((winner, point) => point.revenue > winner.revenue ? point : winner, series[0]);

  const width = 920;
  const height = 330;
  const plot = { left: 76, right: 22, top: 24, bottom: 54 };
  const innerWidth = width - plot.left - plot.right;
  const innerHeight = height - plot.top - plot.bottom;
  const peak = Math.max(...series.map((point) => point.revenue), 1);
  const chartMax = peak <= 10 ? 10 : peak * 1.12;
  const x = (index: number) => plot.left + (index / Math.max(series.length - 1, 1)) * innerWidth;
  const y = (value: number) => plot.top + innerHeight - (value / chartMax) * innerHeight;
  const points = series.map((point, index) => `${x(index)},${y(point.revenue)}`).join(" ");
  const linePath = series.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.revenue)}`).join(" ");
  const areaPath = `${linePath} L${x(series.length - 1)} ${plot.top + innerHeight} L${x(0)} ${plot.top + innerHeight} Z`;
  const averageY = y(monthlyAverage);
  const yTicks = [0, .25, .5, .75, 1].map((ratio) => chartMax * ratio);
  const hasRevenue = total > 0;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-panel-border p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 size={18} className="text-accent" />
            <h2 className="text-sm font-semibold text-fg">{pick(copy.title)}</h2>
          </div>
          <p className="mt-1.5 text-xs text-panel-muted">{pick(basis === "net" ? basisCopy.netLead : copy.lead)}</p>
          {combinedPeriod && fx && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-lg border border-accent/25 bg-accent/8 px-2.5 py-1 text-xs font-medium text-fg">
              <span>{pick({ tr: `${period} aylık birleşik toplam`, en: `${period}-month consolidated total`, de: `${period}-Monats-Gesamtumsatz`, fr: `Total consolidé sur ${period} mois`, zh: `${period} 个月合并总收入` })}:</span>
              <span className="text-accent">{formatPrice(combinedPeriod.totalTry, lang, "TRY")} · {formatPrice(combinedPeriod.totalUsd, lang, "USD")}</span>
              <span className="text-[11px] text-panel-muted">(1 USD = ₺{fx.usdToTry.toFixed(2)}{fx.source ? ` · ${fx.source.toUpperCase()}` : ""})</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {currencies.map((item) => (
            <button key={item} type="button" onClick={() => setCurrency(item)} className={`adm-btn ${currency === item ? "adm-btn-active" : ""}`}>{item}</button>
          ))}
          {(["net", "gross"] as const).map((item) => (
            <button key={item} type="button" onClick={() => setBasis(item)} className={`adm-btn ${basis === item ? "adm-btn-active" : ""}`}>{pick(basisCopy[item])}</button>
          ))}
          {([6, 12] as const).map((item) => (
            <button key={item} type="button" onClick={() => setPeriod(item)} className={`adm-btn ${period === item ? "adm-btn-active" : ""}`}>{item} {pick({ tr: "ay", en: "mo",
 de: "Mon.",
 fr: "mois", zh: "个月" })}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-panel-border lg:grid-cols-4">
        {[
          { icon: Sigma, label: pick(basis === "net" ? basisCopy.netTotal : basisCopy.grossTotal), value: formatPrice(total, lang, currency), tone: "text-accent" },
          { icon: Receipt, label: pick(copy.average), value: formatPrice(averageOrder, lang, currency), tone: "text-fg-subtle" },
          { icon: Receipt, label: pick(copy.orders), value: String(orders), tone: "text-fg-subtle" },
          { icon: CalendarDays, label: pick(copy.best), value: best && best.revenue > 0 ? best.date.toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "UTC" }) : "—", tone: "text-fg-subtle" },
        ].map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="bg-panel-card/90 p-4 sm:p-5">
            <Icon size={15} className={tone} />
            <p className="mt-3 text-[11px] text-panel-muted">{label}</p>
            <p className="mt-1 truncate text-lg font-semibold text-fg" title={value}>{value}</p>
          </div>
        ))}
      </div>

      {breakdown.gross > 0 && (
        <p className="border-t border-panel-border px-5 py-3 text-xs text-panel-muted sm:px-6">
          <span className="font-medium text-fg">{pick(basisCopy.gross)} {formatPrice(breakdown.gross, lang, currency)}</span>
          {" − "}{pick(basisCopy.vat)} {formatPrice(breakdown.tax, lang, currency)}
          {breakdown.fee > 0 && <>{" − "}{pick(basisCopy.fee)} {formatPrice(breakdown.fee, lang, currency)}</>}
          {" = "}<span className="font-medium text-accent">{pick(basisCopy.net)} {formatPrice(breakdown.net, lang, currency)}</span>
          {breakdown.fee > 0 && <span className="block pt-1 text-[11px]">{pick(basisCopy.feeNote)}</span>}
        </p>
      )}

      <div className="p-4 sm:p-6">
        {!hasRevenue ? <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-panel-border text-sm text-panel-muted">{pick(copy.noData)}</div> : (
          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[720px]" role="img" aria-label={pick(copy.chartLabel)}>
              {yTicks.map((tick) => (
                <g key={tick}>
                  <line x1={plot.left} x2={width - plot.right} y1={y(tick)} y2={y(tick)} className="stroke-panel-border" strokeDasharray="2 4" />
                  <text x={plot.left - 12} y={y(tick) + 4} textAnchor="end" className="fill-panel-muted text-[10px]">{compact(tick, lang, currency)}</text>
                </g>
              ))}
              <line x1={plot.left} x2={width - plot.right} y1={averageY} y2={averageY} className="adm-avg-line" style={{ stroke: "var(--color-accent)" }} strokeWidth="1.5" strokeDasharray="6 6" />
              <text x={width - plot.right} y={averageY - 7} textAnchor="end" className="fill-panel-muted text-[10px]">{pick(copy.monthlyAverage)} · {compact(monthlyAverage, lang, currency)}</text>
              <path d={areaPath} style={{ fill: "var(--color-blue)", fillOpacity: 0.1 }} />
              <polyline points={points} fill="none" style={{ stroke: "var(--color-blue)" }} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {series.map((point, index) => (
                <g key={monthKey(point.date)}>
                  <circle cx={x(index)} cy={y(point.revenue)} r="5" className="fill-panel-card" style={{ stroke: "var(--color-blue)" }} strokeWidth="2.5">
                    <title>{point.date.toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "UTC" })}: {formatPrice(point.revenue, lang, currency)} · {point.orders} {pick(copy.orders).toLocaleLowerCase()}</title>
                  </circle>
                  <text x={x(index)} y={height - 22} textAnchor="middle" className="fill-panel-muted text-[10px]">{point.date.toLocaleDateString(lang, { month: "short", timeZone: "UTC" })}</text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>
    </Card>
  );
}
