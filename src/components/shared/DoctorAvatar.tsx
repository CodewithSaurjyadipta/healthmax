import { cn } from "@/lib/utils/cn";

export interface DoctorAvatarProps {
  name: string;
  photoPath?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getDoctorInitials(fullName: string): string {
  const cleaned = fullName.replace(/^dr\.?\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export function DoctorAvatar({
  name,
  photoPath,
  size = "md",
  className,
}: DoctorAvatarProps) {
  const sizeClass =
    size === "sm"
      ? "h-14 w-14 text-[16px]"
      : size === "lg"
        ? "h-28 w-28 text-[28px]"
        : "h-28 w-28 text-[26px]";

  if (photoPath) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={photoPath}
        alt={`Portrait of ${name}`}
        className={cn(
          "shrink-0 rounded-[8px] border border-outline-variant object-cover object-top bg-surface-low",
          sizeClass,
          className,
        )}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        "shrink-0 rounded-[8px] border border-[#0b3c7c]/15 bg-[#eef4fb] flex flex-col items-center justify-center select-none",
        sizeClass,
        className,
      )}
    >
      <span className="font-display font-semibold tracking-[0.04em] text-[#0b3c7c]">
        {getDoctorInitials(name)}
      </span>
      <span className="mt-1 h-[2px] w-6 rounded-full bg-[#0c7f7e]" aria-hidden="true" />
    </div>
  );
}
