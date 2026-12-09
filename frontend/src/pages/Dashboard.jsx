import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useAuth } from "../lib/auth";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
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
import { ArrowRight, Phone, Mail, CalendarCheck2, StickyNote, GitBranch, MessageCircle, Activity as ActivityIcon } from "lucide-react";
import { AppShell } from "../components/crm/AppShell";
import { Chip, Panel, StatCard, stageTone, statusTone, Avatar, initialsOf } from "../components/crm/ui-bits";
import { currency } from "../lib/crm-data";
import { useAgenda, useActivities, useDashboard, useSalespersonDashboard, useUsers } from "../lib/crm-store";
const activityIcon = {
  Call: Phone,
  Email: Mail,
  Meeting: CalendarCheck2,
  Note: StickyNote,
  Whatsapp: MessageCircle,
  Sms: MessageCircle,
  "Stage change": GitBranch
};
const toneRing = {
  primary: "bg-primary-soft text-accent-foreground",
  info: "bg-info-soft text-info",
  warning: "bg-warning-soft text-warning-foreground",
  muted: "bg-muted text-muted-foreground"
};

const temperatureColors = {
  Hot: "var(--color-primary)",
  Warm: "color-mix(in oklab, var(--color-primary) 78%, white)",
  Cold: "color-mix(in oklab, var(--color-primary) 56%, white)"
};

