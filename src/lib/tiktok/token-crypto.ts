import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const algorithm = "aes-256-gcm";

export function encryptTikTokToken(token: string, key: Buffer) {
  if (key.length !== 32) throw new Error("TikTok-tokennyckeln måste vara 32 byte.");
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, key, iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptTikTokToken(encryptedToken: string, key: Buffer) {
  if (key.length !== 32) throw new Error("TikTok-tokennyckeln måste vara 32 byte.");
  const parts = encryptedToken.split(".");
  if (parts.length !== 3) throw new Error("Den lagrade TikTok-tokenen har ogiltigt format.");

  const [encodedIv, encodedTag, encodedCiphertext] = parts;
  const iv = Buffer.from(encodedIv, "base64url");
  const tag = Buffer.from(encodedTag, "base64url");
  const ciphertext = Buffer.from(encodedCiphertext, "base64url");
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Den lagrade TikTok-tokenen har ogiltigt format.");
  }

  const decipher = createDecipheriv(algorithm, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
