"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { DataTable, FilterBar, SearchInput } from "@/components/admin/DataTable";
import { AdminModal, ConfirmDialog } from "@/components/admin/Dialogs";
import { AdminPageHeader, FormActions, FormSection } from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils/format";
import type { Database } from "@/types/database.types";

type DoctorRow = Database["public"]["Tables"]["doctors"]["Row"] & {
  specialities: { id: string; name: string } | null;
};

interface DoctorFormValues {
  full_name: string;
  speciality_id: string;
  qualifications: string;
  registration_number: string;
  experience_years: string;
  biography: string;
  consultation_fee_inr: string;
  default_duration_minutes: string;
  is_active: boolean;
  is_published: boolean;
  is_verified: boolean;
}

export function DoctorsManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [specialityFilter, setSpecialityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft" | "inactive">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DoctorRow | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<DoctorRow | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);

  const doctorsQuery = useQuery({
    queryKey: ["admin", "doctors"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctors")
        .select("*, specialities(id, name)")
        .order("full_name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as DoctorRow[];
    },
  });

  const specialitiesQuery = useQuery({
    queryKey: ["admin", "active_specialities_options"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("specialities")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } =
    useForm<DoctorFormValues>();

  function openCreate() {
    setEditing(null);
    setPhotoPath(null);
    reset({
      full_name: "",
      speciality_id: specialitiesQuery.data?.[0]?.id ?? "",
      qualifications: "",
      registration_number: "",
      experience_years: "",
      biography: "",
      consultation_fee_inr: "0",
      default_duration_minutes: "15",
      is_active: true,
      is_published: false,
      is_verified: false,
    });
    setModalOpen(true);
  }

  function openEdit(row: DoctorRow) {
    setEditing(row);
    setPhotoPath(row.photo_path ?? null);
    reset({
      full_name: row.full_name,
      speciality_id: row.speciality_id,
      qualifications: row.qualifications ?? "",
      registration_number: row.registration_number ?? "",
      experience_years: row.experience_years !== null ? String(row.experience_years) : "",
      biography: row.biography ?? "",
      consultation_fee_inr: String(row.consultation_fee_inr),
      default_duration_minutes: String(row.default_duration_minutes),
      is_active: row.is_active,
      is_published: row.is_published,
      is_verified: row.is_verified,
    });
    setModalOpen(true);
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notify("error", "Invalid image", "Upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("error", "Image too large", "Maximum size is 5 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const storageName = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("doctor-photos")
        .upload(storageName, file, {
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        notify("error", "Upload failed", error.message);
        return;
      }
      const { data } = supabase.storage
        .from("doctor-photos")
        .getPublicUrl(storageName);
      setPhotoPath(data.publicUrl);
      notify("success", "Photo uploaded", "Click Save Doctor to apply the change.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function onSubmit(values: DoctorFormValues) {
    if (!values.speciality_id) {
      notify("error", "Speciality required", "Create a speciality first.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const payload = {
      full_name: values.full_name.trim(),
      speciality_id: values.speciality_id,
      qualifications: values.qualifications.trim() || null,
      registration_number: values.registration_number.trim() || null,
      experience_years: values.experience_years ? Number(values.experience_years) : null,
      biography: values.biography.trim() || null,
      photo_path: photoPath,
      consultation_fee_inr: Number(values.consultation_fee_inr) || 0,
      default_duration_minutes: Number(values.default_duration_minutes) || 15,
      is_active: values.is_active,
      is_published: values.is_published,
      is_verified: values.is_verified,
    };

    const { error } = editing
      ? await supabase.from("doctors").update(payload).eq("id", editing.id)
      : await supabase.from("doctors").insert(payload);

    if (error) {
      notify("error", "Could not save doctor", error.message);
      return;
    }

    notify(
      "success",
      editing ? "Doctor updated" : "Doctor created",
      "Published doctors are immediately live at /doctors/profile/?id=<UUID>.",
    );
    setModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "doctors"] });
    await qc.invalidateQueries({ queryKey: ["admin", "dashboard", "counts"] });
  }

  async function togglePublish(row: DoctorRow) {
    const { error } = await getSupabaseBrowserClient()
      .from("doctors")
      .update({ is_published: !row.is_published })
      .eq("id", row.id);
    if (error) {
      notify("error", "Update failed", error.message);
      return;
    }
    notify("success", row.is_published ? "Doctor unpublished" : "Doctor published");
    await qc.invalidateQueries({ queryKey: ["admin", "doctors"] });
  }

  async function confirmDeactivate() {
    if (!confirmTarget) return;
    const { error } = await getSupabaseBrowserClient()
      .from("doctors")
      .update({ is_active: !confirmTarget.is_active })
      .eq("id", confirmTarget.id);
    if (error) {
      notify("error", "Update failed", error.message);
      return;
    }
    notify(
      "success",
      confirmTarget.is_active ? "Doctor deactivated" : "Doctor activated",
    );
    setConfirmTarget(null);
    await qc.invalidateQueries({ queryKey: ["admin", "doctors"] });
  }

  const filtered = (doctorsQuery.data ?? []).filter((d) => {
    const matchSearch = d.full_name.toLowerCase().includes(search.toLowerCase());
    const matchSpec = !specialityFilter || d.speciality_id === specialityFilter;
    const matchStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "published"
          ? d.is_published && d.is_active
          : statusFilter === "draft"
            ? !d.is_published && d.is_active
            : !d.is_active;
    return matchSearch && matchSpec && matchStatus;
  });

  const specialityOptions = (specialitiesQuery.data ?? []).map((s) => ({
    value: s.id,
    label: s.name,
  }));

  return (
    <div>
      <AdminPageHeader
        title="Doctors"
        description="Manage physician directory records (no login accounts required for doctors)."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Doctor
          </Button>
        }
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={doctorsQuery.isLoading}
        isError={doctorsQuery.isError}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        emptyTitle="No doctors found"
        emptyDescription="Add verified physicians once specialities are created."
        emptyAction={
          <Button size="sm" onClick={openCreate}>
            Add First Doctor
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
              placeholder="Search doctors..."
              ariaLabel="Search doctors"
            />
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by speciality"
                value={specialityFilter}
                onChange={(e) => {
                  setSpecialityFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-[6px] border border-outline-variant bg-surface-lowest px-2.5 text-[13px]"
              >
                <option value="">All Specialities</option>
                {specialityOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as typeof statusFilter);
                  setPage(1);
                }}
                className="h-9 rounded-[6px] border border-outline-variant bg-surface-lowest px-2.5 text-[13px]"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </FilterBar>
        }
        columns={[
          {
            key: "doctor",
            header: "Doctor",
            render: (r) => (
              <div className="flex items-center gap-3">
                <DoctorAvatar
                  name={r.full_name}
                  photoPath={r.photo_path}
                  size="sm"
                  className="h-10 w-10 text-[13px]"
                />
                <div className="min-w-0">
                  <p className="font-medium text-primary-container truncate">
                    {r.full_name}
                  </p>
                  {r.qualifications ? (
                    <p className="text-[12px] text-on-surface-variant truncate">
                      {r.qualifications}
                    </p>
                  ) : null}
                </div>
              </div>
            ),
          },
          {
            key: "speciality",
            header: "Speciality",
            render: (r) => r.specialities?.name ?? "—",
          },
          {
            key: "fee",
            header: "Consultation Fee",
            render: (r) => (
              <span className="font-mono tabular-nums">
                {formatINR(Number(r.consultation_fee_inr))}
              </span>
            ),
          },
          {
            key: "publication",
            header: "Publication",
            render: (r) => (
              <Badge tone={r.is_published ? "secondary" : "warning"}>
                {r.is_published ? "Published" : "Draft"}
              </Badge>
            ),
          },
          {
            key: "active",
            header: "Active",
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
              <div className="inline-flex items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void togglePublish(r)}>
                  {r.is_published ? "Unpublish" : "Publish"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmTarget(r)}
                >
                  {r.is_active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            ),
          },
        ]}
      />

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Doctor" : "Add Doctor"}
        description="Doctor records power public profiles and guest booking (no doctor login account required)."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormSection title="Profile Picture">
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
              <DoctorAvatar
                name={editing?.full_name || "Doctor"}
                photoPath={photoPath}
                size="sm"
                className="h-20 w-20 text-[20px]"
              />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingPhoto
                      ? "Uploading…"
                      : photoPath
                        ? "Change Photo"
                        : "Upload Photo"}
                  </Button>
                  {photoPath ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPhotoPath(null)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </Button>
                  ) : null}
                </div>
                <p className="text-[12px] text-on-surface-variant">
                  PNG, JPEG, or WebP · Max 5 MB. Leave empty to show initials avatar.
                </p>
              </div>
            </div>
          </FormSection>

          <FormSection title="Identity & Speciality">
            <Input label="Full Name" required {...register("full_name", { required: true })} />
            <Select
              label="Speciality"
              required
              options={
                specialityOptions.length > 0
                  ? specialityOptions
                  : [{ value: "", label: "Add a speciality first" }]
              }
              {...register("speciality_id", { required: true })}
            />
            <Input label="Qualifications" placeholder="Verified degrees only" {...register("qualifications")} />
          </FormSection>

          <FormSection title="Registration & Consultation">
            <Input label="Medical Reg. Number (verified only)" {...register("registration_number")} />
            <Input label="Experience (years)" type="number" min="0" {...register("experience_years")} />
            <Input label="Consultation Fee (INR)" type="number" min="0" {...register("consultation_fee_inr")} />
            <Input label="Default Duration (minutes)" type="number" min="5" max="120" {...register("default_duration_minutes")} />
            <div className="sm:col-span-2">
              <Textarea label="Professional Biography" rows={3} {...register("biography")} />
            </div>
          </FormSection>

          <FormSection title="Status">
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_active")} />
              Active
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_published")} />
              Published on website
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface">
              <input type="checkbox" {...register("is_verified")} />
              Verified Physician (enables Physician JSON-LD)
            </label>
          </FormSection>

          <FormActions
            submitLabel={editing ? "Save Changes" : "Create Doctor"}
            isSubmitting={isSubmitting}
            onCancel={() => setModalOpen(false)}
          />
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.is_active ? "Deactivate doctor?" : "Activate doctor?"}
        description={
          confirmTarget?.is_active
            ? `Deactivating ${confirmTarget.full_name} removes them from public booking until reactivated.`
            : `Reactivate ${confirmTarget?.full_name ?? "this doctor"}?`
        }
        confirmLabel={confirmTarget?.is_active ? "Deactivate" : "Activate"}
        destructive={Boolean(confirmTarget?.is_active)}
        onConfirm={() => void confirmDeactivate()}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
