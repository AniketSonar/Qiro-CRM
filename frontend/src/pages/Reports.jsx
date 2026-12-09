import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Download } from "lucide-react";
import { jsPDF } from "jspdf";
import { AppShell } from "../components/crm/AppShell";
import { SalespersonFilter } from "../components/crm/SalespersonFilter";
import { Panel, StatCard } from "../components/crm/ui-bits";
import { currency } from "../lib/crm-data";
import { useDashboard, useLookups, useMySalary, useQuotations, useSalaries } from "../lib/crm-store";
import { filterBySalesperson, getSalespeople } from "../lib/salespeople";
import { useAuth } from "../lib/auth";
const pieColors = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)"
];
const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--color-border)",
  background: "var(--color-card)",
  fontSize: 12
};
export default function Reports() {
  const { user } = useAuth();
  const { users } = useLookups();
  const isAdmin = String(user?.role ?? "").toUpperCase() === "ADMIN";
  const [selectedSalespersonId, setSelectedSalespersonId] = useState("");
  const salespeople = useMemo(() => getSalespeople(users), [users]);
  const selectedSalesperson = isAdmin
    ? salespeople.find((person) => String(person.id) === selectedSalespersonId)
    : null;
  const effectiveSalesperson =
    selectedSalesperson ??
    (String(user?.role ?? "").toUpperCase() === "SALES_PERSON"
      ? { id: user.id, name: user.name }
      : null);
  const {
    leads,
    sales,
    loading: dashboardLoading,
    repPerformance,
    revenueTrend,
    sourceSplit,
    stageFunnel
  } = useDashboard(effectiveSalesperson);
  const { data: quotations, loading: quotationsLoading } = useQuotations();
  const { data: salaryProfiles, loading: salariesLoading } = useSalaries(isAdmin);
  const { data: mySalaryProfile, loading: mySalaryLoading } = useMySalary(!isAdmin);
  const sentQuotations = quotations.filter((quotation) => {
    const wasSent =
      String(quotation.status ?? "").toUpperCase() === "SENT" ||
      quotation.email_sent === true ||
      quotation.email_sent === "true" ||
      Boolean(quotation.sent_at || quotation.email_sent_at);
    if (!wasSent || !effectiveSalesperson) return wasSent;

    const linkedLead = leads.find(
      (lead) => String(lead.raw?.id) === String(quotation.lead_id)
    );
    const ownerIds = [
      quotation.assigned_to,
      quotation.created_by,
      linkedLead?.raw?.assigned_to
    ].filter((id) => id !== undefined && id !== null && id !== "");
    return ownerIds.some((id) => String(id) === String(effectiveSalesperson.id));
  });
  const reportProfiles = isAdmin
    ? salaryProfiles.filter((profile) => profile.user?.role === "SALES_PERSON")
    : mySalaryProfile
      ? [mySalaryProfile]
      : [];
  const selectedProfile = selectedSalesperson
    ? reportProfiles.find((profile) => String(profile.user?.id) === String(selectedSalesperson.id))
    : null;
  const scopedProfiles = selectedSalesperson
    ? selectedProfile
      ? [selectedProfile]
      : []
    : reportProfiles;
  const targetAmount = scopedProfiles.reduce(
    (total, profile) => total + (Number(profile.target?.targetAmount) || 0),
    0
  );
  const achievedTarget = scopedProfiles.reduce((total, profile) => {
    const targetMonth = Number(profile.target?.month);
    const targetYear = Number(profile.target?.year);
    const profileSales = filterBySalesperson(sales, {
      id: profile.user?.id,
      name: profile.user?.name
    });
    const paidInTargetPeriod = profileSales
      .filter((sale) => {
        const saleDate = new Date(sale.raw?.sale_date || sale.raw?.created_at);
        return (
          !Number.isNaN(saleDate.getTime()) &&
          saleDate.getMonth() + 1 === targetMonth &&
          saleDate.getFullYear() === targetYear
        );
      })
      .reduce((sum, sale) => sum + (Number(sale.amountPaid) || 0), 0);
    return total + paidInTargetPeriod;
  }, 0);
  const targetCompletion = targetAmount > 0 ? (achievedTarget / targetAmount) * 100 : 0;
  const incentiveRates = scopedProfiles
    .map((profile) => Number(profile.target?.incentivePercent))
    .filter(Number.isFinite);
  const incentiveRate = selectedSalesperson
    ? incentiveRates[0]
    : incentiveRates.length
      ? incentiveRates.reduce((total, rate) => total + rate, 0) / incentiveRates.length
      : undefined;
  const allSalespeopleAtFivePercent =
    incentiveRates.length > 0 && incentiveRates.every((rate) => rate === 5);
  const profileLoading = isAdmin ? salariesLoading : mySalaryLoading;
  const percentLabel = (value) =>
    `${Number(value.toFixed(1)).toString()}%`;
  const reportCards = [
    {
      label: "Leads received",
      value: dashboardLoading ? "—" : String(leads.length),
      hint: effectiveSalesperson?.name ?? "Across all salespeople"
    },
    {
      label: "Quotations sent",
      value: quotationsLoading ? "—" : String(sentQuotations.length),
      hint: "Successfully sent quotations"
    },
    {
      label: "Target achieved",
      value: profileLoading ? "—" : scopedProfiles.length ? currency(achievedTarget) : "—",
      ...(targetAmount > 0 && {
        delta: `${percentLabel(targetCompletion)} of ${currency(targetAmount)}`,
        trend: targetCompletion >= 100 ? "up" : "down"
      }),
      hint: profileLoading
        ? "Loading monthly target"
        : targetAmount > 0
          ? "Payments received in the target month"
          : "No target configured"
    },
    {
      label: "Incentive percentage",
      value: profileLoading || incentiveRate === undefined ? "—" : percentLabel(incentiveRate),
      hint: effectiveSalesperson
        ? "Configured for this salesperson"
        : allSalespeopleAtFivePercent
          ? "5% configured for all salespeople"
          : "Average rate across salespeople"
    }
  ];
  const downloadReport = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const margin = 44;
    const contentWidth = doc.internal.pageSize.getWidth() - margin * 2;
    const pageBottom = doc.internal.pageSize.getHeight() - margin;
    let y = margin;
    const ensureSpace = (height) => {
      if (y + height > pageBottom) {
        doc.addPage();
        y = margin;
      }
    };
    const section = (title, items) => {
      ensureSpace(34);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(title, margin, y);
      y += 20;
      items.forEach((item) => {
        const text = String(item).replace(/₹/g, "INR ");
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const lines = doc.splitTextToSize(text, contentWidth);
        const height = lines.length * 13 + 5;
        ensureSpace(height);
        doc.text(lines, margin, y);
        y += height;
      });
      y += 10;
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Qiro CRM Report", margin, y);
    y += 22;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Generated ${new Date().toLocaleDateString("en-IN")}`, margin, y);
    y += 25;

    section(
      "Summary",
      reportCards.map((item) => `${item.label}: ${item.value}${item.delta ? ` (${item.delta})` : ""}`)
    );
    section(
      "Money collected by salesperson (INR lakh)",
      repPerformance.map((item) => `${item.rep}: ${item.collected}`)
    );
    section(
      "Money collected each month (INR lakh)",
      revenueTrend.map((item) => `${item.month}: ${item.won}`)
    );
    section("Leads by source", sourceSplit.map((item) => `${item.source}: ${item.value} leads`));
    section("Leads by step", stageFunnel.map((item) => `${item.stage}: ${item.count} leads`));

    doc.save(`qiro-crm-report-${new Date().toISOString().slice(0, 10)}.pdf`);
  };
  return (
    <AppShell
      title="Reports"
      subtitle={`${new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" })} \u00b7 for managers and admins`}
      actions={
        <button
          type="button"
          onClick={downloadReport}
          className="brand-surface inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-primary-foreground"
        >
          <Download className="size-4" /> Download PDF
        </button>
      }
    >
      {isAdmin && (
        <SalespersonFilter
          users={users}
          value={selectedSalespersonId}
          onChange={setSelectedSalespersonId}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {reportCards.map((item) => <StatCard key={item.label} {...item} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Money collected by salesperson" description="Amounts in ₹ lakh; hover to see the full amount" bodyClassName="px-2">
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={repPerformance} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="rep" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--color-muted)" }}
                  formatter={(value) => [currency(Number(value) * 100000), "Money received"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="collected" name="Collected" radius={[8, 8, 0, 0]} fill="var(--color-chart-1)" barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Where leads come from" description="Number of new leads from each source">
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
    data={sourceSplit}
    dataKey="value"
    nameKey="source"
    innerRadius={62}
    outerRadius={100}
    paddingAngle={3}
    stroke="var(--color-card)"
    strokeWidth={3}
  >
                  {sourceSplit.map((_, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel title="Money collected each month" description="Amounts in ₹ lakh; hover to see the full amount" bodyClassName="px-2">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                <Tooltip
                  formatter={(value) => [currency(Number(value) * 100000), "Money received"]}
                  contentStyle={tooltipStyle}
                />
                <Line type="monotone" dataKey="won" name="Money received" stroke="var(--color-chart-3)" strokeWidth={2.6} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Leads by step" description="How leads move from one step to the next">
          <ul className="space-y-3.5">
            {stageFunnel.map((s, i) => {
    const prev = stageFunnel[i - 1];
    const rate = prev ? Math.round(s.count / prev.count * 100) : 100;
    return <li key={s.stage} className="flex items-center gap-3">
                  <span className="w-24 text-sm font-semibold">{s.stage}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="brand-surface h-full rounded-full" style={{ width: `${rate}%` }} />
                  </div>
                  <span className="numeric w-12 text-right text-xs font-bold text-muted-foreground">
                    {rate}%
                  </span>
                </li>;
  })}
          </ul>
        </Panel>
      </div>
    </AppShell>
  );
}
