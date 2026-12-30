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

type CategoryRow = Database["public"]["Tables"]["diagnostic_categories"]["Row"];

interface CategoryFormValues {
  name: string;
  description: string;
  display_order: string;
  is_active: boolean;
  is_published: boolean;
}

export function CategoriesManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);

  const query = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("diagnostic_categories")
        .select("*")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } =
    useForm<CategoryFormValues>();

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

  function openEdit(row: CategoryRow) {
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

  async function onSubmit(values: CategoryFormValues) {
    const supabase = getSupabaseBrowserClient();
    const payload = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      display_order: Number(values.display_order) || 0,
      is_active: values.is_active,
      is_published: values.is_published,
    };

    const { error } = editing
      ? await supabase.from("diagnostic_categories").update(payload).eq("id", editing.id)
      : await supabase.from("diagnostic_categories").insert(payload);

    if (error) {
      notify("error", "Could not save category", error.message);
      return;
    }

    notify("success", editing ? "Category updated" : "Category created");
    setModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "categories"] });
    await qc.invalidateQueries({ queryKey: ["admin", "active_categories_options"] });
  }

  async function toggleActive(row: CategoryRow) {
    const { error } = await getSupabaseBrowserClient()
      .from("diagnostic_categories")
      .update({ is_active: !row.is_active })
      .eq("id", row.id);
    if (error) {
      notify("error", "Update failed", error.message);
      return;
    }
    notify("success", row.is_active ? "Category deactivated" : "Category activated");
    await qc.invalidateQueries({ queryKey: ["admin", "categories"] });
    await qc.invalidateQueries({ queryKey: ["admin", "active_categories_options"] });
  }

  const filtered = (query.data ?? []).filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Diagnostic Categories"
        description="Organise pathology and diagnostic tests for catalogue filtering."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Category
          </Button>
        }
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={query.isLoading}
        isError={query.isError}
        emptyTitle="No categories yet"
        emptyDescription="Add diagnostic categories before publishing individual tests."
        emptyAction={
          <Button size="sm" onClick={openCreate}>
            Add First Category
          </Button>
        }
        toolbar={
          <FilterBar>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search categories..."
              ariaLabel="Search categories"
            />
          </FilterBar>
        }
        columns={[
          {
            key: "name",
            header: "Category",
            render: (r) => (
              <p className="font-medium text-primary-container">{r.name}</p>
            ),
          },
          {
            key: "description",
            header: "Description",
            render: (r) => (
              <span className="text-on-surface-variant line-clamp-1 max-w-xs">
                {r.description ?? "—"}
              </span>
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
              <Badge tone={r.is_active ? "success" : "neutral"}>
                {r.is_active ? "Active" : "Inactive"}
              </Badge>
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
        title={editing ? "Edit Category" : "Add Category"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormSection title="Category Details">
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
              Published
            </label>
          </FormSection>
          <FormActions
            submitLabel={editing ? "Save Changes" : "Create Category"}
            isSubmitting={isSubmitting}
            onCancel={() => setModalOpen(false)}
          />
        </form>
      </AdminModal>
    </div>
  );
}
