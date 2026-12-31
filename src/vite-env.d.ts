/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEFAULT_CITY?: string;
  readonly VITE_DEMO_ONLY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
