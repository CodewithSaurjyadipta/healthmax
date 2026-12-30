import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BLOG_POSTS, formatBlogDate } from "@/lib/data/blogs";

export function HomeLatestBlogs() {
  const latestPosts = BLOG_POSTS.slice(0, 3);

  return (
    <section className="space-y-6 border-t border-outline-variant pt-14">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-label text-[12px] font-semibold uppercase tracking-[0.06em] text-secondary">
            Health Guides &amp; Blog
          </p>
          <h2 className="font-display text-[24px] md:text-[30px] font-semibold tracking-[-0.02em] text-primary-container">
            Practical Diagnostic Guides
          </h2>
          <p className="text-[14.5px] text-on-surface-variant max-w-xl">
            Clear, patient-friendly articles on scans, blood tests, and heart
            checks written by HEALTH MAX Main Centre.
          </p>
        </div>
        <Link
          href="/blogs/"
          className="inline-flex items-center gap-1.5 font-label text-[14px] font-medium text-secondary hover:underline whitespace-nowrap shrink-0"
        >
          View all articles
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {latestPosts.map((post) => (
          <Link
            key={post.slug}
            href={`/blogs/post/?id=${encodeURIComponent(post.slug)}`}
            className="group flex flex-col overflow-hidden rounded-[8px] border border-outline-variant bg-surface-lowest transition-colors hover:border-secondary"
          >
            <div className="aspect-[16/9] w-full overflow-hidden bg-surface-low">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.image}
                alt={post.imageAlt}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between gap-3 p-4">
              <div className="space-y-1.5">
                <p className="font-label text-[11.5px] font-medium text-secondary">
                  {post.category}
                </p>
                <h3 className="font-display text-[16px] font-semibold leading-snug text-primary-container group-hover:text-secondary transition-colors line-clamp-2">
                  {post.title}
                </h3>
                <p className="text-[13px] text-on-surface-variant line-clamp-2">
                  {post.excerpt}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-outline-variant pt-2.5 text-[11.5px]">
                <span className="font-medium text-primary-container truncate">
                  {post.author}
                </span>
                <span className="font-mono text-on-surface-variant shrink-0 tabular-nums">
                  {formatBlogDate(post.publishedAt)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
