import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import type {Request, Response, NextFunction, RequestHandler} from 'express';
import {initializeApp, getApp, getApps, type App} from 'firebase-admin/app';
import {getAuth, type DecodedIdToken} from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AuthenticatedFirebaseUser {
  uid: string;
  emailVerified: true;
}

export interface VerifiedAuthRequest extends Request {
  auth?: AuthenticatedFirebaseUser;
}

export type AuthErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_TOKEN_MALFORMED'
  | 'AUTH_TOKEN_INVALID'
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_TOKEN_REVOKED'
  | 'AUTH_USER_DISABLED'
  | 'EMAIL_NOT_VERIFIED'
  | 'OWNER_ACCESS_DENIED'
  | 'OWNER_CONFIG_UNAVAILABLE'
  | 'AUTH_VERIFICATION_UNAVAILABLE';

export type FirebaseTokenVerifier = (
  idToken: string,
) => Promise<Pick<DecodedIdToken, 'uid' | 'email_verified'>>;

function readProjectIdFromAppletConfig(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '../firebase-applet-config.json'),
    path.resolve(__dirname, 'firebase-applet-config.json'),
  ];
  for (const configPath of candidates) {
    if (!fs.existsSync(configPath)) continue;
    try {
      const raw = fs.readFileSync(configPath, 'utf8');
      const parsed = JSON.parse(raw) as {projectId?: unknown};
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim().length > 0) {
        return parsed.projectId.trim();
      }
    } catch {
      // Ignore unreadable candidate and continue fallback resolution.
    }
  }
  return undefined;
}

export function resolveAdminProjectId(): string | undefined {
  const envProject =
    process.env.GCLOUD_PROJECT?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim();
  if (envProject) return envProject;
  return readProjectIdFromAppletConfig();
}

/**
 * Lazily initializes the Firebase Admin SDK singleton once.
 * Uses Application Default Credentials / emulator env vars without embedding keys.
 */
export function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const projectId = resolveAdminProjectId();
  if (projectId) {
    return initializeApp({projectId});
  }
  return initializeApp();
}

/**
 * Verifies a Firebase ID token without enabling checkRevoked.
 * Retains full cryptographic RS256 signature verification, expiration (exp)
 * validation, project audience/issuer checks, kid/alg validation, and UID extraction.
 *
 * Production verification does NOT perform immediate token revocation or
 * disabled-account checks because the current AI Studio Starter Tier environment
 * does not support granting the IAM permissions (roles/firebaseauth.viewer)
 * required by Firebase Admin backend user lookups. A previously issued valid
 * ID token may therefore remain accepted until its natural expiration (typically
 * around one hour). This limitation is accepted for the current single-owner
 * Starter Tier environment.
 *
 * If the Firebase project later becomes a user-owned GCP project with the
 * required IAM permissions, enabling revocation checking (checkRevoked=true)
 * can be reconsidered.
 *
 * NOTE: firebase-admin@14.7.0 automatically performs revocation checks in Auth
 * Emulator mode (isEmulator === true) even when checkRevoked is omitted/false.
 */
export const verifyFirebaseIdToken: FirebaseTokenVerifier = async (idToken: string) => {
  const app = getFirebaseAdminApp();
  return getAuth(app).verifyIdToken(idToken);
};

export function extractBearerToken(
  authorizationHeader: string | string[] | undefined,
): {ok: true; token: string} | {ok: false; code: 'AUTH_REQUIRED' | 'AUTH_TOKEN_MALFORMED'} {
  if (authorizationHeader === undefined) {
    return {ok: false, code: 'AUTH_REQUIRED'};
  }
  if (typeof authorizationHeader !== 'string') {
    return {ok: false, code: 'AUTH_TOKEN_MALFORMED'};
  }
  const trimmed = authorizationHeader.trim();
  if (!trimmed) {
    return {ok: false, code: 'AUTH_REQUIRED'};
  }
  const match = trimmed.match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1]) {
    return {ok: false, code: 'AUTH_TOKEN_MALFORMED'};
  }
  return {ok: true, token: match[1]};
}

function sendAuthError(
  res: Response,
  status: number,
  error: AuthErrorCode,
  message: string,
  wwwAuthenticate?: string,
): void {
  if (wwwAuthenticate) {
    res.setHeader('WWW-Authenticate', wwwAuthenticate);
  }
  res.status(status).json({
    provider: 'gemini',
    ok: false,
    error,
    retryable: false,
    message,
  });
}

