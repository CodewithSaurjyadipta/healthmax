const PHOTO_NAME_RE = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;
const PLACE_ID_RE = /^[A-Za-z0-9_-]+$/;

const DEFAULT_SEARCH_QUERY =
  "HealthMax Diagnostic Math Chowmuhani Agartala Tripura 799004";

let cachedPlaceId: string | null = null;

function parseAllowedOrigins(): string[] {
  const raw =
    Deno.env.get("ALLOWED_ORIGINS") ??
    "https://healthmaxdiagnostic.com,https://www.healthmaxdiagnostic.com,http://localhost:3000,http://127.0.0.1:3000";
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = parseAllowedOrigins();
  const allowOrigin =
    origin && allowed.includes(origin)
      ? origin
      : (allowed[0] ?? "https://healthmaxdiagnostic.com");
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

interface GooglePhoto {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: Array<{ displayName?: string }>;
}

interface GoogleReview {
  rating?: number;
  relativePublishTimeDescription?: string;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: { displayName?: string; photoUri?: string };
}

interface GooglePlaceResponse {
  id?: string;
  displayName?: { text?: string };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  photos?: GooglePhoto[];
  reviews?: GoogleReview[];
}

async function resolvePlaceId(apiKey: string): Promise<string | null> {
  const configured = Deno.env.get("GOOGLE_PLACE_ID")?.trim();
  if (configured && PLACE_ID_RE.test(configured)) return configured;
  if (cachedPlaceId) return cachedPlaceId;

  const query = Deno.env.get("GOOGLE_PLACE_QUERY")?.trim() || DEFAULT_SEARCH_QUERY;
  const searchRes = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName",
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 1,
      }),
    },
  );

  if (!searchRes.ok) return null;
  const json = (await searchRes.json()) as {
    places?: Array<{ id?: string }>;
  };
  const foundId = json.places?.[0]?.id?.trim() ?? null;
  if (foundId && PLACE_ID_RE.test(foundId)) {
    cachedPlaceId = foundId;
    return foundId;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = buildCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("GOOGLE_PLACES_API_KEY")?.trim();
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        configured: false,
        rating: null,
        userRatingCount: 0,
        googleMapsUri: null,
        photos: [],
        reviews: [],
      }),
      {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  }

  const url = new URL(req.url);
  const photoName = url.searchParams.get("photo")?.trim();

  // Secure image proxy so GOOGLE_PLACES_API_KEY never reaches the browser.
  if (photoName) {
    if (!PHOTO_NAME_RE.test(photoName)) {
      return new Response(JSON.stringify({ error: "Invalid photo reference." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const mediaUrl = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=900&key=${encodeURIComponent(apiKey)}`;
    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok || !mediaRes.body) {
      return new Response(JSON.stringify({ error: "Photo unavailable." }), {
        status: 502,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    return new Response(mediaRes.body, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": mediaRes.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
      },
    });
  }

  const placeId = await resolvePlaceId(apiKey);
  if (!placeId) {
    return new Response(
      JSON.stringify({
        configured: true,
        error: "Could not resolve Google Place ID.",
        rating: null,
        userRatingCount: 0,
        googleMapsUri: null,
        photos: [],
        reviews: [],
      }),
      {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  }

  const detailsUrl = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;
  const detailsRes = await fetch(detailsUrl, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "id,displayName,rating,userRatingCount,googleMapsUri,photos,reviews",
    },
  });

  if (!detailsRes.ok) {
    return new Response(
      JSON.stringify({
        configured: true,
        error: "Could not load Google Places details.",
        rating: null,
        userRatingCount: 0,
        googleMapsUri: null,
        photos: [],
        reviews: [],
      }),
      {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  }

  const place = (await detailsRes.json()) as GooglePlaceResponse;
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
  const proxyBase = supabaseUrl
    ? `${supabaseUrl}/functions/v1/google-places-feed`
    : `${url.origin}${url.pathname}`;

  const photos = (place.photos ?? [])
    .slice(0, 10)
    .filter((p): p is GooglePhoto & { name: string } =>
      Boolean(p.name && PHOTO_NAME_RE.test(p.name)),
    )
    .map((p) => ({
      url: `${proxyBase}?photo=${encodeURIComponent(p.name)}`,
      attribution: p.authorAttributions?.[0]?.displayName ?? "HealthMax Diagnostic",
    }));

  const reviews = (place.reviews ?? []).slice(0, 5).map((r) => ({
    authorName: r.authorAttribution?.displayName ?? "Google Reviewer",
    rating: r.rating ?? 5,
    relativeTime: r.relativePublishTimeDescription ?? "",
    text: (r.text?.text ?? r.originalText?.text ?? "").trim(),
  }));

  return new Response(
    JSON.stringify({
      configured: true,
      displayName: place.displayName?.text ?? "HealthMax Diagnostic",
      rating: place.rating ?? null,
      userRatingCount: place.userRatingCount ?? 0,
      googleMapsUri: place.googleMapsUri ?? null,
      photos,
      reviews,
    }),
    {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600, s-maxage=21600",
      },
    },
  );
});
