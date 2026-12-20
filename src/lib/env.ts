function required(name: string, fallback?: string): string {
  const value = process.env[name]?.trim() || fallback;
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
  return (process.env.SITE_URL?.trim() || "https://www.jaussoin.com").replace(
    /\/$/,
    "",
  );
}

export function getClaudeModel(): string {
  return process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-5-5";
}

export function getAnthropicApiKey(): string | undefined {
  const value = process.env.ANTHROPIC_API_KEY?.trim();
  return value || undefined;
}

export function getServerOrigin(): string {
  const host = process.env.HOST?.trim() || "127.0.0.1";
  const port = process.env.PORT?.trim() || "3000";
  const publicHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  return `http://${publicHost}:${port}`;
}