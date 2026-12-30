"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Building2, Calendar, Clock } from "lucide-react";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { EmptyState } from "@/components/shared/StateViews";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import {
  BLOG_POSTS,
  formatBlogDate,
  getBlogBySlug,
} from "@/lib/data/blogs";

function BlogPostContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("id") ?? "";
  const post = getBlogBySlug(slug);

  if (!post) {
    return (
      <EmptyState
        title="Article not found"
        description="Please browse our published health guides and diagnostic articles."
        action={
          <ButtonLink href="/blogs/" variant="outline">
            Back to Blogs
          </ButtonLink>
        }
      />
    );
  }

  const relatedPosts = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <article className="space-y-10">
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Blogs", path: "/blogs/" },
            { name: post.title, path: `/blogs/post/?id=${post.slug}` },
          ]}
          emitJsonLd={false}
        />

        <Link
          href="/blogs/"
          className="inline-flex items-center gap-1.5 font-label text-[13px] font-medium text-secondary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Blogs
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-8 space-y-6">
          <header className="space-y-4">
            <span className="inline-flex items-center rounded-[4px] bg-secondary/10 px-2.5 py-0.5 font-label text-[12px] font-medium text-secondary">
              {post.category}
            </span>
            <h1 className="font-display text-[28px] md:text-[38px] font-semibold leading-[1.18] tracking-[-0.02em] text-primary-container">
              {post.title}
            </h1>
            <p className="text-[16px] md:text-[17px] leading-relaxed text-on-surface-variant">
              {post.excerpt}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-outline-variant py-3 text-[13px] text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5 font-medium text-primary-container">
                <Building2 className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                {post.author}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] tabular-nums">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {formatBlogDate(post.publishedAt)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] tabular-nums">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {post.readTimeMinutes} min read
              </span>
            </div>
          </header>

          <div className="overflow-hidden rounded-[10px] border border-outline-variant bg-surface-low">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.image}
              alt={post.imageAlt}
              className="aspect-[16/9] w-full object-cover"
            />
          </div>

          <div className="rounded-[8px] border border-secondary/30 bg-secondary/5 p-5 space-y-1.5">
            <p className="font-label text-[12px] font-semibold uppercase tracking-[0.05em] text-secondary">
              Key Takeaway
            </p>
            <p className="text-[14.5px] leading-relaxed text-primary-container">
              {post.keyTakeaway}
            </p>
          </div>

          <div className="space-y-7 pt-2">
            {post.sections.map((section) => (
              <section key={section.heading} className="space-y-3">
                <h2 className="font-display text-[21px] md:text-[23px] font-semibold text-primary-container">
                  {section.heading}
                </h2>
                {section.paragraphs.map((para, idx) => (
                  <p
                    key={idx}
                    className="text-[15.5px] leading-[1.7] text-on-surface"
                  >
                    {para}
                  </p>
                ))}
                {section.bullets ? (
                  <ul className="list-disc pl-5 space-y-1.5 text-[15px] leading-relaxed text-on-surface">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-outline-variant pt-5">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-[4px] border border-outline-variant bg-surface-low px-2.5 py-1 text-[12px] text-on-surface-variant"
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="rounded-[6px] bg-surface-low px-4 py-3 text-[12.5px] leading-relaxed text-on-surface-variant">
            <strong className="text-primary-container">Medical Note:</strong>{" "}
            This article is prepared by {post.author} for general patient
            awareness and does not replace personalised medical advice from a
            qualified doctor.
          </p>
        </div>

        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <Card padding="lg" className="space-y-4">
            <div className="space-y-1">
              <p className="font-label text-[11.5px] font-semibold uppercase tracking-[0.05em] text-secondary">
                Authored By
              </p>
              <p className="font-display text-[17px] font-semibold text-primary-container">
                {post.author}
              </p>
              <p className="text-[13px] text-on-surface-variant">
                {BUSINESS_CONFIG.primaryBranch.addressLine}
              </p>
              <p className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                {BUSINESS_CONFIG.hoursPlaceholder}
              </p>
            </div>

            <div className="border-t border-outline-variant pt-4 space-y-2.5">
              {post.ctaMode === "doctor" ? (
                <ButtonLink href="/doctors/" fullWidth size="lg">
                  {post.ctaLabel ?? "Book Doctor Consultation"}
                </ButtonLink>
              ) : (
                <WhatsAppBookingButton
                  message={`Hello HEALTH MAX, I read your blog "${post.title}" and would like to enquire about booking.`}
                  label={post.ctaLabel ?? "Enquire on WhatsApp"}
                  fullWidth
                  size="lg"
                />
              )}
              <ButtonLink href="/diagnostic-tests/" variant="outline" fullWidth>
                Browse Diagnostic Tests
              </ButtonLink>
            </div>
          </Card>
        </aside>
      </div>

      <section className="border-t border-outline-variant pt-10 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[22px] font-semibold text-primary-container">
            More from HEALTH MAX Blog
          </h2>
          <Link
            href="/blogs/"
            className="font-label text-[13.5px] font-medium text-secondary hover:underline whitespace-nowrap"
          >
            View all
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {relatedPosts.map((item) => (
            <Link
              key={item.slug}
              href={`/blogs/post/?id=${encodeURIComponent(item.slug)}`}
              className="group flex flex-col overflow-hidden rounded-[8px] border border-outline-variant bg-surface-lowest hover:border-secondary transition-colors"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-surface-low">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 space-y-1.5">
                <p className="font-label text-[11.5px] font-medium text-secondary">
                  {item.category}
                </p>
                <h3 className="font-display text-[15.5px] font-semibold leading-snug text-primary-container group-hover:text-secondary line-clamp-2">
                  {item.title}
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  {item.author} · {formatBlogDate(item.publishedAt)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </article>
  );
}

export default function BlogPostPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-8 md:py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <BlogPostContent />
      </Suspense>
    </div>
  );
}
