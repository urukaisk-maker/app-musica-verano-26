import { coverDataUri } from '../data/demo';
import type { RadioStation, Track, WeatherInfo } from '../types';

const cache = new Map<string, { value: unknown; expires: number }>();

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

const DEMO_ONLY = import.meta.env.VITE_DEMO_ONLY === 'true';

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  if (DEMO_ONLY) throw new ApiError('Modo demo activado (VITE_DEMO_ONLY=true)');
  const cached = cache.get(url);
  if (cached && cached.expires > Date.now()) return cached.value as T;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new ApiError(`HTTP ${response.status} · ${url.split('?')[0]}`);
    const value = (await response.json()) as T;
    cache.set(url, { value, expires: Date.now() + 5 * 60 * 1000 });
    return value;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error instanceof Error ? error.message : 'Error de red');
  } finally {
    window.clearTimeout(timer);
  }
}

/* ----------------------------- Open-Meteo ----------------------------- */

interface GeocodeResponse {
  results?: Array<{ name: string; latitude: number; longitude: number; country?: string }>;
}

interface ForecastResponse {
  current?: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    is_day: number;
  };
}

export const DEFAULT_CITY = import.meta.env.VITE_DEFAULT_CITY || 'Barcelona';

export function weatherLabel(code: number): string {
  if (code === 0) return 'Cielo despejado';
  if (code <= 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code <= 48) return 'Niebla';
  if (code <= 57) return 'Llovizna';
  if (code <= 67) return 'Lluvia';
  if (code <= 77) return 'Nieve';
  if (code <= 82) return 'Chubascos';
  if (code <= 86) return 'Nieve en copos';
  return 'Tormenta';
}

/** Demo sin red: clima mediterráneo fijo para que la interfaz tenga sentido offline. */
export function demoWeather(city: string): WeatherInfo {
  return {
    city,
    latitude: 41.3874,
    longitude: 2.1686,
    temperature: 27,
    apparent: 29,
    humidity: 58,
    weatherCode: 0,
    condition: 'Cielo despejado (demo)',
    isDay: true,
    demo: true,
  };
}

export async function getWeather(city: string): Promise<WeatherInfo> {
  let latitude = 41.3874;
  let longitude = 2.1686;
  let resolvedCity = city;

  try {
    const geo = await fetchJson<GeocodeResponse>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=es&format=json`,
      6000,
    );
    const first = geo.results?.[0];
    if (first) {
      latitude = first.latitude;
      longitude = first.longitude;
      resolvedCity = first.name;
    }
  } catch {
    // Si falla la geocodificación, seguimos con las coordenadas por defecto.
  }

  const forecast = await fetchJson<ForecastResponse>(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&timezone=auto`,
    7000,
  );
  const current = forecast.current;
  if (!current) throw new ApiError('Open-Meteo no devolvió datos actuales');

  return {
    city: resolvedCity,
    latitude,
    longitude,
    temperature: Math.round(current.temperature_2m),
    apparent: Math.round(current.apparent_temperature),
    humidity: Math.round(current.relative_humidity_2m),
    weatherCode: current.weather_code,
    condition: weatherLabel(current.weather_code),
    isDay: current.is_day === 1,
  };
}

/* ------------------------------- Deezer ------------------------------- */

interface DeezerArtist {
  id: number;
  name: string;
}

interface DeezerAlbum {
  id: number;
  title: string;
  cover?: string;
  cover_medium?: string;
  cover_big?: string;
  cover_xl?: string;
}

interface DeezerTrack {
  id: number;
  title: string;
  duration: number;
  preview?: string;
  artist?: DeezerArtist;
  album?: DeezerAlbum;
}

interface DeezerList {
  data?: DeezerTrack[];
}

function normalizeTrack(raw: DeezerTrack): Track {
  const artist = raw.artist?.name || 'Artista desconocido';
  const album = raw.album?.title || 'Single';
  const cover = raw.album?.cover_big || raw.album?.cover_xl || raw.album?.cover_medium || raw.album?.cover;
  return {
    id: `deezer-${raw.id}`,
    title: raw.title,
    artist,
    artistId: raw.artist ? String(raw.artist.id) : undefined,
    album,
    cover: cover || coverDataUri(artist.slice(0, 14), '#ff9a44', '#fc6076'),
    preview: raw.preview || '',
    duration: Math.max(1, Math.round(raw.duration || 30)),
    genre: 'Deezer',
    source: 'deezer',
    seed: raw.id,
  };
}

export async function getDeezerChart(genreId: number, limit = 24): Promise<Track[]> {
  const url = `https://api.deezer.com/chart/${genreId}/tracks?limit=${limit}`;
  const data = await fetchJson<DeezerList>(url);
  return (data.data ?? []).map(normalizeTrack).filter((t) => t.preview);
}

export async function searchDeezer(query: string, limit = 25): Promise<Track[]> {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${limit}`;
  const data = await fetchJson<DeezerList>(url);
  return (data.data ?? []).map(normalizeTrack).filter((t) => t.preview);
}

export async function getArtistTop(artistId: string, limit = 10): Promise<Track[]> {
  const url = `https://api.deezer.com/artist/${encodeURIComponent(artistId)}/top?limit=${limit}`;
  const data = await fetchJson<DeezerList>(url);
  return (data.data ?? []).map(normalizeTrack).filter((t) => t.preview);
}

/* ------------------------------ Lyrics.ovh ----------------------------- */

function cleanForLyrics(text: string): string {
  return text
    .replace(/\s*\((?:feat\.?|ft\.?|with|con)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/["'`]/g, '')
    .trim();
}

export async function getLyrics(artist: string, title: string): Promise<string> {
  const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanForLyrics(artist))}/${encodeURIComponent(cleanForLyrics(title))}`;
  const data = await fetchJson<{ lyrics?: string }>(url, 6000);
  if (!data.lyrics) throw new ApiError('Letra no disponible');
  return data.lyrics.trim();
}

/* ---------------------------- Radio Browser --------------------------- */

interface RawStation {
  stationuuid?: string;
  name?: string;
  url_resolved?: string;
  homepage?: string;
  favicon?: string;
  tags?: string;
  country?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
}

const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

export async function getRadioStations(tag: string, limit = 18): Promise<RadioStation[]> {
  let lastError: unknown;
  for (const mirror of RADIO_MIRRORS) {
    try {
      const url = `${mirror}/json/stations/search?tag=${encodeURIComponent(tag)}&limit=${limit}&hidebroken=true&order=votes&reverse=true`;
      const raw = await fetchJson<RawStation[]>(url, 6000);
      // Solo HTTPS: en Vercel (HTTPS) los streams http:// serían bloqueados como mixed content.
      const stations = raw
        .filter((s) => s.url_resolved?.startsWith('https://') && s.name)
        .map((s, i) => ({
          id: s.stationuuid || `${mirror}-${i}`,
          name: s.name!.trim(),
          url: s.url_resolved!,
          homepage: s.homepage || '',
          favicon: s.favicon?.startsWith('https://') ? s.favicon : '',
          tags: s.tags || '',
          country: s.country || '',
          codec: s.codec || '',
          bitrate: s.bitrate || 0,
          votes: s.votes || 0,
        }));
      if (stations.length > 0) return stations;
      lastError = new ApiError('Sin emisoras HTTPS para esta etiqueta');
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new ApiError('Radio Browser no responde');
}
