/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly ADMIN_PASSWORD?: string;
  readonly SESSION_SECRET?: string;
  readonly ANTHROPIC_API_KEY?: string;
  readonly CLAUDE_MODEL?: string;
  readonly DATABASE_URL?: string;
  readonly SITE_URL?: string;
  readonly HOST?: string;
  readonly PORT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
