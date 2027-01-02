"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MapPin, Star } from "lucide-react";
import { BUSINESS_CONFIG } from "@/lib/config/business";

interface GooglePhotoItem {
  url: string;
  attribution: string;
}

interface GoogleReviewItem {
  authorName: string;
  rating: number;
  relativeTime: string;
  text: string;
}

interface GooglePlacesFeedResponse {
  configured: boolean;
  rating: number | null;
  userRatingCount: number;
  googleMapsUri: string | null;
  photos: GooglePhotoItem[];
  reviews: GoogleReviewItem[];
}

async function fetchGooglePlacesFeed(): Promise<GooglePlacesFeedResponse | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!supabaseUrl) return null;

  const res = await fetch(`${supabaseUrl}/functions/v1/google-places-feed`);
  if (!res.ok) return null;
  return (await res.json()) as GooglePlacesFeedResponse;
}

export function GooglePlacesGallery() {
  const { data } = useQuery({
    queryKey: ["public", "google-places-feed"],
    queryFn: fetchGooglePlacesFeed,
    staleTime: 1000 * 60 * 30,
    retry: 0,
  });

  const mapsUrl =
    data?.googleMapsUri ?? BUSINESS_CONFIG.primaryBranch.directionsUrl;
  const photos = data?.photos ?? [];
  const reviews = (data?.reviews ?? []).filter((r) => r.text.length > 0);
  const hasLiveData = Boolean(data?.configured && (photos.length > 0 || reviews.length > 0));

  return (
    <section className="space-y-6 border-t border-outline-variant pt-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-label text-[12px] font-semibold uppercase tracking-[0.06em] text-secondary">
            Google Updates &amp; Photos
          </p>
          <h2 className="font-display text-[24px] md:text-[30px] font-semibold tracking-[-0.02em] text-primary">
            Our Photo Gallery
          </h2>
          {hasLiveData && data?.rating ? (
            <p className="inline-flex items-center gap-1.5 text-[14px] text-on-surface-variant">
              <Star
                className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-primary tabular-nums">
                {data.rating.toFixed(1)}
              </span>
              <span className="tabular-nums">
                ({data.userRatingCount} Google reviews)
              </span>
            </p>
          ) : (
            <p className="text-[14.5px] text-on-surface-variant max-w-xl">
              Photos and patient reviews from our Math Chowmuhani, Agartala
              centre on Google Maps.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[6px] border border-[#00b7ac] bg-surface-lowest px-4 font-label text-[13px] font-medium text-[#034ea1] hover:bg-gradient-to-r hover:from-[#034ea1] hover:to-[#00b7ac] hover:text-white hover:border-transparent transition-colors whitespace-nowrap"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              View on Google
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ) : null}
          {BUSINESS_CONFIG.justdialUrl ? (
            <a
              href={BUSINESS_CONFIG.justdialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface-lowest px-4 font-label text-[13px] font-medium text-on-surface hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
            >
              Justdial Listing
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>

      {/* Horizontal scrolling gallery synced from Google Places API (New) */}
      {photos.length > 0 ? (
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {photos.map((photo, idx) => (
            <a
              key={photo.url}
              href={mapsUrl ?? photo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative w-[78%] max-w-[340px] sm:w-[300px] shrink-0 snap-start overflow-hidden rounded-[10px] border border-outline-variant bg-surface-low shadow-[0_1px_3px_rgba(3,78,161,0.06)] hover:border-secondary transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={`HealthMax Diagnostic Agartala photo ${idx + 1} (${photo.attribution})`}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </a>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="overflow-hidden rounded-[10px] border border-outline-variant bg-surface-low">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/healthmax-centre.jpg"
              alt="HEALTH MAX Main Centre reception at Math Chowmuhani, Agartala"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="sm:col-span-1 lg:col-span-2 flex flex-col justify-center gap-3 rounded-[10px] border border-outline-variant bg-surface-low p-6">
            <h3 className="font-display text-[18px] font-semibold text-primary">
              Live Google Photos &amp; Reviews Ready to Sync
            </h3>
            <p className="text-[13.5px] leading-relaxed text-on-surface-variant max-w-xl">
              Visit our Google Maps profile to browse all centre photos,
              posters, and patient reviews — or view our verified Justdial
              listing. Once the Google Places API key is connected in Supabase,
              your latest public Google photos and reviews appear here
              automatically.
            </p>
          </div>
        </div>
      )}

      {/* Latest Google Reviews */}
      {reviews.length > 0 ? (
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
          {reviews.slice(0, 3).map((review, idx) => (
            <article
              key={`${review.authorName}-${idx}`}
              className="flex flex-col justify-between gap-3 w-[85%] sm:w-[320px] lg:w-auto shrink-0 snap-start rounded-[10px] border border-outline-variant bg-surface-lowest p-5 shadow-[0_1px_3px_rgba(3,78,161,0.05)]"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: Math.round(review.rating) }).map((_, i) => (
                    <Star
                      key={i}
                      className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-[13.5px] leading-relaxed text-on-surface line-clamp-4">
                  &ldquo;{review.text}&rdquo;
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-outline-variant pt-2.5 text-[12px]">
                <span className="font-semibold text-primary truncate">
                  {review.authorName}
                </span>
                <span className="text-on-surface-variant shrink-0">
                  {review.relativeTime}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
