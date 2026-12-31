import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  DEFAULT_CITY,
  demoWeather,
  getDeezerChart,
  getLyrics,
  getRadioStations,
  getWeather,
  searchDeezer,
} from './lib/api';
import { DEMO_TRACKS, demoTracksForVibe } from './data/demo';
import { summerSynth } from './lib/synth';
import type { RadioStation, TabId, Track, VibeId, WeatherInfo } from './types';

const VIBES: Record<VibeId, { label: string; emoji: string; deezerGenre: number; radioTag: string; blurb: string }> = {
  playa: { label: 'Playa', emoji: '🏖️', deezerGenre: 113, radioTag: 'tropical', blurb: 'Brisa, coco y olas' },
  fiesta: { label: 'Fiesta', emoji: '🎉', deezerGenre: 132, radioTag: 'dance', blurb: 'Pista hasta el amanecer' },
  atardecer: { label: 'Atardecer', emoji: '🌇', deezerGenre: 165, radioTag: 'jazz', blurb: 'Oro líquido y guitarras' },
  chill: { label: 'Chill', emoji: '🌙', deezerGenre: 129, radioTag: 'chillout', blurb: 'Siesta, ventilador y calma' },
};

const FAVS_KEY = 'verano26:favs';

/** Sugerencia de ambiente a partir del clima actual. */
export function suggestVibe(weather: WeatherInfo): VibeId {
  if (weather.weatherCode >= 51) return 'chill';
  if (weather.temperature >= 28) return weather.isDay ? 'playa' : 'fiesta';
  return 'atardecer';
}

