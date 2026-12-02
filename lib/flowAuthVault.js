import crypto from "node:crypto";

function getEncryptionKey() {
  const source = process.env.FLOWAUTH_DATA_ENCRYPTION_KEY || process.env.ADMIN_SESSION_SECRET;
  if (!source || Buffer.byteLength(source, "utf8") < 32) {
    throw new Error("A stable 32-character FlowAuth key encryption secret is required");
  }
  return crypto.createHash("sha256").update(source, "utf8").digest();
}

export function encryptFlowAuthKey(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptFlowAuthKey(value) {
  const [version, ivValue, tagValue, encryptedValue] = String(value || "").split(".");
  if (version !== "v1" || !ivValue || !tagValue || !encryptedValue) throw new Error("Invalid encrypted FlowAuth key");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
