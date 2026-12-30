import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd } from "@/components/shared/JsonLd";
import {
  buildBreadcrumbJsonLd,
  type BreadcrumbItem,
} from "@/lib/seo/structured-data";

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  emitJsonLd?: boolean;
}

export function Breadcrumbs({ items, emitJsonLd = true }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      {emitJsonLd ? <JsonLd data={buildBreadcrumbJsonLd(items)} /> : null}
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-on-surface-variant">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.path} className="inline-flex items-center gap-1.5">
              {idx > 0 ? (
                <ChevronRight
                  className="h-3.5 w-3.5 text-outline shrink-0"
                  aria-hidden="true"
                />
              ) : null}
              {isLast ? (
                <span
                  aria-current="page"
                  className="font-medium text-primary-container"
                >
                  {item.name}
                </span>
              ) : (
                <Link
                  href={item.path}
                  className="hover:text-primary-container hover:underline"
                >
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
