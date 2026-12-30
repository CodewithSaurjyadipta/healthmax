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
import { Input, Textarea } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";

type SpecialityRow = Database["public"]["Tables"]["specialities"]["Row"];

interface SpecialityFormValues {
  name: string;
  description: string;
  display_order: string;
  is_active: boolean;
  is_published: boolean;
}

export function SpecialitiesManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SpecialityRow | null>(null);

  const query = useQuery({
    queryKey: ["admin", "specialities"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("specialities")
        .select("*")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } =
    useForm<SpecialityFormValues>();

  function openCreate() {
    setEditing(null);
    reset({
      name: "",
      description: "",
      display_order: "0",
      is_active: true,
      is_published: true,
    });
    setModalOpen(true);
  }

  function openEdit(row: SpecialityRow) {
    setEditing(row);
    reset({
      name: row.name,
      description: row.description ?? "",
      display_order: String(row.display_order),
      is_active: row.is_active,
      is_published: row.is_published,
    });
    setModalOpen(true);
  }

  async function onSubmit(values: SpecialityFormValues) {
    const supabase = getSupabaseBrowserClient();
    const payload = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      display_order: Number(values.display_order) || 0,
      is_active: values.is_active,
      is_published: values.is_published,
    };

    const { error } = editing
      ? await supabase.from("specialities").update(payload).eq("id", editing.id)
      : await supabase.from("specialities").insert(payload);

    if (error) {
      notify("error", "Could not save speciality", error.message);
      return;
    }

    notify("success", editing ? "Speciality updated" : "Speciality created");
    setModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "specialities"] });
    await qc.invalidateQueries({ queryKey: ["admin", "active_specialities_options"] });
    await qc.invalidateQueries({ queryKey: ["admin", "dashboard", "counts"] });
  }

  async function toggleActive(row: SpecialityRow) {
    const { error } = await getSupabaseBrowserClient()
      .from("specialities")
      .update({ is_active: !row.is_active })
      .eq("id", row.id);
    if (error) {
      notify("error", "Update failed", error.message);
      return;
    }
    notify("success", row.is_active ? "Speciality deactivated" : "Speciality activated");
    await qc.invalidateQueries({ queryKey: ["admin", "specialities"] });
    await qc.invalidateQueries({ queryKey: ["admin", "active_specialities_options"] });
  }

  const filtered = (query.data ?? []).filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Specialities"
        description="Manage medical specialities assigned to consulting physicians."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Speciality
          </Button>
        }
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={query.isLoading}
        isError={query.isError}
        emptyTitle="No specialities yet"
        emptyDescription="Add medical specialities before creating doctor profiles."
        emptyAction={
          <Button size="sm" onClick={openCreate}>
            Add First Speciality
          </Button>
        }
        toolbar={
          <FilterBar>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search specialities..."
              ariaLabel="Search specialities"
            />
          </FilterBar>
        }
        columns={[
          {
            key: "name",
            header: "Speciality",
            render: (r) => (
              <p className="font-medium text-primary-container">{r.name}</p>
            ),
          },
          {
            key: "order",
            header: "Order",
            render: (r) => <span className="font-mono tabular-nums">{r.display_order}</span>,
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
            className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="inline-flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void toggleActive(r)}>
                  {r.is_active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            ),
          },
        ]}
      />

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Speciality" : "Add Speciality"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormSection title="Speciality Details">
            <Input label="Name" required {...register("name", { required: true })} />
            <Input label="Display Order" type="number" {...register("display_order")} />
            <div className="sm:col-span-2">
              <Textarea label="Description" rows={3} {...register("description")} />
            </div>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_active")} />
              Active
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_published")} />
              Published on website
            </label>
          </FormSection>
          <FormActions
            submitLabel={editing ? "Save Changes" : "Create Speciality"}
            isSubmitting={isSubmitting}
            onCancel={() => setModalOpen(false)}
          />
        </form>
      </AdminModal>
    </div>
  );
}
