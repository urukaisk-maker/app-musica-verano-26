# Verano 26 · La máquina del verano

Una app web de música de verano. El **clima** de tu ciudad elige el ambiente, **Deezer** pone los temas (previews de 30 s), **Lyrics.ovh** busca letras y **Radio Browser** da emisoras en directo.

Todas las APIs son **públicas y gratuitas, sin claves**. Si la red falla, la app sigue funcionando con un catálogo de demo que se reproduce con un motor de sonido sintetizado en el navegador.

## APIs usadas

| API | Uso | Clave |
|---|---|---|
| [Deezer](https://developers.deezer.com/api) | Listas por género, búsqueda, previews y portadas | No |
| [Open-Meteo](https://open-meteo.com/) | Geocodificación y clima actual | No |
| [Lyrics.ovh](https://lyricsovh.docs.apiary.io/) | Letras | No |
| [Radio Browser](https://api.radio-browser.info/) | Emisoras en directo por etiqueta | No |

Notas de uso:
- Los previews de Deezer son solo para escucha personal dentro de la app. Mantén el crédito a Deezer.
- Lyrics.ovh es un servicio comunitario sin garantías: puede devolver «no disponible».
- Radio Browser es mantenida por voluntarios; la app prueba varios mirrors y solo muestra emisoras HTTPS.

## Requisitos (Garuda Linux / Arch)

- **Node.js 20.19+ o 22+** (recomendado: LTS)
- **npm** (viene con Node)
- Un navegador moderno (Firefox o Chromium)

En Garuda, la forma más cómoda de instalar Node es con `pacman`:

```bash
sudo pacman -S --needed nodejs npm
node -v   # debe ser >= 20.19
```

Si prefieres gestionar versiones, usa `fnm` o `nvm` en vez de los paquetes del sistema:

```bash
paru -S fnm-bin      # o: sudo pacman -S fnm
fnm install 22 && fnm use 22
```

No hace falta Python ni ningún paquete de audio del sistema.

## Puesta en marcha local

```bash
git clone https://github.com/urukaisk-maker/app-musica-verano-26.git
cd app-musica-verano-26
npm ci                 # instala exactamente lo que dice package-lock.json
cp .env.example .env   # opcional: solo para cambiar la ciudad por defecto
npm run dev            # http://localhost:5173
```

Comandos disponibles:

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente (escucha en `0.0.0.0`) |
| `npm run typecheck` | Comprueba tipos TypeScript sin generar archivos |
| `npm run build` | Typecheck + build de producción en `dist/` |
| `npm run preview` | Sirve `dist/` en `http://localhost:4173` para probar el build |

## Variables de entorno

Todas son opcionales y empiezan por `VITE_` (se leen en tiempo de build). Ver `.env.example`.

| Variable | Por defecto | Descripción |
|---|---|---|
| `VITE_DEFAULT_CITY` | `Barcelona` | Ciudad inicial del panel de clima |
| `VITE_DEMO_ONLY` | `false` | `true` desactiva todas las llamadas de red y usa solo el catálogo de demo |

## Despliegue en Vercel

El repositorio incluye `vercel.json` (framework Vite, `npm run build`, salida `dist/`). Importa el repo en Vercel y se despliega sin configuración extra.

## Estructura

```
src/
  App.tsx             Interfaz principal, reproductor y pestañas
  main.tsx            Punto de entrada React
  styles.css          Estilos (mobile-first, respeta prefers-reduced-motion)
  types.ts            Tipos compartidos
  lib/api.ts          Cliente de Deezer, Open-Meteo, Lyrics.ovh y Radio Browser
  lib/synth.ts        Motor de audio sintetizado (Web Audio API) para el modo demo
  data/demo.ts        Catálogo offline y portadas SVG generadas
```

## Limitaciones conocidas

- No hay tests automatizados todavía (ver ideas abajo).
- En el modo demo, el «progreso» de cada tema no es real: el sintetizador no tiene duración de pista.
- Los IDs de género de Deezer (`deezerGenre` en `App.tsx`) son los de su catálogo público y pueden cambiar.
- Los favoritos se guardan en `localStorage` del navegador; no hay cuentas ni sincronización.

## Ideas para la siguiente versión

- Tests unitarios de `suggestVibe` y de la normalización de pistas (Vitest).
- Caché de imágenes y modo offline con Service Worker.
- Vista de «mezcla de la semana» guardada en `localStorage`.

## Licencia

MIT. Ver [LICENSE](./LICENSE). El contenido musical y las marcas pertenecen a sus titulares.