function classifyAdminAuthError(err: unknown): {
  status: number;
  code: AuthErrorCode;
  message: string;
  wwwAuthenticate?: string;
} {
  const rawCode =
    err && typeof err === 'object' && 'code' in err && typeof (err as {code?: unknown}).code === 'string'
      ? (err as {code: string}).code
      : '';

  switch (rawCode) {
    case 'auth/id-token-revoked':
      return {
        status: 401,
        code: 'AUTH_TOKEN_REVOKED',
        message: 'Sessiya bekor qilingan. Qayta tizimga kiring.',
        wwwAuthenticate: 'Bearer error="invalid_token"',
      };
    case 'auth/id-token-expired':
      return {
        status: 401,
        code: 'AUTH_TOKEN_EXPIRED',
        message: 'Sessiya muddati tugagan. Qayta tizimga kiring.',
        wwwAuthenticate: 'Bearer error="invalid_token"',
      };
    case 'auth/user-disabled':
      return {
        status: 403,
        code: 'AUTH_USER_DISABLED',
        message: 'Ushbu hisob vaqtincha bloklangan.',
      };
    case 'auth/insufficient-permission':
    case 'auth/internal-error':
    case 'app/invalid-credential':
      return {
        status: 503,
        code: 'AUTH_VERIFICATION_UNAVAILABLE',
        message: 'Autentifikatsiya tekshiruvi vaqtincha mavjud emas.',
      };
    default:
      return {
        status: 401,
        code: 'AUTH_TOKEN_INVALID',
        message: 'Yaroqsiz autentifikatsiya tokeni.',
        wwwAuthenticate: 'Bearer error="invalid_token"',
      };
  }
}

export function createRequireVerifiedFirebaseUser(
  verifier: FirebaseTokenVerifier = verifyFirebaseIdToken,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const extracted = extractBearerToken(req.headers.authorization);
    if (!extracted.ok) {
      const msg =
        extracted.code === 'AUTH_REQUIRED'
          ? 'AI funksiyalaridan foydalanish uchun tizimga kiring.'
          : 'Autentifikatsiya sarlavhasi notoʻgʻri formatda.';
      sendAuthError(
        res,
        401,
        extracted.code,
        msg,
        extracted.code === 'AUTH_TOKEN_MALFORMED'
          ? 'Bearer error="invalid_request"'
          : 'Bearer',
      );
      return;
    }

    let decoded: Pick<DecodedIdToken, 'uid' | 'email_verified'>;
    try {
      decoded = await verifier(extracted.token);
    } catch (err: unknown) {
      const classified = classifyAdminAuthError(err);
      const rawCode =
        err && typeof err === 'object' && 'code' in err && typeof (err as {code?: unknown}).code === 'string'
          ? (err as {code: string}).code
          : 'unknown';
      if (classified.status === 503) {
        console.error('Firebase Admin token verification unavailable:', {code: rawCode});
      }
      sendAuthError(
        res,
        classified.status,
        classified.code,
        classified.message,
        classified.wwwAuthenticate,
      );
      return;
    }

    if (!decoded || typeof decoded.uid !== 'string' || decoded.uid.trim().length === 0) {
      sendAuthError(
        res,
        401,
        'AUTH_TOKEN_INVALID',
        'Yaroqsiz autentifikatsiya tokeni.',
        'Bearer error="invalid_token"',
      );
      return;
    }

    if (decoded.email_verified !== true) {
      sendAuthError(
        res,
        403,
        'EMAIL_NOT_VERIFIED',
        'AI funksiyalaridan foydalanish uchun email manzilingizni tasdiqlang.',
      );
      return;
    }

    // Authenticated identity comes exclusively from the verified Firebase ID token.
    (req as VerifiedAuthRequest).auth = {
      uid: decoded.uid,
      emailVerified: true,
    };
    next();
  };
}

export const requireVerifiedFirebaseUser: RequestHandler = createRequireVerifiedFirebaseUser();

/**
 * Reads the configured single-owner Firebase UID from the server environment.
 * Returns undefined when unset or whitespace-only so callers fail closed.
 * Never exposed to frontend code, API responses, or logs.
 */
export function readConfiguredAiOwnerUid(): string | undefined {
  const raw = process.env.ALLOWED_AI_OWNER_UID;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Compares two UID strings in constant time by hashing both to fixed-length SHA-256 digests.
 */
export function timingSafeUidEquals(actualUid: string, expectedUid: string): boolean {
  const actualDigest = crypto.createHash('sha256').update(actualUid, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(expectedUid, 'utf8').digest();
  return crypto.timingSafeEqual(actualDigest, expectedDigest);
}

/**
 * Owner-only authorization middleware executed strictly after requireVerifiedFirebaseUser.
 * Reads verified identity exclusively from req.auth.uid (never body, query, or headers).
 * Fails closed with HTTP 503 when ALLOWED_AI_OWNER_UID is missing or empty.
 */
export function createRequireAiOwner(
  getAllowedOwnerUid: () => string | undefined = readConfiguredAiOwnerUid,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authUid = (req as VerifiedAuthRequest).auth?.uid;
    if (!authUid || (req as VerifiedAuthRequest).auth?.emailVerified !== true) {
      sendAuthError(
        res,
        401,
        'AUTH_REQUIRED',
        'AI funksiyalaridan foydalanish uchun tizimga kiring.',
        'Bearer',
      );
      return;
    }

    const configuredOwnerUid = getAllowedOwnerUid();
    if (!configuredOwnerUid || configuredOwnerUid.trim().length === 0) {
      sendAuthError(
        res,
        503,
        'OWNER_CONFIG_UNAVAILABLE',
        'AI xizmati hozircha sozlanmagan.',
      );
      return;
    }

    if (!timingSafeUidEquals(authUid, configuredOwnerUid.trim())) {
      sendAuthError(
        res,
        403,
        'OWNER_ACCESS_DENIED',
        'AI funksiyalaridan faqat ilova egasi foydalanishi mumkin.',
      );
      return;
    }

    next();
  };
}

export const requireAiOwner: RequestHandler = createRequireAiOwner();

