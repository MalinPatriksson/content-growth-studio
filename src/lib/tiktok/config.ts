import "server-only";

const requiredVariables = [
  "TIKTOK_CLIENT_KEY",
  "TIKTOK_CLIENT_SECRET",
  "TIKTOK_REDIRECT_URI",
  "TIKTOK_TOKEN_ENCRYPTION_KEY",
] as const;

export type TikTokConfig = {
  clientKey: string;
  clientSecret: string;
  redirectUri: string;
  tokenEncryptionKey: Buffer;
};

export function getTikTokConfigStatus() {
  const missing = requiredVariables.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) return { configured: false as const, missing };

  const redirectUri = process.env.TIKTOK_REDIRECT_URI!.trim();
  let redirect: URL;
  try {
    redirect = new URL(redirectUri);
  } catch {
    return { configured: false as const, missing: [], error: "Ogiltig TIKTOK_REDIRECT_URI." };
  }
  if (
    redirect.protocol !== "https:" ||
    redirect.pathname !== "/api/tiktok/callback" ||
    redirect.search ||
    redirect.hash
  ) {
    return {
      configured: false as const,
      missing: [],
      error: "TIKTOK_REDIRECT_URI måste vara en registrerad HTTPS-adress till /api/tiktok/callback utan parametrar.",
    };
  }

  const tokenEncryptionKey = Buffer.from(process.env.TIKTOK_TOKEN_ENCRYPTION_KEY!.trim(), "base64");
  if (tokenEncryptionKey.length !== 32) {
    return {
      configured: false as const,
      missing: [],
      error: "TIKTOK_TOKEN_ENCRYPTION_KEY måste vara en Base64-kodad nyckel på 32 byte.",
    };
  }

  return { configured: true as const, missing: [] };
}

export function requireTikTokConfig(): TikTokConfig {
  const status = getTikTokConfigStatus();
  if (!status.configured) {
    throw new Error(status.error ?? `Saknade TikTok-miljövariabler: ${status.missing.join(", ")}.`);
  }

  return {
    clientKey: process.env.TIKTOK_CLIENT_KEY!.trim(),
    clientSecret: process.env.TIKTOK_CLIENT_SECRET!.trim(),
    redirectUri: process.env.TIKTOK_REDIRECT_URI!.trim(),
    tokenEncryptionKey: Buffer.from(process.env.TIKTOK_TOKEN_ENCRYPTION_KEY!.trim(), "base64"),
  };
}
