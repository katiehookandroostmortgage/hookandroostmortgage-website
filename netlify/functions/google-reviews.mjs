// Pulls reviews for Katie's Google Business Profile ("Edge Home Finance, Katie Luis")
// from the Google Places API (New) and returns them as JSON for the home page.
//
// Setup (one time): in Netlify, add an environment variable named
// GOOGLE_PLACES_API_KEY with a Google Cloud API key that has "Places API (New)" enabled.
// Until that key exists, this returns 503 and the page shows /reviews.json instead.

const PLACE_ID = process.env.GOOGLE_PLACE_ID || 'ChIJcb_cteZxTycRAPm-ASw0pAA';

export default async () => {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    return json({ error: 'not_configured' }, 503, 'no-store');
  }
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=en`, {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'rating,userRatingCount,googleMapsUri,reviews',
      },
    });
    if (!res.ok) {
      return json({ error: 'google_error', status: res.status }, 502, 'no-store');
    }
    const place = await res.json();
    const reviews = (place.reviews || []).map((r) => ({
      author: r.authorAttribution?.displayName || 'Google user',
      authorUrl: r.authorAttribution?.uri || '',
      rating: r.rating || 0,
      text: r.text?.text || r.originalText?.text || '',
      when: r.relativePublishTimeDescription || '',
      published: r.publishTime || '',
      url: r.googleMapsUri || '',
    }));
    reviews.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
    return json({
      source: 'google',
      rating: place.rating || null,
      count: place.userRatingCount || reviews.length,
      mapsUrl: place.googleMapsUri || '',
      reviews,
    }, 200, 'public, max-age=900');
  } catch (e) {
    return json({ error: 'fetch_failed' }, 502, 'no-store');
  }
};

function json(body, status, cache) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache,
      // Cache on Netlify's CDN for an hour so Google is called at most about once an hour.
      'Netlify-CDN-Cache-Control': status === 200 ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'no-store',
    },
  });
}

export const config = { path: '/api/google-reviews' };
