"use client";

import Link from "next/link";
import { ArrowRight, Building2, Clock, Search } from "lucide-react";
import { useMemo, useState } from "react";
import {
  BLOG_CATEGORIES,
  BLOG_POSTS,
  formatBlogDate,
  type BlogPost,
} from "@/lib/data/blogs";
import { cn } from "@/lib/utils/cn";

function FeaturedBlogCard({ post }: { post: BlogPost }) {
  return (
    <Link
      href={`/blogs/post/?id=${encodeURIComponent(post.slug)}`}
      className="group grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-[10px] border border-outline-variant bg-surface-lowest transition-colors hover:border-secondary"
    >
      <div className="lg:col-span-7 overflow-hidden bg-surface-low">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.image}
          alt={post.imageAlt}
          className="h-64 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] lg:h-full lg:min-h-[340px]"
        />
      </div>
      <div className="lg:col-span-5 flex flex-col justify-between p-6 md:p-8 gap-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="inline-flex items-center rounded-[4px] bg-secondary/10 px-2.5 py-0.5 font-label font-medium text-secondary">
              {post.category}
            </span>
            <span className="font-mono text-on-surface-variant">Featured</span>
          </div>
          <h2 className="font-display text-[22px] md:text-[26px] font-semibold leading-snug text-primary-container group-hover:text-secondary transition-colors">
            {post.title}
          </h2>
          <p className="text-[14.5px] leading-relaxed text-on-surface-variant">
            {post.excerpt}
          </p>
        </div>

        <div className="space-y-4 border-t border-outline-variant pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary-container">
              <Building2 className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />
              {post.author}
            </span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {post.readTimeMinutes} min · {formatBlogDate(post.publishedAt)}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-label text-[13.5px] font-medium text-primary-container group-hover:text-secondary">
            Read Article
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function BlogCard({ post }: { post: BlogPost }) {
  return (
    <Link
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
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-label font-medium text-secondary">
              {post.category}
            </span>
            <span className="font-mono text-on-surface-variant tabular-nums">
              {post.readTimeMinutes} min read
            </span>
          </div>
          <h3 className="font-display text-[17px] font-semibold leading-snug text-primary-container group-hover:text-secondary transition-colors line-clamp-2">
            {post.title}
          </h3>
          <p className="text-[13.5px] leading-relaxed text-on-surface-variant line-clamp-3">
            {post.excerpt}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-outline-variant pt-3 text-[12px]">
          <span className="font-medium text-primary-container truncate">
            {post.author}
          </span>
          <span className="font-mono text-on-surface-variant shrink-0 tabular-nums">
            {formatBlogDate(post.publishedAt)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function BlogsExplorer() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [search, setSearch] = useState("");

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BLOG_POSTS.filter((post) => {
      const matchesCategory =
        selectedCategory === "All" || post.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, search]);

  const showFeatured =
    selectedCategory === "All" && !search.trim() && filteredPosts.length > 0;
  const featuredPost = showFeatured
    ? (filteredPosts.find((p) => p.featured) ?? filteredPosts[0])
    : undefined;
  const gridPosts = featuredPost
    ? filteredPosts.filter((p) => p.slug !== featuredPost.slug)
    : filteredPosts;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="w-full max-w-md space-y-1.5">
          <label
            htmlFor="blogs-search"
            className="block font-label text-[13px] font-medium text-on-surface"
          >
            Search health articles
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
            />
            <input
              id="blogs-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ECG, CT scan, blood test, FibroScan..."
              className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            />
          </div>
        </div>
        <p className="text-[13px] text-on-surface-variant font-mono tabular-nums">
          {filteredPosts.length}{" "}
          {filteredPosts.length === 1 ? "article" : "articles"} · By{" "}
          <span className="font-sans font-medium text-primary-container">
            HEALTH MAX Main Centre
          </span>
        </p>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter articles by category"
      >
        {BLOG_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={cn(
              "rounded-[6px] border px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
              selectedCategory === category
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-low",
            )}
          >
            {category}
          </button>
        ))}
      </div>

      {featuredPost ? <FeaturedBlogCard post={featuredPost} /> : null}

      {gridPosts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {gridPosts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      ) : !featuredPost ? (
        <div className="rounded-[8px] border border-outline-variant bg-surface-lowest p-10 text-center space-y-2">
          <p className="font-display text-[18px] font-semibold text-primary-container">
            No matching articles found
          </p>
          <p className="text-[14px] text-on-surface-variant">
            Try clearing your search or choosing another category.
          </p>
        </div>
      ) : null}
    </div>
  );
}
