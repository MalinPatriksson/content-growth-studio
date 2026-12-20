import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decryptTikTokToken, encryptTikTokToken } from "@/lib/tiktok/token-crypto";

describe("TikTok token encryption", () => {
  it("round-trips an encrypted token", () => {
    const key = randomBytes(32);
    const token = "private-access-token";

    expect(decryptTikTokToken(encryptTikTokToken(token, key), key)).toBe(token);
  });

  it("rejects a token encrypted with a different key", () => {
    const encrypted = encryptTikTokToken("private-access-token", randomBytes(32));

    expect(() => decryptTikTokToken(encrypted, randomBytes(32))).toThrow();
  });
});
