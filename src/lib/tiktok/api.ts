import "server-only";
import { z } from "zod";
import { requireTikTokConfig, type TikTokConfig } from "@/lib/tiktok/config";

const requiredScopes = ["user.info.basic", "user.info.stats", "video.list"] as const;
const apiOrigin = "https://open.tiktokapis.com";

export class TikTokApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
    readonly logId?: string,
  ) {
    super(message);
    this.name = "TikTokApiError";
  }
}

const tokenResponseSchema = z.object({
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
  open_id: z.string().optional(),
  scope: z.string().optional(),
  expires_in: z.number().int().positive().optional(),
  refresh_expires_in: z.number().int().positive().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
  log_id: z.string().optional(),
}).passthrough();

const videoSchema = z.object({
  id: z.string().min(1),
  create_time: z.number().int().nonnegative(),
  title: z.string().nullish().transform((value) => value ?? ""),
  video_description: z.string().nullish().transform((value) => value ?? ""),
  duration: z.number().int().nonnegative(),
  share_url: z.url().refine((value) => {
    const hostname = new URL(value).hostname;
    return hostname === "tiktok.com" || hostname.endsWith(".tiktok.com");
  }),
  view_count: z.number().int().nonnegative(),
  like_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  share_count: z.number().int().nonnegative(),
});

export type TikTokVideo = z.infer<typeof videoSchema>;

const videoListResponseSchema = z.object({
  data: z.object({
    videos: z.array(videoSchema),
    cursor: z.number().int().nonnegative(),
    has_more: z.boolean(),
  }),
  error: z.object({
    code: z.string(),
    message: z.string(),
    log_id: z.string().optional(),
  }),
}).passthrough();

const userInfoResponseSchema = z.object({
  data: z.object({
    user: z.object({
      open_id: z.string().min(1),
      display_name: z.string().min(1),
      follower_count: z.number().int().nonnegative(),
      following_count: z.number().int().nonnegative(),
      likes_count: z.number().int().nonnegative(),
      video_count: z.number().int().nonnegative(),
    }),
  }),
  error: z.object({
    code: z.string(),
    message: z.string(),
    log_id: z.string().optional(),
  }),
}).passthrough();

export type TikTokTokens = {
  accessToken: string;
  refreshToken: string;
  openId: string;
  scopes: string[];
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
};

function parseError(payload: unknown, status: number) {
  if (typeof payload !== "object" || payload === null) {
    return new TikTokApiError("TikTok API-anropet misslyckades.", status);
  }

  const record = payload as Record<string, unknown>;
  const nested = typeof record.error === "object" && record.error !== null
    ? record.error as Record<string, unknown>
    : null;
  const code = typeof nested?.code === "string"
    ? nested.code
    : typeof record.error === "string"
      ? record.error
      : undefined;
  const description = typeof nested?.message === "string"
    ? nested.message
    : typeof record.error_description === "string"
      ? record.error_description
      : undefined;
  const logId = typeof nested?.log_id === "string"
    ? nested.log_id
    : typeof record.log_id === "string"
      ? record.log_id
      : undefined;
  const message = code === "scope_not_authorized" || code === "scope_permission_missed"
    ? "TikTok-behörigheten saknas. Kontrollera och godkänn user.info.basic och video.list."
    : code === "access_token_invalid"
      ? "TikTok-anslutningen behöver förnyas. Koppla kontot igen."
      : `TikTok API-anropet misslyckades${code ? ` (${code})` : ""}${description ? `: ${description}` : "."}`;
  return new TikTokApiError(message, status, code, logId);
}

async function requestTikTok(url: URL, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "TikTok API-anropet tog för lång tid."
      : "Kunde inte nå TikToks API.";
    throw new TikTokApiError(message, 502);
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      if (response.ok) throw new TikTokApiError("TikTok returnerade ett ogiltigt svar.", response.status);
    }
  }
  if (!response.ok) throw parseError(payload, response.status);
  return payload;
}

