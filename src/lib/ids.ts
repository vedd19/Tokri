import { createHash, randomBytes } from "node:crypto";

// No 0/O/1/l/I so codes are easy to read aloud and type.
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

/** Short random code for table QR links, e.g. "k7m2x9qa". */
export function shortCode(length = 8): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
