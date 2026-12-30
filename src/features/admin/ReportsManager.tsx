"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import { AdminPageHeader } from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatClinicalDateTime } from "@/lib/utils/format";

interface ReportLinkRow {
  id: string;
  patient_phone: string;
  phone_normalized: string | null;
  patient_name: string | null;
  title: string;
  source_type: string;
  external_url: string | null;
  storage_path: string | null;
  file_name: string | null;
  created_at: string;
}

function getReportDownloadUrl(row: ReportLinkRow): string | null {
  if (row.source_type === "gdrive") return row.external_url;
  if (row.storage_path) {
    const { data } = getSupabaseBrowserClient()
      .storage.from("report-uploads")
      .getPublicUrl(row.storage_path);
    return data.publicUrl;
  }
  return null;
}

export function ReportsManager() {
  const qc = useQueryClient();
  const { notify } = useToast();

  const [sourceType, setSourceType] = useState<"gdrive" | "upload">("gdrive");
  const [phone, setPhone] = useState("");
  const [patientName, setPatientName] = useState("");
  const [title, setTitle] = useState("");
  const [gdriveUrl, setGdriveUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ReportLinkRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reportsQuery = useQuery({
    queryKey: ["admin", "patient_report_links"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("patient_report_links")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ReportLinkRow[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = reportsQuery.data ?? [];
    if (!q) return list;
    return list.filter(
      (r) =>
        r.patient_phone.toLowerCase().includes(q) ||
        (r.patient_name ?? "").toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q),
    );
  }, [reportsQuery.data, search]);

  async function handleAddReport(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      notify("error", "Enter a valid 10-digit patient phone number.");
      return;
    }
    if (!title.trim()) {
      notify("error", "Enter a report title (e.g. CBC Blood Test).");
      return;
    }

    if (sourceType === "gdrive") {
      const trimmedUrl = gdriveUrl.trim();
      if (!/^https?:\/\//i.test(trimmedUrl)) {
        notify("error", "Enter a valid Google Drive link starting with https://");
        return;
      }
    } else if (!selectedFile) {
      notify("error", "Please select a PDF, PNG, or JPEG file to upload.");
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      let storagePath: string | null = null;
      let fileName: string | null = null;

      if (sourceType === "upload" && selectedFile) {
        if (selectedFile.size > 15 * 1024 * 1024) {
          notify("error", "File must be 15 MB or smaller.");
          return;
        }
        const ext = selectedFile.name.split(".").pop()?.toLowerCase() || "pdf";
        storagePath = `${crypto.randomUUID()}.${ext}`;
        fileName = selectedFile.name;

        const uploadRes = await supabase.storage
          .from("report-uploads")
          .upload(storagePath, selectedFile, {
            contentType: selectedFile.type || "application/pdf",
            upsert: false,
          });
        if (uploadRes.error) {
          notify("error", uploadRes.error.message || "File upload failed.");
          return;
        }
      }

      const { error } = await supabase.from("patient_report_links").insert({
        patient_phone: digits.slice(-10),
        patient_name: patientName.trim() || null,
        title: title.trim(),
        source_type: sourceType,
        external_url: sourceType === "gdrive" ? gdriveUrl.trim() : null,
        storage_path: storagePath,
        file_name: fileName,
      });

      if (error) {
        notify("error", error.message || "Could not save report link.");
        return;
      }

      setPhone("");
      setPatientName("");
      setTitle("");
      setGdriveUrl("");
      setSelectedFile(null);
      notify("success", "Report linked to phone number.");
      await qc.invalidateQueries({ queryKey: ["admin", "patient_report_links"] });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (deleteTarget.storage_path) {
        await supabase.storage
          .from("report-uploads")
          .remove([deleteTarget.storage_path]);
      }
      const { error } = await supabase
        .from("patient_report_links")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) {
        notify("error", error.message || "Could not delete report.");
        return;
      }
      notify("success", "Report removed.");
      setDeleteTarget(null);
      await qc.invalidateQueries({ queryKey: ["admin", "patient_report_links"] });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Lab Reports"
        description="Upload a report file or paste a Google Drive link and attach it directly to a patient phone number."
      />

      <Card padding="lg">
        <form onSubmit={(e) => void handleAddReport(e)} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[17px] font-semibold text-primary-container">
              Add New Report Link
            </h2>
            <div className="inline-flex rounded-[6px] border border-outline-variant bg-surface-low p-1">
              <button
                type="button"
                onClick={() => setSourceType("gdrive")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-[12px] font-label font-medium cursor-pointer",
                  sourceType === "gdrive"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-primary-container",
                )}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Google Drive Link
              </button>
              <button
                type="button"
                onClick={() => setSourceType("upload")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-[12px] font-label font-medium cursor-pointer",
                  sourceType === "upload"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-primary-container",
                )}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload File
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="Patient Phone Number"
              placeholder="e.g. 9876543210"
              inputMode="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Patient Name (optional)"
              placeholder="e.g. Rahul Das"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
            />
            <Input
              label="Report Title"
              placeholder="e.g. CBC Blood Report"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {sourceType === "gdrive" ? (
            <Input
              label="Google Drive / Report URL"
              type="url"
              placeholder="https://drive.google.com/file/d/..."
              required
              value={gdriveUrl}
              onChange={(e) => setGdriveUrl(e.target.value)}
            />
          ) : (
            <div className="space-y-1.5">
              <label className="block font-label text-[13px] font-medium text-on-surface">
                Upload PDF, PNG, or JPEG (max 15 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[13px] text-on-surface-variant file:mr-3 file:rounded-[6px] file:border file:border-outline-variant file:bg-surface-low file:px-3 file:py-2 file:text-[13px] file:font-medium file:text-primary-container hover:file:bg-surface-high/60"
              />
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {saving ? "Saving…" : "Save & Link Report"}
            </Button>
          </div>
        </form>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-outline-variant px-5 py-4">
          <h2 className="font-display text-[16px] font-semibold text-primary-container">
            Linked Reports ({filtered.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone, name, or title"
              className="h-9 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3 text-[13px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none"
            />
          </div>
        </div>

        {reportsQuery.isLoading ? (
          <p className="p-6 text-center text-[13px] text-on-surface-variant">
            Loading reports…
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-on-surface-variant">
            No linked lab reports yet. Add your first report above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-surface-low border-b border-outline-variant text-[11px] font-label uppercase tracking-[0.04em] text-on-surface-variant">
                <tr>
                  <th className="px-4 py-2.5">Report</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Phone</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Added</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map((row) => {
                  const href = getReportDownloadUrl(row);
                  return (
                    <tr key={row.id} className="hover:bg-surface-low/40">
                      <td className="px-4 py-3 font-medium text-primary-container">
                        <div className="flex items-center gap-2">
                          <FileText
                            className="h-4 w-4 text-secondary shrink-0"
                            aria-hidden="true"
                          />
                          <span>{row.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant">
                        {row.patient_name || "—"}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-primary-container">
                        {row.patient_phone}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            row.source_type === "gdrive" ? "secondary" : "primary"
                          }
                        >
                          {row.source_type === "gdrive" ? "Google Drive" : "Uploaded"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-on-surface-variant whitespace-nowrap">
                        {formatClinicalDateTime(row.created_at)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-outline-variant bg-surface-lowest px-2.5 text-[12px] font-medium text-primary-container hover:bg-surface-low"
                            >
                              Open
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-outline-variant text-[#93000a] hover:bg-error-container cursor-pointer"
                            aria-label={`Delete ${row.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Report Link"
        description={`Remove "${deleteTarget?.title ?? ""}" linked to ${deleteTarget?.patient_phone ?? ""}?`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