function SalespersonDashboard({
  userId,
  revenueTrend,
  sourceSplit,
  revenueLive,
  sourceLive
}) {
  const [period, setPeriod] = useState("weekly");
  const { data, loading, error } = useSalespersonDashboard(period, userId);
  const kpis = data?.kpis ?? {
    monthlyTarget: 0,
    achievedTarget: 0,
    pendingTarget: 0,
    currentSalary: 0,
    activeLeads: 0,
    quotedCount: 0,
    quotedValue: 0
  };
  const leadTrends = Array.isArray(data?.leadTrends) ? data.leadTrends : [];
  const temperatureBreakdown = Array.isArray(data?.temperatureBreakdown)
    ? data.temperatureBreakdown
    : [
        { temperature: "Hot", count: 0, percentage: 0 },
        { temperature: "Warm", count: 0, percentage: 0 },
        { temperature: "Cold", count: 0, percentage: 0 }
      ];
  const stats = [
    { label: "Monthly Target", value: currency(kpis.monthlyTarget) },
    { label: "Achieved Target", value: currency(kpis.achievedTarget) },
    { label: "Pending Target", value: currency(kpis.pendingTarget) },
    { label: "Current Salary", value: currency(kpis.currentSalary) },
    { label: "Open leads", value: String(kpis.activeLeads) },
    {
      label: "Quoted",
      value: String(kpis.quotedCount),
      hint: `${currency(kpis.quotedValue)} sent this month`
    }
  ];
  const hasTrendData = leadTrends.some((row) =>
    row.leadProgress || row.quoted || row.interested || row.notInterested
  );
  const hasTemperatureData = temperatureBreakdown.some((row) => row.count > 0);
  const hasRevenueData = revenueTrend.some((row) => row.won > 0 || row.pipeline > 0);
  const hasSourceData = sourceSplit.some((row) => row.value > 0);

  return (
    <div className="space-y-6">
      {error && (
        <p role="status" className="rounded-xl border border-info/30 bg-info-soft px-4 py-3 text-sm text-info">
          Dashboard data is unavailable. Showing zero values until the service reconnects.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
      </div>
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">Loading your sales dashboard…</p>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title="Lead updates over time"
          description="Lead activity by week or month"
          action={
            <div className="flex items-center rounded-lg border border-border p-0.5">
              {["weekly", "monthly"].map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={period === option}
                  onClick={() => setPeriod(option)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    period === option
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          }
        >
          {hasTrendData ? (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={leadTrends} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="leadProgress" name="Lead Progress" stroke="var(--color-chart-1)" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="quoted" name="Quoted" stroke="var(--color-chart-2)" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="interested" name="Interested" stroke="var(--color-chart-3)" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="notInterested" name="Not Interested" stroke="var(--color-chart-4)" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[280px] place-items-center text-sm text-muted-foreground">
              No lead activity for this period yet.
            </div>
          )}
        </Panel>

        <Panel title="Lead interest" description="Group leads by how interested they are">
          {hasTemperatureData ? (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={temperatureBreakdown}
                    dataKey="count"
                    nameKey="temperature"
                    cx="50%"
                    cy="48%"
                    outerRadius="72%"
                    label={({ name, payload }) =>
                      payload.count > 0 ? `${name}: ${payload.percentage}%` : null
                    }
                    labelLine={false}
                  >
                    {temperatureBreakdown.map((entry) => (
                      <Cell key={entry.temperature} fill={temperatureColors[entry.temperature]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name, item) => [
                      `${value} (${item.payload.percentage}%)`,
                      name
                    ]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[280px] place-items-center text-sm text-muted-foreground">
              No assigned leads to categorize yet.
            </div>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {temperatureBreakdown.map((row) => (
              <span key={row.temperature}>{row.temperature}: {row.count} ({row.percentage}%)</span>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Money received and expected sales"
          description="Amounts in ₹ lakh; hover to see the full amount"
          action={
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-chart-1" /> Expected sales
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-chart-3" /> Money received
              </span>
            </div>
          }
          bodyClassName="pl-1 pr-3"
        >
          {revenueLive && hasRevenueData ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueTrend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="salesPipeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="salesWonFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={34}
                    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    formatter={(value, name) => [currency(Number(value) * 100000), name]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12,
                      boxShadow: "var(--shadow-float)"
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="pipeline"
                    name="Expected sales"
                    stroke="var(--color-chart-1)"
                    strokeWidth={2.4}
                    fill="url(#salesPipeFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="won"
                    name="Money received"
                    stroke="var(--color-chart-3)"
                    strokeWidth={2.4}
                    fill="url(#salesWonFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[260px] place-items-center text-sm text-muted-foreground">
              {revenueLive ? "No revenue activity yet." : "Revenue data is unavailable."}
            </div>
          )}
        </Panel>

        <Panel title="Where leads come from" description="Number of leads from each source" bodyClassName="px-2 pb-4">
          {sourceLive && hasSourceData ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceSplit} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="source"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="value" name="Leads" radius={[8, 8, 0, 0]} fill="var(--color-chart-2)" barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[260px] place-items-center text-sm text-muted-foreground">
              {sourceLive ? "No lead source activity yet." : "Lead source data is unavailable."}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function AdminDashboard({
  leads,
  followUps,
  sales,
  periodDays,
  revenueLive,
  followUpLive
}) {
  const { data: users, loading: usersLoading } = useUsers();
  const salespeople = users.filter((u) =>
    String(u.role ?? "").toUpperCase().replace(/\s+/g, "_") === "SALES_PERSON"
  );
  const periodBounds = useMemo(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - periodDays + 1);
    return { start, end };
  }, [periodDays]);
  const isInPeriod = (value) => {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date >= periodBounds.start && date <= periodBounds.end;
  };
  const periodSales = useMemo(
    () => sales.filter((sale) => isInPeriod(sale.raw.sale_date || sale.raw.created_at)),
    [sales, periodBounds]
  );
  const periodFollowUps = useMemo(
    () => followUps.filter((row) => isInPeriod(row.raw.created_at || row.raw.scheduled_at)),
    [followUps, periodBounds]
  );
  const periodPaymentTrend = useMemo(() => {
    const weeks = new Map();
    periodSales.forEach((sale) => {
      const date = new Date(sale.raw.sale_date || sale.raw.created_at);
      if (Number.isNaN(date.getTime())) return;
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const row = weeks.get(key) ?? {
        week: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        collected: 0
      };
      row.collected += sale.amountPaid;
      weeks.set(key, row);
    });
    return [...weeks.entries()]
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([, row]) => row);
  }, [periodSales]);
  const periodLeadSources = useMemo(() => {
    const sources = new Map();
    leads.filter((lead) => isInPeriod(lead.raw.created_at)).forEach((lead) => {
      const source = lead.source || "Other";
      sources.set(source, (sources.get(source) ?? 0) + 1);
    });
    return [...sources.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((first, second) => second.count - first.count);
  }, [leads, periodBounds]);
  const leadStages = useMemo(() => {
    const stages = new Map();
    leads.forEach((lead) => {
      const stage = lead.stage || "New";
      stages.set(stage, (stages.get(stage) ?? 0) + 1);
    });
    return [...stages.entries()]
      .map(([stage, count]) => ({ stage, count }))
      .sort((first, second) => second.count - first.count);
  }, [leads]);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const todayLeads = leads.filter((lead) => {
    const createdAt = new Date(lead.raw.created_at);
    return !Number.isNaN(createdAt.getTime()) &&
      createdAt >= todayStart &&
      createdAt < tomorrowStart;
  }).length;
  const activeLeads = leads.filter((lead) => lead.stage !== "Deal done" && lead.stage !== "Lost").length;
  const completedLeadBreakdown = useMemo(() => {
    const reps = new Map(
      salespeople.map((person) => [person.name.trim().toLowerCase(), { rep: person.name, count: 0 }])
    );
    leads.forEach((lead) => {
      if (
        lead.stage !== "Deal done" ||
        !lead.owner ||
        lead.owner === "Unassigned" ||
        !isInPeriod(lead.raw.converted_at || lead.raw.updated_at || lead.raw.created_at)
      ) return;
      const key = lead.owner.trim().toLowerCase();
      if (reps.has(key)) reps.get(key).count += 1;
    });
    return [...reps.values()].filter((row) => row.count > 0).sort((a, b) => b.count - a.count);
  }, [leads, salespeople, periodBounds]);
  const periodRevenueByRep = useMemo(() => {
    const byRep = new Map();
    periodSales.forEach((sale) => {
      const row = byRep.get(sale.owner) ?? { rep: sale.owner, collected: 0 };
      row.collected += sale.amountPaid;
      byRep.set(sale.owner, row);
    });
    const total = [...byRep.values()].reduce((sum, row) => sum + row.collected, 0);
    return [...byRep.values()]
      .filter((row) => row.collected > 0)
      .map((row) => ({ ...row, percent: total > 0 ? (row.collected / total) * 100 : 0 }))
      .sort((a, b) => b.percent - a.percent);
  }, [periodSales]);
  const invoiceRevenue = periodSales.reduce((sum, sale) => sum + sale.amountPaid, 0);
  const revenueTotal = periodRevenueByRep.reduce((sum, row) => sum + row.collected, 0);
  const agendaBreakdown = [
    { status: "Late", count: periodFollowUps.filter((row) => row.status === "Overdue").length },
    { status: "Today", count: periodFollowUps.filter((row) => row.status === "Today").length },
    { status: "Upcoming", count: periodFollowUps.filter((row) => row.status === "Upcoming").length },
    { status: "Completed", count: periodFollowUps.filter((row) => row.status === "Done").length }
  ];
  const pieColors = [
    "var(--color-chart-1)",
    "var(--color-chart-2)",
    "var(--color-chart-3)",
    "var(--color-chart-4)",
    "var(--color-chart-5)"
  ];
  const stats = [
    { label: "Salespeople", value: usersLoading ? "…" : String(salespeople.length), hint: "team members" },
    { label: "Today's Leads", value: String(todayLeads), hint: "created today" },
    { label: "Open leads", value: String(activeLeads), hint: "leads being worked on" },
    { label: "Payments received", value: currency(invoiceRevenue), hint: `in the last ${periodDays} days` }
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Leads closed by salesperson" description={`Closed in the last ${periodDays} days`}>
          {completedLeadBreakdown.length > 0 ? (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={completedLeadBreakdown}
                    dataKey="count"
                    nameKey="rep"
                    innerRadius={62}
                    outerRadius={100}
                    paddingAngle={3}
                    stroke="var(--color-card)"
                    strokeWidth={3}
                  >
                    {completedLeadBreakdown.map((row, index) => (
                      <Cell key={row.rep} fill={pieColors[index % pieColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} leads`, "Completed"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[300px] place-items-center text-sm text-muted-foreground">
              No closed leads yet.
            </div>
          )}
        </Panel>

        <Panel title="Payments received by salesperson" description={`Share of payments received in the last ${periodDays} days`}>
          {revenueTotal > 0 ? (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodRevenueByRep} margin={{ top: 12, right: 12, bottom: 38, left: 20 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="rep"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={56}
                    label={{ value: "Salesperson", position: "insideBottom", offset: -30, fill: "var(--color-muted-foreground)", fontSize: 11 }}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(value) => `${value}%`}
                    tickLine={false}
                    axisLine={false}
                    width={54}
                    label={{ value: "Percent of total", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)", fontSize: 11 }}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    formatter={(value) => [`${Number(value).toFixed(1)}%`, "Percent of total"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="percent" name="Revenue share" radius={[8, 8, 0, 0]} fill="var(--color-chart-3)" barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[300px] place-items-center text-sm text-muted-foreground">
              {revenueLive ? "No payments received yet." : "Payment data is unavailable."}
            </div>
          )}
        </Panel>

        <Panel title="Follow-up status" description={`Follow-ups from the last ${periodDays} days`}>
          {periodFollowUps.length > 0 ? (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agendaBreakdown} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="status"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} follow-ups`, "Follow-ups"]}
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="count" name="Follow-ups" radius={[8, 8, 0, 0]} barSize={30}>
                    {agendaBreakdown.map((row, index) => (
                      <Cell key={row.status} fill={pieColors[index % pieColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[220px] place-items-center text-sm text-muted-foreground">
              {followUpLive ? `No follow-ups in the last ${periodDays} days.` : "Follow-up data is unavailable."}
            </div>
          )}
        </Panel>

        <Panel title="Payments received over time" description={`Weekly payments in the last ${periodDays} days`}>
          {periodPaymentTrend.length > 0 ? (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodPaymentTrend} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="adminPaymentsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                  <YAxis tickFormatter={(value) => currency(value)} tickLine={false} axisLine={false} width={72} tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} />
                  <Tooltip
                    formatter={(value) => [currency(value), "Payments received"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Area type="monotone" dataKey="collected" name="Payments received" stroke="var(--color-chart-3)" strokeWidth={2.4} fill="url(#adminPaymentsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[220px] place-items-center text-sm text-muted-foreground">
              No payments received in this period yet.
            </div>
          )}
        </Panel>

        <Panel title="Leads by source" description={`Leads created in the last ${periodDays} days`}>
          {periodLeadSources.length > 0 ? (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodLeadSources} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="source" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                  <Tooltip
                    formatter={(value) => [`${value} leads`, "Leads"]}
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="count" name="Leads" radius={[8, 8, 0, 0]} fill="var(--color-chart-2)" barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[220px] place-items-center text-sm text-muted-foreground">
              No leads were created in this period.
            </div>
          )}
        </Panel>

        <Panel title="Leads by step" description="Current number of leads at each step">
          {leadStages.length > 0 ? (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadStages} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="stage" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
                  <Tooltip
                    formatter={(value) => [`${value} leads`, "Leads"]}
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--color-border)",
                      background: "var(--color-card)",
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="count" name="Leads" radius={[8, 8, 0, 0]} fill="var(--color-chart-1)" barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid h-[220px] place-items-center text-sm text-muted-foreground">
              No leads to show yet.
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const {
    kpis,
    leads,
    followUps,
    revenueTrend,
    sourceSplit,
    sourceLive,
    revenueLive,
    stageFunnel,
    sales,
    followUpLive
  } = useDashboard();
  const { data: activities } = useActivities();
  const { agenda } = useAgenda();
  const isSalesPerson = String(user?.role ?? "").toUpperCase() === "SALES_PERSON";
  const isAdmin = String(user?.role ?? "").toUpperCase() === "ADMIN";
  const [periodDays, setPeriodDays] = useState(30);

  const maxSource = Math.max(0, ...sourceSplit.map((s) => s.value));
  const topStageCount = stageFunnel[0]?.count ?? 1;
  return <AppShell
    title={user?.name ? `Welcome, ${user.name.split(" ")[0]}` : "Welcome"}
    subtitle={isSalesPerson
      ? "Your targets, leads, and quotation activity"
      : `${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${followUps.filter((f) => f.status === "Today" || f.status === "Overdue").length} follow-ups need you today`}
    actions={
      <div className="flex flex-wrap items-center gap-2">
        {isAdmin && (
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1" role="group" aria-label="Dashboard date range">
            <span className="px-2 text-xs text-muted-foreground">Last</span>
            {[30, 60, 90].map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={periodDays === days}
                onClick={() => setPeriodDays(days)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  periodDays === days ? "brand-surface text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {days} days
              </button>
            ))}
          </div>
        )}
        <Link
          to="/pipeline"
          className="brand-surface inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-primary-foreground"
        >
          View sales progress <ArrowRight className="size-4" />
        </Link>
      </div>
    }
  >
      {isSalesPerson ? (
        <SalespersonDashboard
          userId={user?.id}
          revenueTrend={revenueTrend}
          sourceSplit={sourceSplit}
          revenueLive={revenueLive}
          sourceLive={sourceLive}
        />
      ) : isAdmin ? (
        <AdminDashboard
          leads={leads}
          followUps={followUps}
          sales={sales}
          periodDays={periodDays}
          revenueLive={revenueLive}
          followUpLive={followUpLive}
        />
      ) : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => <StatCard key={k.label} {...k} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel
    title="Money received and expected sales"
    description="Amounts in ₹ lakh; hover to see the full amount"
    action={<div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-chart-1" /> Expected sales
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-chart-3" /> Collected
              </span>
            </div>}
    bodyClassName="pl-1 pr-3"
  >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="pipeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="wonFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                <XAxis
    dataKey="month"
    tickLine={false}
    axisLine={false}
    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
  />
                <YAxis
    tickLine={false}
    axisLine={false}
    width={34}
    tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
  />
                <Tooltip
                formatter={(value, name) => [currency(Number(value) * 100000), name]}
    contentStyle={{
      borderRadius: 12,
      border: "1px solid var(--color-border)",
      background: "var(--color-card)",
      fontSize: 12,
      boxShadow: "var(--shadow-float)"
    }}
  />
                <Area
    type="monotone"
    dataKey="pipeline"
    name="Expected sales"
    stroke="var(--color-chart-1)"
    strokeWidth={2.4}
    fill="url(#pipeFill)"
  />
                <Area
    type="monotone"
    dataKey="won"
    name="Money received"
    stroke="var(--color-chart-3)"
    strokeWidth={2.4}
    fill="url(#wonFill)"
  />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Today's schedule" description="Your planned meetings and follow-ups">
          <ol className="space-y-3">
            {agenda.map((item) => <li key={item.time} className="flex gap-3">
                <span className="numeric w-12 pt-1 text-xs font-bold text-muted-foreground">
                  {item.time}
                </span>
                <div
    className={`flex-1 rounded-xl px-3 py-2.5 ${toneRing[item.tone]}`}
  >
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs opacity-80">{item.meta}</p>
                </div>
              </li>)}
          </ol>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr_1fr]">
        <Panel title="Leads by step" description="Number of leads and expected sales at each step">
          <ul className="space-y-3">
            {stageFunnel.map((s) => <li key={s.stage}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{s.stage}</span>
                  <span className="numeric text-xs text-muted-foreground">
                    {s.count} · {currency(s.value)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
    className="brand-surface h-full rounded-full"
    style={{ width: `${s.count / topStageCount * 100}%` }}
  />
                </div>
              </li>)}
          </ul>
        </Panel>

        <Panel title="Where leads come from" description="Leads created this quarter" bodyClassName="px-2 pb-4">
          <div className="h-[212px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceSplit} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
                <XAxis
    dataKey="source"
    tickLine={false}
    axisLine={false}
    tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
  />
                <YAxis hide domain={[0, maxSource + 12]} />
                <Tooltip
    cursor={{ fill: "var(--color-muted)" }}
    contentStyle={{
      borderRadius: 12,
      border: "1px solid var(--color-border)",
      background: "var(--color-card)",
      fontSize: 12
    }}
  />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} fill="var(--color-chart-2)" barSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
    title="Recent activity"
    description="Team log"
    action={<Link to="/activities" className="text-xs font-semibold text-primary">
              View all
            </Link>}
  >
          <ol className="space-y-4">
            {activities.slice(0, 5).map((a) => {
    const Icon = activityIcon[a.type] ?? ActivityIcon;
    return <li key={a.id} className="flex gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{a.subject}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.detail}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                      {a.actor} · {a.when}
                    </p>
                  </div>
                </li>;
  })}
          </ol>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
    title="Hot leads"
    description="Highest scoring open opportunities"
    action={<Link to="/leads" className="text-xs font-semibold text-primary">
              All leads
            </Link>}
    bodyClassName="p-0"
  >
          <ul className="divide-y divide-border">
            {leads.filter((l) => l.stage !== "Lost").sort((a, b) => b.score - a.score).slice(0, 5).map((l) => <li key={l.id} className="flex items-center gap-3 px-5 py-3.5">
                  <Avatar initials={initialsOf(l.name)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{l.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.company} · {l.city}
                    </p>
                  </div>
                  <Chip tone={stageTone(l.stage)}>{l.stage}</Chip>
                  <span className="numeric hidden w-24 text-right text-sm font-bold sm:block">
                    {currency(l.value)}
                  </span>
                </li>)}
          </ul>
        </Panel>

        <Panel
    title="Recent follow-ups"
    description="Most important first"
    action={<Link to="/follow-ups" className="text-xs font-semibold text-primary">
              See all
            </Link>}
    bodyClassName="p-0"
  >
          <ul className="divide-y divide-border">
            {followUps.slice(0, 5).map((f) => <li key={f.id} className="flex items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{f.lead}</p>
                  <p className="truncate text-xs text-muted-foreground">{f.note}</p>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:block">{f.due}</span>
                <Chip tone={statusTone(f.status)} dot>
                  {f.status === "Overdue" ? "Late" : f.status}
                </Chip>
              </li>)}
          </ul>
        </Panel>
      </div>
      </>}
    </AppShell>;
}
