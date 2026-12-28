import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "starclass_admin";
const SESSION_SECONDS = 60 * 60 * 8;

let cachedKey = null;

// Sin ADMIN_PASSWORD no hay credenciales y el panel queda cerrado.
function getAdminCredentials() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  return { user: process.env.ADMIN_USER || "admin", password };
}

// La clave de firma sale de las credenciales: al cambiarlas, las sesiones abiertas se cierran.
function getSessionKey() {
  const credentials = getAdminCredentials();
  if (!credentials) return null;

  const { user, password } = credentials;
  if (cachedKey?.user !== user || cachedKey?.password !== password) {
    cachedKey = { user, password, key: crypto.scryptSync(password, `starclass-admin:${user}`, 32) };
  }
  return cachedKey.key;
}

function sign(expires, key) {
  return crypto.createHmac("sha256", key).update(`admin.${expires}`).digest("base64url");
}

function safeEqual(a, b) {
  const digest = (value) => crypto.createHash("sha256").update(String(value ?? "")).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

export function isAdminConfigured() {
  return Boolean(getAdminCredentials());
}

export function verifyAdminCredentials(user, password) {
  const credentials = getAdminCredentials();
  if (!credentials) return false;

  const userOk = safeEqual(user, credentials.user);
  const passwordOk = safeEqual(password, credentials.password);
  return userOk && passwordOk;
}

export function isAdminSession() {
  const value = cookies().get(COOKIE_NAME)?.value;
  const key = getSessionKey();
  if (!value || !key) return false;

  const [expires, signature, ...rest] = value.split(".");
  if (rest.length || !signature || !/^\d{1,12}$/.test(expires)) return false;
  if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  return safeEqual(signature, sign(expires, key));
}

export function setAdminSession() {
  const key = getSessionKey();
  if (!key) throw new Error("Falta configurar ADMIN_PASSWORD.");

  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  cookies().set(COOKIE_NAME, `${expires}.${sign(expires, key)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearAdminSession() {
  cookies().delete(COOKIE_NAME);
}
