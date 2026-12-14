/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly ENABLE_IPO_PREMIUM_FEATURES?: string;
  readonly VITE_ENABLE_IPO_PREMIUM_FEATURES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
