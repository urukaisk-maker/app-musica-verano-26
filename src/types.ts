export type VibeId = 'playa' | 'fiesta' | 'atardecer' | 'chill';

export type TrackSource = 'deezer' | 'demo';

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  cover: string;
  preview: string;
  duration: number;
  genre: string;
  source: TrackSource;
  seed: number;
}

export interface RadioStation {
  id: string;
  name: string;
  url: string;
  homepage: string;
  favicon: string;
  tags: string;
  country: string;
  codec: string;
  bitrate: number;
  votes: number;
}

export interface WeatherInfo {
  city: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparent: number;
  humidity: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  demo?: boolean;
}

export interface MixConfig {
  vibe: VibeId;
  energy: number;
  city: string;
  genreId: number | null;
}

export type TabId = 'mezcla' | 'radio' | 'favoritos';
