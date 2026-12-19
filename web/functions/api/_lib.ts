export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta?: Record<string, unknown> }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

export interface Env {
  DB: D1Database;
  SESSION_SECRET?: string;
  OWNER_BOOTSTRAP_SECRET?: string;
  LICENSE_HMAC_SECRET?: string;
  LICENSE_SIGNING_PRIVATE_KEY_JWK?: string;
}

export interface PagesContext<E = Env> {
  request: Request;
  env: E;
  params: Record<string, string>;
  next: () => Promise<Response>;
}

export type AppRole = 'owner' | 'admin' | 'master' | 'super_seller' | 'seller';

export interface DbProfile {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  parent_id: string | null;
  is_active: number;
  blocked_reason: string | null;
  blocked_by: string | null;
  blocked_at: string | null;
  cascade_blocked_by: string | null;
  must_change_password?: number;
  created_at: string;
  updated_at: string;
}

export const ROLE_ORDER: AppRole[] = ['owner', 'admin', 'master', 'super_seller', 'seller'];

export function roleRank(role: AppRole): number {
  return ROLE_ORDER.indexOf(role);
}

export function canManageRole(actorRole: AppRole, targetRole: AppRole): boolean {
  const a = roleRank(actorRole);
  const t = roleRank(targetRole);
  return a >= 0 && t > a;
}

export function corsHeaders(origin = '*'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-store',
  };
}

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

export function err(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export function handleOptions(): Response {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

export async function hashPassword(password: string, existingSalt?: string): Promise<{ hash: string; salt: string }> {
  const salt = existingSalt || randomHex(16);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return { hash: toHex(derivedBits), salt };
}

export async function verifyPassword(password: string, expectedHash: string, salt: string): Promise<boolean> {
  const { hash } = await hashPassword(password, salt);
  if (hash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

function getSigningSecret(env: Env): string {
  return env.SESSION_SECRET || env.LICENSE_HMAC_SECRET || 'nasa-cloudflare-pages-d1-session-key-v1';
}

function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function hmacSign(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toHex(sig);
}

export async function signSessionToken(
  payload: { sid: string; uid: string; role: AppRole; exp: number },
  env: Env,
): Promise<string> {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = await hmacSign(encoded, getSigningSecret(env));
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string,
  env: Env,
): Promise<{ sid: string; uid: string; role: AppRole; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = await hmacSign(encoded, getSigningSecret(env));
  if (sig.length !== expectedSig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (diff !== 0) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(encoded));
    if (!parsed?.uid || !parsed?.sid || !parsed?.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)nasa_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function serializeProfile(row: DbProfile) {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    parent_id: row.parent_id,
    is_active: Boolean(row.is_active),
    blocked_reason: row.blocked_reason,
    cascade_blocked_by: row.cascade_blocked_by,
    must_change_password: Boolean(row.must_change_password),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function getAuthContext(request: Request, env: Env): Promise<{ profile: DbProfile; token: string } | null> {
  const token = extractToken(request);
  if (!token) return null;
  const payload = await verifySessionToken(token, env);
  if (!payload) return null;

  const tokenHash = await sha256Hex(token);
  const sessionRow = await env.DB.prepare('SELECT id, expires_at FROM sessions WHERE id = ? AND token_hash = ?')
    .bind(payload.sid, tokenHash)
    .first<{ id: string; expires_at: string }>();
  if (!sessionRow || new Date(sessionRow.expires_at).getTime() < Date.now()) {
    return null;
  }

  const profile = await env.DB.prepare(
    'SELECT id, email, full_name, role, parent_id, is_active, blocked_reason, blocked_by, blocked_at, cascade_blocked_by, must_change_password, created_at, updated_at FROM profiles WHERE id = ?',
  )
    .bind(payload.uid)
    .first<DbProfile>();

  if (!profile) return null;
  return { profile, token };
}

export async function getSubtreeUserIds(db: D1Database, rootId: string): Promise<string[]> {
  const { results } = await db.prepare('SELECT id, parent_id FROM profiles').all<{ id: string; parent_id: string | null }>();
  const childrenMap = new Map<string, string[]>();
  for (const row of results) {
    if (row.parent_id) {
      const list = childrenMap.get(row.parent_id) || [];
      list.push(row.id);
      childrenMap.set(row.parent_id, list);
    }
  }
  const visited = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const child of childrenMap.get(cur) || []) {
      if (!visited.has(child)) {
        visited.add(child);
        queue.push(child);
      }
    }
  }
  return Array.from(visited);
}

export function generateLicenseKeyFromTemplate(template = 'HUMERA-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(64);
  crypto.getRandomValues(bytes);
  let idx = 0;
  return template.replace(/X/g, () => alphabet[bytes[idx++ % bytes.length] % alphabet.length]);
}

export function getKeyPrefix(fullKey: string): string {
  const clean = fullKey.trim().toUpperCase();
  return clean.slice(0, 14);
}

export async function signEd25519Json(payload: Record<string, unknown>, env: Env): Promise<string> {
  if (!env.LICENSE_SIGNING_PRIVATE_KEY_JWK) {
    throw new Error('LICENSE_SIGNING_PRIVATE_KEY_JWK is not configured.');
  }
  const jwk = JSON.parse(env.LICENSE_SIGNING_PRIVATE_KEY_JWK) as JsonWebKey;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['sign']);
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('Ed25519', key, bytes);
  const arr = new Uint8Array(sig);
  let binary = '';
  for (const b of arr) binary += String.fromCharCode(b);
  return btoa(binary);
}
