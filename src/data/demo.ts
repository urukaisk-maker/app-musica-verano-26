import type { Track, VibeId } from '../types';

/** Portadas SVG generadas en el navegador: cero peticiones de red, cero derechos de terceros. */
export function coverDataUri(label: string, from: string, to: string): string {
  const safe = label.replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/>
  </linearGradient></defs>
  <rect width="320" height="320" fill="url(#g)"/>
  <circle cx="160" cy="126" r="72" fill="#fff4d6" opacity="0.9"/>
  <path d="M0 210 Q80 175 160 210 T320 210 V320 H0Z" fill="#0f8f9e" opacity="0.85"/>
  <path d="M0 245 Q80 210 160 245 T320 245 V320 H0Z" fill="#0b5e73" opacity="0.9"/>
  <text x="160" y="292" text-anchor="middle" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#fff4d6" letter-spacing="2">${safe}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface DemoBlueprint {
  title: string;
  artist: string;
  album: string;
  vibe: VibeId;
  from: string;
  to: string;
  bpm: number;
}

const BLUEPRINTS: DemoBlueprint[] = [
  { title: 'Sal y Brisa', artist: 'Club Coral', album: 'Verano 26', vibe: 'playa', from: '#ffb347', to: '#ff6b4a', bpm: 104 },
  { title: 'Sombrilla de Limón', artist: 'Los Chiringuitos', album: 'Costa Azul', vibe: 'playa', from: '#ffe066', to: '#21c7b8', bpm: 108 },
  { title: 'Marea Alta', artist: 'Maréa', album: 'Horizonte', vibe: 'playa', from: '#43c6ac', to: '#191654', bpm: 96 },
  { title: 'Coco y Cerveza', artist: 'Banda Maracas', album: 'Tarde de Sol', vibe: 'playa', from: '#f7971e', to: '#ffd200', bpm: 112 },
  { title: 'Pies en la Arena', artist: 'Dúo Duna', album: 'Descalzos', vibe: 'playa', from: '#ff9a9e', to: '#fecfef', bpm: 100 },

  { title: 'Terraza a las Dos', artist: 'Neón Ibiza', album: 'Aftersun', vibe: 'fiesta', from: '#ff512f', to: '#dd2476', bpm: 124 },
  { title: 'Luz de Discoteca', artist: 'Soleil FC', album: 'Pista Abierta', vibe: 'fiesta', from: '#f857a6', to: '#ff5858', bpm: 126 },
  { title: 'Bomba de Verano', artist: 'DJ Sandía', album: 'Fiesta 26', vibe: 'fiesta', from: '#fc466b', to: '#3f5efb', bpm: 128 },
  { title: 'No Cierres el Bar', artist: 'La Crema', album: 'Madrugada', vibe: 'fiesta', from: '#ec6f66', to: '#f3a183', bpm: 122 },

  { title: 'Último Rayo', artist: 'Atardecer Club', album: 'Oro Líquido', vibe: 'atardecer', from: '#ff7e5f', to: '#feb47b', bpm: 92 },
  { title: 'Naranja sobre el Mar', artist: 'Marta Vela', album: 'Golden Hour', vibe: 'atardecer', from: '#ff9a44', to: '#fc6076', bpm: 88 },
  { title: 'Siesta en el Balcón', artist: 'Trío Sesta', album: 'Tardes Largas', vibe: 'atardecer', from: '#d66d75', to: '#e29587', bpm: 84 },
  { title: 'Carta al Julio', artist: 'Pablo Azul', album: 'Postales', vibe: 'atardecer', from: '#ffb75e', to: '#ed8f03', bpm: 90 },

  { title: 'Ventana Abierta', artist: 'Brisa Slow', album: 'Sombra', vibe: 'chill', from: '#a18cd1', to: '#fbc2eb', bpm: 76 },
  { title: 'Lluvia de Agosto', artist: 'Nube Nova', album: 'Calma', vibe: 'chill', from: '#667eea', to: '#764ba2', bpm: 72 },
  { title: 'Aire Acondicionado', artist: 'Siesta FM', album: 'Bajo el Ventilador', vibe: 'chill', from: '#89f7fe', to: '#66a6ff', bpm: 74 },
  { title: 'Hammaca', artist: 'Cielo Lento', album: 'Siéntate', vibe: 'chill', from: '#84fab0', to: '#8fd3f4', bpm: 70 },
];

export const DEMO_TRACKS: Track[] = BLUEPRINTS.map((b, i) => ({
  id: `demo-${i + 1}`,
  title: b.title,
  artist: b.artist,
  album: b.album,
  cover: coverDataUri(b.vibe.toUpperCase(), b.from, b.to),
  preview: '',
  duration: 30,
  genre: b.vibe,
  source: 'demo',
  seed: b.bpm + i * 7,
}));

export function demoTracksForVibe(vibe: VibeId, energy: number): Track[] {
  const same = DEMO_TRACKS.filter((t) => t.genre === vibe);
  const others = DEMO_TRACKS.filter((t) => t.genre !== vibe);
  const ordered = energy > 0.65 ? [...same.slice().reverse(), ...others] : [...same, ...others];
  return ordered;
}
