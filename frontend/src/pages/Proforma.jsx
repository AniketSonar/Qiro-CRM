import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { AppShell, GhostButton, TableShell, Td, Th } from "../components/crm/AppShell";
import { Chip } from "../components/crm/ui-bits";
import { EmptyRow, SearchField } from "../components/crm/form";
import ProformaModal from "../components/crm/ProformaModal";
import { currency } from "../lib/crm-data";
import { useQuotations } from "../lib/crm-store";
import { downloadProformaPdf, shareProformaPdf } from "../lib/proforma";

const clientOf = (q) =>
  q.customer_name ||
  q.client_details?.name ||
  [q.lead_first_name, q.lead_last_name].filter(Boolean).join(" ") ||
  q.lead_company ||
  "Customer";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

export default function Proforma() {
  const { data: quotations, loading } = useQuotations();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return quotations.filter((q) =>
      !needle ||
      [q.quotation_number, q.subject, q.quotation_type, clientOf(q)]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [quotations, query]);

  return (
    <AppShell
      title="Advance invoices"
      subtitle={`${quotations.length} quotations available to create advance invoices`}
      actions={
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search quotations"
          className="w-full sm:w-64"
        />
      }
    >
      {feedback && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-600">
          {feedback}
        </p>
      )}
      <TableShell>
        <thead>
          <tr>
            <Th>Quotation #</Th>
            <Th>Client</Th>
            <Th>Subject</Th>
            <Th>Status</Th>
            <Th className="text-right">Total</Th>
            <Th>Date</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <EmptyRow colSpan={7} message={loading ? "Loading quotations…" : "No quotations found."} />
          ) : (
            rows.map((q) => (
              <tr key={q.id} className="transition-colors hover:bg-muted/50">
                <Td className="numeric font-semibold">{q.quotation_number || "—"}</Td>
                <Td>
                  <p className="font-semibold">{clientOf(q)}</p>
                  <p className="text-xs text-muted-foreground">{q.client_details?.company || q.lead_company || "—"}</p>
                </Td>
                <Td className="text-sm">{q.subject || q.quotation_type || "Quotation"}</Td>
                <Td>
                  <Chip tone={q.status === "SENT" || q.status === "ACCEPTED" ? "success" : "info"} dot>
                    {q.status || "DRAFT"}
                  </Chip>
                </Td>
                <Td className="numeric text-right font-bold">{currency(Number(q.total_amount || 0))}</Td>
                <Td className="numeric text-xs text-muted-foreground">{formatDate(q.created_at)}</Td>
                <Td className="text-right">
                  <GhostButton onClick={() => setSelected(q)}>
                    <FileText className="size-4" /> Create advance invoice
                  </GhostButton>
                </Td>
              </tr>
            ))
          )}
        </tbody>
      </TableShell>
      <ProformaModal
        quotation={selected}
        onClose={() => setSelected(null)}
        onConfirm={(percent) => {
          downloadProformaPdf(selected, { percent });
          setFeedback(`Advance invoice (${percent}%) for quotation #${selected.quotation_number} downloaded.`);
          setSelected(null);
        }}
        onShare={async (percent) => {
          const result = await shareProformaPdf(selected, { percent });
          setFeedback(result === "shared" ? "Advance invoice shared." : "Advance invoice downloaded.");
        }}
      />
    </AppShell>
  );
}