function loadFavorites(): Track[] {
  try {
    const raw = window.localStorage.getItem(FAVS_KEY);
    return raw ? (JSON.parse(raw) as Track[]) : [];
  } catch {
    return [];
  }
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Clima y ciudad
  const [cityInput, setCityInput] = useState(DEFAULT_CITY);
  const [city, setCity] = useState(DEFAULT_CITY);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherNote, setWeatherNote] = useState<string | null>(null);

  // Ambiente y mezcla
  const [vibe, setVibe] = useState<VibeId>('playa');
  const [energy, setEnergy] = useState(0.6);
  const [liveTracks, setLiveTracks] = useState<Track[]>([]);
  const [sourceMode, setSourceMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Track[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Reproductor
  const [current, setCurrent] = useState<Track | null>(null);
  const [station, setStation] = useState<RadioStation | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState({ time: 0, duration: 0 });
  const [volume, setVolume] = useState(0.7);
  const [message, setMessage] = useState<string | null>(null);

  // Pestañas, radio, favoritos, letras
  const [tab, setTab] = useState<TabId>('mezcla');
  const [radioTag, setRadioTag] = useState(VIBES.playa.radioTag);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [radioStatus, setRadioStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [favorites, setFavorites] = useState<Track[]>(loadFavorites);
  const [lyricsFor, setLyricsFor] = useState<Track | null>(null);
  const [lyricsText, setLyricsText] = useState<string | null>(null);
  const [lyricsStatus, setLyricsStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  /* ---------------------------- Clima ---------------------------- */
  useEffect(() => {
    let alive = true;
    getWeather(city)
      .then((w) => {
        if (!alive) return;
        setWeather(w);
        setWeatherNote(null);
      })
      .catch(() => {
        if (!alive) return;
        setWeather(demoWeather(city));
        setWeatherNote('Sin conexión con Open-Meteo: mostramos clima de ejemplo.');
      });
    return () => {
      alive = false;
    };
  }, [city]);

  /* ----------------------------- Mezcla ----------------------------- */
  useEffect(() => {
    let alive = true;
    setSourceMode('loading');
    getDeezerChart(VIBES[vibe].deezerGenre)
      .then((list) => {
        if (!alive) return;
        if (list.length === 0) throw new Error('Lista vacía');
        setLiveTracks(list);
        setSourceMode('live');
      })
      .catch(() => {
        if (!alive) return;
        setLiveTracks([]);
        setSourceMode('demo');
      });
    return () => {
      alive = false;
    };
  }, [vibe]);

  const displayed = useMemo<Track[]>(() => {
    if (searchResults) return searchResults;
    if (sourceMode === 'live') return liveTracks;
    return demoTracksForVibe(vibe, energy);
  }, [searchResults, sourceMode, liveTracks, vibe, energy]);

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    const term = searchTerm.trim();
    if (!term) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const found = await searchDeezer(term);
      setSearchResults(found);
      setMessage(found.length ? null : `Sin resultados para «${term}».`);
    } catch {
      const q = term.toLowerCase();
      const local = DEMO_TRACKS.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(q));
      setSearchResults(local);
      setMessage('Búsqueda en Deezer no disponible: filtramos el catálogo de demo.');
    } finally {
      setSearching(false);
    }
  }

  /* --------------------------- Reproducción --------------------------- */
  function stopAll() {
    audioRef.current?.pause();
    summerSynth.stop();
    setPlaying(false);
  }

  function playTrack(track: Track) {
    const audio = audioRef.current;
    setStation(null);
    setCurrent(track);
    setMessage(null);
    if (!track.preview) {
      // Pista de demo: se "toca" con el motor sintetizado.
      audio?.pause();
      summerSynth.setVolume(volume);
      summerSynth.start(track.seed, energy);
      setProgress({ time: 0, duration: track.duration });
      setPlaying(true);
      return;
    }
    summerSynth.stop();
    if (!audio) return;
    audio.src = track.preview;
    audio.volume = volume;
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false);
        setMessage('El navegador bloqueó la reproducción. Pulsa ▶ otra vez.');
      });
  }

  function togglePlay() {
    if (station) {
      if (playing) stopAll();
      else playStation(station);
      return;
    }
    if (!current) return;
    if (playing) stopAll();
    else playTrack(current);
  }

  function playStation(s: RadioStation) {
    const audio = audioRef.current;
    if (!audio) return;
    summerSynth.stop();
    setCurrent(null);
    setStation(s);
    setMessage(null);
    audio.src = s.url;
    audio.volume = volume;
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false);
        setMessage('No se pudo abrir esta emisora. Prueba otra.');
      });
  }

  function step(direction: 1 | -1) {
    if (displayed.length === 0) return;
    const index = current ? displayed.findIndex((t) => t.id === current.id) : -1;
    const next = displayed[(index + direction + displayed.length) % displayed.length];
    if (next) playTrack(next);
  }

  // Avance automático al terminar un preview real.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      setPlaying(false);
      step(1);
    };
    const onTime = () => setProgress({ time: audio.currentTime, duration: audio.duration || 30 });
    const onError = () => {
      setPlaying(false);
      setMessage('No se pudo cargar el audio de esta fuente.');
    };
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('error', onError);
    };
    // step cambia con displayed/current; se re-registra en cada cambio relevante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayed, current]);

  // Limpieza al desmontar: nada debe seguir sonando.
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      summerSynth.stop();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    summerSynth.setVolume(volume);
  }, [volume]);

  /* ------------------------------ Radio ------------------------------ */
  useEffect(() => {
    if (tab !== 'radio') return;
    let alive = true;
    setRadioStatus('loading');
    getRadioStations(radioTag)
      .then((list) => {
        if (!alive) return;
        setStations(list);
        setRadioStatus('ok');
      })
      .catch(() => {
        if (!alive) return;
        setStations([]);
        setRadioStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [tab, radioTag]);

  /* ----------------------- Favoritos y letras ----------------------- */
  useEffect(() => {
    try {
      window.localStorage.setItem(FAVS_KEY, JSON.stringify(favorites));
    } catch {
      // Almacenamiento lleno o bloqueado: la app sigue funcionando sin favoritos persistentes.
    }
  }, [favorites]);

  function toggleFavorite(track: Track) {
    setFavorites((prev) => (prev.some((t) => t.id === track.id) ? prev.filter((t) => t.id !== track.id) : [...prev, track]));
  }

  function openLyrics(track: Track) {
    setLyricsFor(track);
    setLyricsText(null);
    if (track.source === 'demo') {
      setLyricsStatus('error');
      return;
    }
    setLyricsStatus('loading');
    getLyrics(track.artist, track.title)
      .then((text) => {
        setLyricsText(text);
        setLyricsStatus('idle');
      })
      .catch(() => setLyricsStatus('error'));
  }

  const suggestion = weather ? suggestVibe(weather) : null;
  const nowTitle = station ? station.name : current ? current.title : 'Elige un tema para empezar';
  const nowSub = station
    ? `Radio en directo · ${station.country || 'mundo'}`
    : current
      ? `${current.artist} · ${current.album}`
      : 'Verano 26';
  const isRealTrack = current?.source === 'deezer';

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Verano 26</p>
          <h1>La máquina del verano</h1>
          <p className="lede">El clima elige el ambiente. Tú eliges la intensidad.</p>
        </div>
        <form
          className="city-form"
          onSubmit={(e) => {
            e.preventDefault();
            const next = cityInput.trim();
            if (next) setCity(next);
          }}
        >
          <label htmlFor="city">Ciudad</label>
          <div className="row">
            <input id="city" value={cityInput} onChange={(e) => setCityInput(e.target.value)} maxLength={60} />
            <button type="submit">Actualizar</button>
          </div>
        </form>
      </header>

      <section className="grid-top">
        <article className="card weather" aria-live="polite">
          {weather ? (
            <>
              <p className="eyebrow">{weather.city}</p>
              <div className="temp">{weather.temperature}°</div>
              <p>
                {weather.condition} · sensación {weather.apparent}° · humedad {weather.humidity}%
              </p>
              {suggestion && (
                <button className="ghost" onClick={() => setVibe(suggestion)}>
                  Sugerencia: {VIBES[suggestion].emoji} {VIBES[suggestion].label}
                </button>
              )}
              {weatherNote && <p className="note">{weatherNote}</p>}
            </>
          ) : (
            <p>Consultando el clima…</p>
          )}
        </article>

        <article className="card controls">
          <p className="eyebrow">Ambiente</p>
          <div className="vibes" role="radiogroup" aria-label="Ambiente musical">
            {(Object.keys(VIBES) as VibeId[]).map((id) => (
              <button
                key={id}
                role="radio"
                aria-checked={vibe === id}
                className={vibe === id ? 'chip active' : 'chip'}
                onClick={() => {
                  setSearchResults(null);
                  setVibe(id);
                  setRadioTag(VIBES[id].radioTag);
                }}
              >
                <span aria-hidden="true">{VIBES[id].emoji}</span> {VIBES[id].label}
              </button>
            ))}
          </div>
          <p className="muted">{VIBES[vibe].blurb}</p>
          <label className="slider">
            Energía <strong>{Math.round(energy * 100)}%</strong>
            <input type="range" min={0} max={1} step={0.05} value={energy} onChange={(e) => setEnergy(Number(e.target.value))} />
          </label>
          <label className="slider">
            Volumen <strong>{Math.round(volume * 100)}%</strong>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
          </label>
        </article>
      </section>

      <nav className="tabs" aria-label="Secciones">
        {(
          [
            ['mezcla', 'Mezcla'],
            ['radio', 'Radio en directo'],
            ['favoritos', `Favoritos (${favorites.length})`],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button key={id} className={tab === id ? 'tab active' : 'tab'} onClick={() => setTab(id)} aria-pressed={tab === id}>
            {label}
          </button>
        ))}
      </nav>

      {tab === 'mezcla' && (
        <section className="card">
          <div className="toolbar">
            <form className="search" onSubmit={handleSearch} role="search">
              <input
                aria-label="Buscar canción o artista"
                placeholder="Busca un artista o canción…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button type="submit" disabled={searching}>
                {searching ? 'Buscando…' : 'Buscar'}
              </button>
              {searchResults && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setSearchResults(null);
                    setSearchTerm('');
                    setMessage(null);
                  }}
                >
                  Limpiar
                </button>
              )}
            </form>
            <div className="transport">
              <button onClick={() => step(-1)} aria-label="Anterior">⏮</button>
              <button className="play" onClick={togglePlay} aria-label={playing ? 'Pausar' : 'Reproducir'}>
                {playing ? '⏸' : '▶'}
              </button>
              <button onClick={() => step(1)} aria-label="Siguiente">⏭</button>
            </div>
          </div>

          <p className="status">
            {sourceMode === 'loading' && !searchResults && 'Cargando lista desde Deezer…'}
            {sourceMode === 'live' && !searchResults && 'Fuente: Deezer en directo · previews de 30 s'}
            {sourceMode === 'demo' && !searchResults && 'Fuente: catálogo de demo (sin red) · sonido sintetizado'}
            {searchResults && `Resultados para «${searchTerm.trim()}» · ${searchResults.length}`}
          </p>
          {message && <p className="note" role="status">{message}</p>}

          <ol className="tracks">
            {displayed.map((t, i) => (
              <TrackRow
                key={t.id}
                index={i + 1}
                track={t}
                active={current?.id === t.id}
                playing={playing && current?.id === t.id}
                isFav={favorites.some((f) => f.id === t.id)}
                onPlay={() => (current?.id === t.id && playing ? stopAll() : playTrack(t))}
                onFav={() => toggleFavorite(t)}
                onLyrics={() => openLyrics(t)}
              />
            ))}
          </ol>
          {displayed.length === 0 && <p className="muted">No hay temas que mostrar.</p>}
        </section>
      )}

      {tab === 'radio' && (
        <section className="card">
          <div className="chips">
            {(['tropical', 'dance', 'jazz', 'chillout', 'latin', 'reggaeton'] as const).map((tag) => (
              <button key={tag} className={radioTag === tag ? 'chip active' : 'chip'} onClick={() => setRadioTag(tag)}>
                {tag}
              </button>
            ))}
          </div>
          {radioStatus === 'loading' && <p className="status">Buscando emisoras…</p>}
          {radioStatus === 'error' && <p className="note">Radio Browser no responde ahora. Prueba más tarde o cambia de etiqueta.</p>}
          {radioStatus === 'ok' && stations.length === 0 && <p className="muted">Sin emisoras HTTPS para «{radioTag}».</p>}
          <ul className="stations">
            {stations.map((s) => (
              <li key={s.id} className={station?.id === s.id ? 'station active' : 'station'}>
                <div>
                  <strong>{s.name}</strong>
                  <div className="muted small">
                    {[s.country, s.codec, s.bitrate ? `${s.bitrate} kbps` : ''].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <button onClick={() => playStation(s)} aria-label={`Escuchar ${s.name}`}>▶ Escuchar</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'favoritos' && (
        <section className="card">
          {favorites.length === 0 ? (
            <p className="muted">Aún no tienes favoritos. Pulsa ♡ en cualquier tema.</p>
          ) : (
            <ol className="tracks">
              {favorites.map((t, i) => (
                <TrackRow
                  key={t.id}
                  index={i + 1}
                  track={t}
                  active={current?.id === t.id}
                  playing={playing && current?.id === t.id}
                  isFav
                  onPlay={() => playTrack(t)}
                  onFav={() => toggleFavorite(t)}
                  onLyrics={() => openLyrics(t)}
                />
              ))}
            </ol>
          )}
        </section>
      )}

      {lyricsFor && (
        <section className="card lyrics" aria-label="Letra">
          <div className="toolbar">
            <div>
              <p className="eyebrow">Letra</p>
              <strong>{lyricsFor.title}</strong> · <span className="muted">{lyricsFor.artist}</span>
            </div>
            <button className="ghost" onClick={() => setLyricsFor(null)}>Cerrar</button>
          </div>
          {lyricsStatus === 'loading' && <p className="status">Buscando letra…</p>}
          {lyricsStatus === 'error' && (
            <p className="note">
              {lyricsFor.source === 'demo'
                ? 'Las letras solo están disponibles para temas reales de Deezer.'
                : 'Letra no disponible para este tema en Lyrics.ovh.'}
            </p>
          )}
          {lyricsText && <pre className="lyrics-text">{lyricsText}</pre>}
        </section>
      )}

      <footer className="player" aria-label="Reproductor">
        <audio ref={audioRef} preload="none" />
        <div className="now">
          <div className="cover-mini" aria-hidden="true">
            {current?.cover ? <img src={current.cover} alt="" /> : station?.favicon ? <img src={station.favicon} alt="" /> : '♪'}
          </div>
          <div className="now-text">
            <strong>{nowTitle}</strong>
            <span className="muted small">{nowSub}</span>
          </div>
        </div>
        <div className="progress">
          {isRealTrack || station ? (
            <>
              <input
                type="range"
                aria-label="Progreso"
                min={0}
                max={progress.duration || 30}
                step={0.1}
                value={progress.time}
                disabled={!!station}
                onChange={(e) => {
                  if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
                }}
              />
              <span className="small muted">
                {formatTime(progress.time)} / {formatTime(progress.duration || 30)}
              </span>
            </>
          ) : (
            <span className="small muted">{current ? 'Sintetizado · sin progreso' : ''}</span>
          )}
        </div>
        <div className="foot-credits small muted">
          Deezer · Open-Meteo · Lyrics.ovh · Radio Browser
        </div>
      </footer>
    </div>
  );
}

interface TrackRowProps {
  index: number;
  track: Track;
  active: boolean;
  playing: boolean;
  isFav: boolean;
  onPlay: () => void;
  onFav: () => void;
  onLyrics: () => void;
}

function TrackRow({ index, track, active, playing, isFav, onPlay, onFav, onLyrics }: TrackRowProps) {
  return (
    <li className={active ? 'track active' : 'track'}>
      <span className="idx">{index}</span>
      <img className="cover" src={track.cover} alt="" loading="lazy" />
      <div className="meta">
        <strong>{track.title}</strong>
        <span className="muted small">
          {track.artist} · {track.album}
        </span>
      </div>
      <div className="actions">
        <button onClick={onPlay} aria-label={`${playing ? 'Pausar' : 'Reproducir'} ${track.title}`}>
          {playing ? '⏸' : '▶'}
        </button>
        <button
          className={isFav ? 'fav on' : 'fav'}
          onClick={onFav}
          aria-pressed={isFav}
          aria-label={isFav ? `Quitar ${track.title} de favoritos` : `Añadir ${track.title} a favoritos`}
        >
          {isFav ? '♥' : '♡'}
        </button>
        <button className="ghost" onClick={onLyrics} aria-label={`Ver letra de ${track.title}`}>
          Letra
        </button>
      </div>
    </li>
  );
}
