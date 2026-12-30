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
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";

type TestRow = Database["public"]["Tables"]["diagnostic_tests"]["Row"] & {
  diagnostic_categories: { id: string; name: string } | null;
};

interface TestFormValues {
  name: string;
  code: string;
  category_id: string;
  sample_type: string;
  short_description: string;
  full_description: string;
  preparation_instructions: string;
  report_turnaround_note: string;
  fasting_required: boolean;
  home_collection_available: boolean;
  is_popular: boolean;
  is_active: boolean;
  is_published: boolean;
}

export function DiagnosticTestsManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TestRow | null>(null);
  const [page, setPage] = useState(1);

  const testsQuery = useQuery({
    queryKey: ["admin", "diagnostic_tests"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("diagnostic_tests")
        .select("*, diagnostic_categories(id, name)")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as TestRow[];
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "active_categories_options"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("diagnostic_categories")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } =
    useForm<TestFormValues>();

  function openCreate() {
    setEditing(null);
    reset({
      name: "",
      code: "",
      category_id: categoriesQuery.data?.[0]?.id ?? "",
      sample_type: "",
      short_description: "",
      full_description: "",
      preparation_instructions: "",
      report_turnaround_note: "",
      fasting_required: false,
      home_collection_available: false,
      is_popular: false,
      is_active: true,
      is_published: false,
    });
    setModalOpen(true);
  }

  function openEdit(row: TestRow) {
    setEditing(row);
    reset({
      name: row.name,
      code: row.code,
      category_id: row.category_id,
      sample_type: row.sample_type,
      short_description: row.short_description ?? "",
      full_description: row.full_description ?? "",
      preparation_instructions: row.preparation_instructions ?? "",
      report_turnaround_note: row.report_turnaround_note ?? "",
      fasting_required: row.fasting_required,
      home_collection_available: row.home_collection_available,
      is_popular: row.is_popular,
      is_active: row.is_active,
      is_published: row.is_published,
    });
    setModalOpen(true);
  }

  async function onSubmit(values: TestFormValues) {
    if (!values.category_id) {
      notify("error", "Category required", "Create a diagnostic category first.");
      return;
    }

    const payload = {
      name: values.name.trim(),
      code: values.code.trim().toUpperCase(),
      category_id: values.category_id,
      sample_type: values.sample_type.trim(),
      price_inr: 0,
      short_description: values.short_description.trim() || null,
      full_description: values.full_description.trim() || null,
      preparation_instructions: values.preparation_instructions.trim() || null,
      report_turnaround_note: values.report_turnaround_note.trim() || null,
      fasting_required: values.fasting_required,
      home_collection_available: values.home_collection_available,
      is_popular: values.is_popular,
      is_active: values.is_active,
      is_published: values.is_published,
      currency: "INR",
    };

    const supabase = getSupabaseBrowserClient();
    const { error } = editing
      ? await supabase.from("diagnostic_tests").update(payload).eq("id", editing.id)
      : await supabase.from("diagnostic_tests").insert(payload);

    if (error) {
      notify("error", "Could not save diagnostic test", error.message);
      return;
    }

    notify(
      "success",
      editing ? "Diagnostic test updated" : "Diagnostic test created",
      "Published tests are immediately live at /diagnostic-tests/detail/?id=<UUID>.",
    );
    setModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "diagnostic_tests"] });
    await qc.invalidateQueries({ queryKey: ["admin", "dashboard", "counts"] });
  }

  async function togglePublish(row: TestRow) {
    const { error } = await getSupabaseBrowserClient()
      .from("diagnostic_tests")
      .update({ is_published: !row.is_published })
      .eq("id", row.id);
    if (error) {
      notify("error", "Update failed", error.message);
      return;
    }
    notify("success", row.is_published ? "Moved to draft" : "Test published");
    await qc.invalidateQueries({ queryKey: ["admin", "diagnostic_tests"] });
  }

  const filtered = (testsQuery.data ?? []).filter((t) => {
    const matchSearch = `${t.name} ${t.code}`.toLowerCase().includes(search.toLowerCase());
    const matchCat = !categoryFilter || t.category_id === categoryFilter;
    return matchSearch && matchCat;
  });

  const catOptions = (categoriesQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
  }));

  return (
    <div>
      <AdminPageHeader
        title="Diagnostic Tests"
        description="Manage pathology tests, sample requirements, preparation guidance, and INR pricing."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Test
          </Button>
        }
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={testsQuery.isLoading}
        isError={testsQuery.isError}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        emptyTitle="No diagnostic tests yet"
        emptyDescription="Add diagnostic categories first, then create your pathology test catalogue."
        emptyAction={
          <Button size="sm" onClick={openCreate}>
            Add First Test
          </Button>
        }
        toolbar={
          <FilterBar>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search tests or codes..."
              ariaLabel="Search diagnostic tests"
            />
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-[6px] border border-outline-variant bg-surface-lowest px-2.5 text-[13px]"
            >
              <option value="">All Categories</option>
              {catOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </FilterBar>
        }
        columns={[
          {
            key: "test",
            header: "Test",
            render: (r) => (
              <div>
                <p className="font-medium text-primary-container">{r.name}</p>
                <p className="font-mono text-[11px] text-on-surface-variant">{r.code}</p>
              </div>
            ),
          },
          {
            key: "category",
            header: "Category",
            render: (r) => r.diagnostic_categories?.name ?? "—",
          },
          {
            key: "sample",
            header: "Sample",
            render: (r) => r.sample_type,
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <Badge tone={r.is_published ? "secondary" : "warning"}>
                {r.is_published ? "Published" : "Draft"}
              </Badge>
            ),
          },
          {
            key: "actions",
            header: "Actions",
            className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="inline-flex items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void togglePublish(r)}>
                  {r.is_published ? "Unpublish" : "Publish"}
                </Button>
              </div>
            ),
          },
        ]}
      />

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Diagnostic Test" : "Add Diagnostic Test"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormSection title="Catalogue Details">
            <Input label="Test Name" required {...register("name", { required: true })} />
            <Input label="Code" required placeholder="CBC" {...register("code", { required: true })} />
            <Select
              label="Category"
              required
              options={
                catOptions.length > 0
                  ? catOptions
                  : [{ value: "", label: "Add a category first" }]
              }
              {...register("category_id", { required: true })}
            />
            <Input label="Sample Type" required placeholder="Whole Blood (EDTA)" {...register("sample_type", { required: true })} />
          </FormSection>

          <FormSection title="Patient Information">
            <div className="sm:col-span-2">
              <Input label="Short Description" {...register("short_description")} />
            </div>
            <div className="sm:col-span-2">
              <Textarea label="Full Description" rows={3} {...register("full_description")} />
            </div>
            <Input label="Preparation Instructions" {...register("preparation_instructions")} />
            <Input label="Report Availability" placeholder="e.g. Same day" {...register("report_turnaround_note")} />
          </FormSection>

          <FormSection title="Options & Visibility">
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" {...register("fasting_required")} /> Fasting required</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" {...register("home_collection_available")} /> Home collection available</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" {...register("is_popular")} /> Mark as popular</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" {...register("is_active")} /> Active</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" {...register("is_published")} /> Published on website</label>
          </FormSection>

          <FormActions
            submitLabel={editing ? "Save Changes" : "Create Test"}
            isSubmitting={isSubmitting}
            onCancel={() => setModalOpen(false)}
          />
        </form>
      </AdminModal>
    </div>
  );
}
