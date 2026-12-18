export type Place = {
  lat: string; lon: string; display_name: string; name?: string;
  address: Record<string, string>;
};

const cache = new Map<string, Place[]>();
let nextRequest = 0;

// Requests are made only for explicit searches and user-selected points.
export async function lookup(target: string | [number, number], signal: AbortSignal) {
  const search = typeof target === "string";
  const url = new URL(search ? "search" : "reverse", "https://nominatim.openstreetmap.org/");
  const params = url.searchParams;
  params.set("format", "jsonv2");
  params.set("accept-language", "id");
  params.set("addressdetails", "1");
  if (search) {
    params.set("q", /semarang/i.test(target) ? target : target + ", Kota Semarang");
    params.set("countrycodes", "id");
    params.set("limit", "5");
    params.set("viewbox", "110.26,-6.93,110.52,-7.12");
    params.set("bounded", "1");
  } else {
    params.set("lat", target[0].toFixed(6));
    params.set("lon", target[1].toFixed(6));
  }
  const cached = cache.get(url.href);
  if (cached) return cached;
  while (nextRequest > Date.now()) {
    await new Promise(resolve => setTimeout(resolve, nextRequest - Date.now()));
    signal.throwIfAborted();
  }
  signal.throwIfAborted();
  nextRequest = Date.now() + 1100;
  const res = await fetch(url, {signal: AbortSignal.any([signal, AbortSignal.timeout(9000)])});
  if (!res.ok) throw new Error("Pencarian alamat tidak tersedia.");
  const json = await res.json();
  const places: Place[] = (search ? json : [json]).filter((p: Place) =>
    p.address && Number.isFinite(+p.lat) && Number.isFinite(+p.lon) &&
    [p.address.city, p.address.municipality, p.address.county].some(s => /^(kota )?semarang$/i.test(s)) &&
    !/kabupaten semarang/i.test(p.display_name));
  if (cache.size >= 50) cache.delete(cache.keys().next().value);
  cache.set(url.href, places);
  return places;
}

export function addressOf(place: Place, regions: Record<string, string[]>) {
  const a = place.address;
  const key = (s: string) => (s || "").toLowerCase().replace(/^(kec(amatan)?|kel(urahan)?)\.?\s+/,"").replace(/\s/g,"");
  const areas = [a.district, a.city_district, a.suburb, a.village, a.quarter, a.neighbourhood].map(key);
  const district = Object.keys(regions).find(d => areas.includes(key(d))) || "";
  const kelurahan = district ? regions[district].find(k => areas.includes(key(k))) || "" : "";
  const road = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(" ");
  const address = [...new Set([place.name, road].filter(Boolean))].join(", ");
  return {district, kelurahan, address,
    rt: place.display_name.match(/\bRT\s*\.?\s*(\d{1,3})\b/i)?.[1] || "",
    rw: place.display_name.match(/\bRW\s*\.?\s*(\d{1,3})\b/i)?.[1] || ""};
}
