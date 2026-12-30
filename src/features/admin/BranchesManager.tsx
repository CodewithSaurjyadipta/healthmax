"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { DataTable, FilterBar, SearchInput } from "@/components/admin/DataTable";
import { AdminModal } from "@/components/admin/Dialogs";
import { AdminPageHeader, FormActions, FormSection } from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";

type BranchRow = Database["public"]["Tables"]["branches"]["Row"];

interface BranchFormValues {
  name: string;
  code: string;
  address_line: string;
  city: string;
  state: string;
  pin_code: string;
  phone: string;
  email: string;
  opening_hours_summary: string;
  directions_url: string;
  is_active: boolean;
  is_published: boolean;
  is_verified: boolean;
}

export function BranchesManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BranchRow | null>(null);

  const query = useQuery({
    queryKey: ["admin", "branches"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("branches")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } =
    useForm<BranchFormValues>();

  function openCreate() {
    setEditing(null);
    reset({
      name: "",
      code: "",
      address_line: "",
      city: "",
      state: "",
      pin_code: "",
      phone: "",
      email: "",
      opening_hours_summary: "",
      directions_url: "",
      is_active: true,
      is_published: false,
      is_verified: false,
    });
    setModalOpen(true);
  }

  function openEdit(row: BranchRow) {
    setEditing(row);
    reset({
      name: row.name,
      code: row.code,
      address_line: row.address_line ?? "",
      city: row.city ?? "",
      state: row.state ?? "",
      pin_code: row.pin_code ?? "",
      phone: row.phone ?? "",
      email: row.email ?? "",
      opening_hours_summary: row.opening_hours_summary ?? "",
      directions_url: row.directions_url ?? "",
      is_active: row.is_active,
      is_published: row.is_published,
      is_verified: row.is_verified,
    });
    setModalOpen(true);
  }

  async function onSubmit(values: BranchFormValues) {
    const supabase = getSupabaseBrowserClient();
    const payload = {
      name: values.name.trim(),
      code: values.code.trim().toUpperCase(),
      address_line: values.address_line.trim() || null,
      city: values.city.trim() || null,
      state: values.state.trim() || null,
      pin_code: values.pin_code.trim() || null,
      phone: values.phone.trim() || null,
      email: values.email.trim() || null,
      opening_hours_summary: values.opening_hours_summary.trim() || null,
      directions_url: values.directions_url.trim() || null,
      timezone: "Asia/Kolkata",
      is_active: values.is_active,
      is_published: values.is_published,
      is_verified: values.is_verified,
    };

    const { error } = editing
      ? await supabase.from("branches").update(payload).eq("id", editing.id)
      : await supabase.from("branches").insert(payload);

    if (error) {
      notify("error", "Could not save branch", error.message);
      return;
    }

    notify("success", editing ? "Branch updated" : "Branch created");
    setModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "branches"] });
    await qc.invalidateQueries({ queryKey: ["admin", "dashboard", "counts"] });
  }

  const filtered = (query.data ?? []).filter((r) =>
    `${r.name} ${r.city ?? ""} ${r.code}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Branches"
        description="Configure Health Max physical locations, contact details, and operating hours (Asia/Kolkata)."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Branch
          </Button>
        }
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={query.isLoading}
        isError={query.isError}
        emptyTitle="No branches configured yet"
        emptyDescription="Add your real Health Max centre details to enable doctor assignments and scheduling."
        emptyAction={
          <Button size="sm" onClick={openCreate}>
            Add First Branch
          </Button>
        }
        toolbar={
          <FilterBar>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search branches..."
              ariaLabel="Search branches"
            />
          </FilterBar>
        }
        columns={[
          {
            key: "branch",
            header: "Branch",
            render: (r) => (
              <div>
                <p className="font-medium text-primary-container">{r.name}</p>
                <p className="font-mono text-[11px] text-on-surface-variant">{r.code}</p>
              </div>
            ),
          },
          {
            key: "location",
            header: "Location",
            render: (r) => (
              <span className="text-on-surface-variant">
                {[r.city, r.state, r.pin_code].filter(Boolean).join(", ") || "—"}
              </span>
            ),
          },
          {
            key: "contact",
            header: "Contact",
            render: (r) => (
              <span className="font-mono text-[12px] tabular-nums">
                {r.phone ?? "—"}
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <div className="flex gap-1.5">
                <Badge tone={r.is_active ? "success" : "neutral"}>
                  {r.is_active ? "Active" : "Inactive"}
                </Badge>
                <Badge tone={r.is_published ? "secondary" : "warning"}>
                  {r.is_published ? "Published" : "Draft"}
                </Badge>
              </div>
            ),
          },
          {
            key: "actions",
            header: "Actions",
            className: "text-right",
            render: (r) => (
              <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
            ),
          },
        ]}
      />

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Branch" : "Add Branch"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormSection title="Identity">
            <Input label="Branch Name" required {...register("name", { required: true })} />
            <Input label="Code" required placeholder="MAIN" {...register("code", { required: true })} />
          </FormSection>
          <FormSection title="Address & Contact">
            <div className="sm:col-span-2">
              <Input label="Street Address" {...register("address_line")} />
            </div>
            <Input label="City" {...register("city")} />
            <Input label="State" {...register("state")} />
            <Input label="PIN Code" {...register("pin_code")} />
            <Input label="Contact Phone" {...register("phone")} />
            <Input label="Email" type="email" {...register("email")} />
            <Input label="Opening Hours Summary" {...register("opening_hours_summary")} />
            <div className="sm:col-span-2">
              <Input label="Google Maps Directions URL" {...register("directions_url")} />
            </div>
          </FormSection>
          <FormSection title="Visibility">
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_active")} />
              Active
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_published")} />
              Published on public site
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_verified")} />
              Verified NAP (enables LocalBusiness JSON-LD)
            </label>
          </FormSection>
          <FormActions
            submitLabel={editing ? "Save Changes" : "Create Branch"}
            isSubmitting={isSubmitting}
            onCancel={() => setModalOpen(false)}
          />
        </form>
      </AdminModal>
    </div>
  );
}