function parseTokenResponse(payload: unknown): TikTokTokens {
  const parsed = tokenResponseSchema.safeParse(payload);
  if (!parsed.success) throw new TikTokApiError("TikTok returnerade ett ogiltigt tokensvar.", 502);
  const data = parsed.data;
  if (data.error) {
    throw new TikTokApiError(
      `TikTok nekade tokenbegäran: ${data.error_description ?? data.error}.`,
      400,
      data.error,
      data.log_id,
    );
  }
  if (
    !data.access_token ||
    !data.refresh_token ||
    !data.open_id ||
    !data.scope ||
    !data.expires_in ||
    !data.refresh_expires_in
  ) {
    throw new TikTokApiError("TikTok returnerade ofullständig tokeninformation.", 502);
  }

  const scopes = data.scope.split(",").map((scope) => scope.trim()).filter(Boolean);
  const missingScopes = requiredScopes.filter((scope) => !scopes.includes(scope));
  if (missingScopes.length > 0) {
    throw new TikTokApiError(
      `TikTok-åtkomsten saknar scopes: ${missingScopes.join(", ")}. Godkänn dem i TikTok Developer Portal och anslut kontot igen.`,
      403,
      "scope_permission_missed",
    );
  }

  const now = Date.now();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    openId: data.open_id,
    scopes,
    accessTokenExpiresAt: new Date(now + data.expires_in * 1000).toISOString(),
    refreshTokenExpiresAt: new Date(now + data.refresh_expires_in * 1000).toISOString(),
  };
}

async function postTokenForm(config: TikTokConfig, fields: Record<string, string>) {
  const form = new URLSearchParams({
    client_key: config.clientKey,
    client_secret: config.clientSecret,
    ...fields,
  });
  return requestTikTok(new URL("/v2/oauth/token/", apiOrigin), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
}

export function parseTikTokScopes(scope: string) {
  return scope.split(",").map((value) => value.trim()).filter(Boolean);
}

export function hasRequiredTikTokScopes(scopes: string[]) {
  return requiredScopes.every((scope) => scopes.includes(scope));
}

export async function exchangeTikTokCode(code: string) {
  const config = requireTikTokConfig();
  const payload = await postTokenForm(config, {
    code,
    grant_type: "authorization_code",
    redirect_uri: config.redirectUri,
  });
  return parseTokenResponse(payload);
}

export async function refreshTikTokToken(refreshToken: string) {
  const config = requireTikTokConfig();
  const payload = await postTokenForm(config, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  return parseTokenResponse(payload);
}

export async function revokeTikTokToken(accessToken: string) {
  const config = requireTikTokConfig();
  const form = new URLSearchParams({
    client_key: config.clientKey,
    client_secret: config.clientSecret,
    token: accessToken,
  });
  const payload = await requestTikTok(new URL("/v2/oauth/revoke/", apiOrigin), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const parsed = z.object({
    error: z.object({
      code: z.string(),
      message: z.string().optional(),
      log_id: z.string().optional(),
    }),
  }).safeParse(payload);
  if (!parsed.success) throw new TikTokApiError("TikTok returnerade ett ogiltigt svar vid frånkoppling.", 502);
  if (parsed.data.error.code !== "ok") {
    throw new TikTokApiError(
      `TikTok kunde inte återkalla åtkomsten: ${parsed.data.error.message ?? parsed.data.error.code}.`,
      502,
      parsed.data.error.code,
      parsed.data.error.log_id,
    );
  }
}

export async function getTikTokProfile(accessToken: string) {
  const url = new URL("/v2/user/info/", apiOrigin);
  url.searchParams.set("fields", "open_id,display_name,follower_count,following_count,likes_count,video_count");
  const payload = await requestTikTok(url, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  const parsed = userInfoResponseSchema.safeParse(payload);
  if (!parsed.success) throw new TikTokApiError("TikTok returnerade ett ogiltigt profilresultat.", 502);
  if (parsed.data.error.code !== "ok") {
    throw new TikTokApiError(
      `TikTok kunde inte läsa profilen: ${parsed.data.error.message}`,
      502,
      parsed.data.error.code,
      parsed.data.error.log_id,
    );
  }
  return parsed.data.data.user;
}

export async function listTikTokVideos(accessToken: string, cursor?: number) {
  const url = new URL("/v2/video/list/", apiOrigin);
  url.searchParams.set(
    "fields",
    "id,create_time,title,video_description,duration,share_url,view_count,like_count,comment_count,share_count",
  );
  const payload = await requestTikTok(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ max_count: 20, ...(cursor === undefined ? {} : { cursor }) }),
  });
  const parsed = videoListResponseSchema.safeParse(payload);
  if (!parsed.success) throw new TikTokApiError("TikTok returnerade ogiltiga videostatistikfält.", 502);
  if (parsed.data.error.code !== "ok") {
    throw new TikTokApiError(
      `TikTok kunde inte hämta videor: ${parsed.data.error.message}`,
      502,
      parsed.data.error.code,
      parsed.data.error.log_id,
    );
  }
  return parsed.data.data;
}
