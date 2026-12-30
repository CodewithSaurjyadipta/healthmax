"use client";

import { Download, FileText, Search } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDateTime } from "@/lib/utils/format";

interface ReportLinkResult {
  id: string;
  title: string;
  patient_name: string | null;
  source_type: string;
  external_url: string | null;
  storage_path: string | null;
  file_name: string | null;
  created_at: string;
}

function resolveDownloadUrl(row: ReportLinkResult): string | null {
  if (row.source_type === "gdrive") return row.external_url;
  if (row.storage_path) {
    const { data } = getSupabaseBrowserClient()
      .storage.from("report-uploads")
      .getPublicUrl(row.storage_path);
    return data.publicUrl;
  }
  return null;
}

export function ReportRetrievalPortal() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [reports, setReports] = useState<ReportLinkResult[]>([]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data, error: rpcErr } = await getSupabaseBrowserClient().rpc(
        "lookup_patient_report_links",
        { p_phone: digits.slice(-10) },
      );

      if (rpcErr) {
        setError("Could not search reports right now. Please try again.");
        return;
      }

      setReports((data ?? []) as ReportLinkResult[]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1.5">
        <p className="font-label text-[12px] font-semibold uppercase tracking-[0.06em] text-secondary">
          HEALTH MAX Diagnostic Reports
        </p>
        <h1 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-primary-container">
          Download Lab Reports
        </h1>
        <p className="text-[14px] text-on-surface-variant">
          Enter your registered 10-digit mobile number to view and download your
          available lab reports.
        </p>
      </div>

      <Card padding="lg">
        <form onSubmit={(e) => void handleLookup(e)} className="space-y-4">
          <Input
            label="Registered Mobile Number"
            placeholder="e.g. 9876543210"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (searched) setSearched(false);
            }}
          />
          {error ? (
            <div
              role="alert"
              className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-3.5 py-2.5 text-[13px] text-[#93000a]"
            >
              {error}
            </div>
          ) : null}
          <Button type="submit" fullWidth disabled={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            {loading ? "Searching…" : "Find Reports"}
          </Button>
        </form>
      </Card>

      {searched ? (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-primary-container">
                Available Reports
              </h2>
              <p className="font-mono text-[12px] text-on-surface-variant">
                Mobile: {phone.replace(/\D/g, "").slice(-10)}
              </p>
            </div>
            <Badge tone={reports.length > 0 ? "success" : "warning"}>
              {reports.length} {reports.length === 1 ? "Report" : "Reports"}
            </Badge>
          </div>

          {reports.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-on-surface-variant">
              No reports found for this mobile number yet. Please check the
              number or contact reception.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant rounded-[6px] border border-outline-variant">
              {reports.map((r) => {
                const url = resolveDownloadUrl(r);
                return (
                  <li
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText
                        className="h-4 w-4 text-secondary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[14px] text-primary-container truncate">
                          {r.title}
                        </p>
                        <p className="text-[12px] text-on-surface-variant">
                          {r.patient_name ? `${r.patient_name} · ` : ""}
                          {formatClinicalDateTime(r.created_at)}
                        </p>
                      </div>
                    </div>
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[6px] bg-primary px-4 font-label text-[13px] font-medium text-on-primary hover:bg-primary-container"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download Report
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
