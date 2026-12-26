function metaEnv(name: keyof ImportMetaEnv): string | undefined {
  const value = import.meta.env[name];
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function readEnv(name: keyof ImportMetaEnv, fallback?: string): string | undefined {
  return process.env[name]?.trim() || metaEnv(name) || fallback;
}

function required(name: keyof ImportMetaEnv, fallback?: string): string {
  const value = readEnv(name, fallback);
  if (!value) {
    throw new Error(`Missing required environment variable ${name}.`);
  }
  return value;
}

export function getDatabaseUrl(): string {
  return required(
    "DATABASE_URL",
    "postgres://cv:cv@localhost:5432/cv",
  );
}

export function getAdminPassword(): string {
  return required("ADMIN_PASSWORD", "cv-admin");
}

export function getSessionSecret(): string {
  return required("SESSION_SECRET", "dev-session-secret-change-me");
}

export function getSiteUrl(): string {
  return (readEnv("SITE_URL") || "https://www.jaussoin.com").replace(
    /\/$/,
    "",
  );
}

export function getClaudeModel(): string {
  return readEnv("CLAUDE_MODEL") || "claude-sonnet-5-5";
}

export function getAnthropicApiKey(): string | undefined {
  return readEnv("ANTHROPIC_API_KEY");
}

export function getServerOrigin(request?: Request): string {
  if (request) {
    return new URL(request.url).origin;
  }

  const host = readEnv("HOST") || "127.0.0.1";
  const port = readEnv("PORT") || "3000";
  const publicHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  return `http://${publicHost}:${port}`;
}
