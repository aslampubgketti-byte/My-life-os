/**
 * Hard safety boundary for isolated Firebase Emulator testing (Phase 3A/3B).
 *
 * Strictly enforces:
 * - Synthetic `demo-*` project ID (default: `demo-my-life-os-test`).
 * - Auth and Firestore emulator hosts must be `localhost` or `127.0.0.1` with a valid port.
 * - Never imports `firebase-applet-config.json` or any production credentials.
 */

export const DEMO_PROJECT_ID = 'demo-my-life-os-test';
export const DEFAULT_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
export const DEFAULT_FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

const LOOPBACK_HOST_PORT_REGEX = /^(127\.0\.0\.1|localhost):(\d{2,5})$/;

export interface EmulatorEnvConfig {
  projectId: string;
  authHost: string;
  authPort: number;
  authHostPort: string;
  firestoreHost: string;
  firestorePort: number;
  firestoreHostPort: string;
}

function parseLoopbackHostPort(label: string, raw: string | undefined): {
  host: string;
  port: number;
  hostPort: string;
} {
  if (!raw || typeof raw !== 'string') {
    throw new Error(
      `[EMULATOR SAFETY ABORT] ${label} must be set to localhost:<port> or 127.0.0.1:<port>.`,
    );
  }
  const trimmed = raw.trim();
  const match = trimmed.match(LOOPBACK_HOST_PORT_REGEX);
  if (!match) {
    throw new Error(
      `[EMULATOR SAFETY ABORT] ${label} must target localhost or 127.0.0.1 only.`,
    );
  }
  const host = match[1];
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`[EMULATOR SAFETY ABORT] ${label} port is out of valid range.`);
  }
  return {host, port, hostPort: `${host}:${port}`};
}

export function assertValidDemoProjectId(projectId: string | undefined): string {
  if (!projectId || typeof projectId !== 'string') {
    throw new Error('[EMULATOR SAFETY ABORT] Project ID is required and must start with "demo-".');
  }
  const trimmed = projectId.trim();
  if (!trimmed.startsWith('demo-') || !/^demo-[a-z0-9-]+$/.test(trimmed)) {
    throw new Error(
      '[EMULATOR SAFETY ABORT] Refusing to run emulator tests with a non-demo project ID.',
    );
  }
  return trimmed;
}

export function assertSafeEmulatorEnv(overrides?: {
  projectId?: string;
  authEmulatorHost?: string;
  firestoreEmulatorHost?: string;
}): EmulatorEnvConfig {
  const projectId = assertValidDemoProjectId(
    overrides?.projectId ??
      process.env.GCLOUD_PROJECT ??
      process.env.GOOGLE_CLOUD_PROJECT ??
      DEMO_PROJECT_ID,
  );
  const auth = parseLoopbackHostPort(
    'FIREBASE_AUTH_EMULATOR_HOST',
    overrides?.authEmulatorHost ?? process.env.FIREBASE_AUTH_EMULATOR_HOST,
  );
  const firestore = parseLoopbackHostPort(
    'FIRESTORE_EMULATOR_HOST',
    overrides?.firestoreEmulatorHost ?? process.env.FIRESTORE_EMULATOR_HOST,
  );

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error(
      '[EMULATOR SAFETY ABORT] GOOGLE_APPLICATION_CREDENTIALS is set; refusing to run with potential production credentials.',
    );
  }

  return {
    projectId,
    authHost: auth.host,
    authPort: auth.port,
    authHostPort: auth.hostPort,
    firestoreHost: firestore.host,
    firestorePort: firestore.port,
    firestoreHostPort: firestore.hostPort,
  };
}
