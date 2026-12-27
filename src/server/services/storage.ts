import { AwsClient } from 'aws4fetch';

export interface UploadObjectParams {
  key: string;
  body: ArrayBuffer | Uint8Array;
  contentType: string;
  customMetadata?: Record<string, string>;
}

export interface StoredObject {
  body: ReadableStream | ArrayBuffer;
  contentType: string;
  size: number;
  etag?: string;
}

/**
 * Clean storage abstraction behind which Backblaze B2 (S3-compatible via aws4fetch)
 * can be swapped for on-premise MinIO or local Linux filesystem storage later
 * without changing any business logic.
 */
export interface StorageService {
  readonly providerName: string;
  upload(params: UploadObjectParams): Promise<{ key: string; size: number }>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
  getStream(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
  deleteMany(keys: string[]): Promise<number>;
}

export interface S3StorageConfig {
  endpoint: string; // e.g. https://s3.us-west-004.backblazeb2.com (or http://minio:9000 on-prem)
  region?: string; // e.g. us-west-004 (auto-detected from B2 endpoint if omitted)
  bucket: string; // e.g. nakhonsawan-clinic-photos
  accessKeyId: string; // Backblaze B2 keyID (or MinIO access key)
  secretAccessKey: string; // Backblaze B2 applicationKey (or MinIO secret key)
}

function encodeS3Key(key: string): string {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function inferRegionFromEndpoint(endpoint: string): string {
  try {
    const host = new URL(endpoint).hostname;
    // Matches Backblaze B2 S3 endpoints: s3.<region>.backblazeb2.com
    const b2Match = host.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/i);
    if (b2Match?.[1]) return b2Match[1];
    // Matches standard AWS/S3 endpoints: s3.<region>.amazonaws.com
    const awsMatch = host.match(/^s3\.([a-z0-9-]+)\.amazonaws\.com$/i);
    if (awsMatch?.[1]) return awsMatch[1];
  } catch {
    // fallback below
  }
  return 'us-east-1';
}

/**
 * Backblaze B2 (10 GB Free Tier, No Credit Card) & MinIO S3-compatible implementation
 * using lightweight `aws4fetch` (Web Crypto SigV4, zero Node.js SDK bloat for Cloudflare Workers).
 */
export class BackblazeB2StorageService implements StorageService {
  readonly providerName = 'backblaze-b2-s3';
  private readonly aws: AwsClient;
  private readonly endpointBase: string;
  private readonly bucket: string;

  constructor(config: S3StorageConfig) {
    this.endpointBase = config.endpoint.replace(/\/+$/, '');
    this.bucket = config.bucket.trim();
    const region = config.region?.trim() || inferRegionFromEndpoint(this.endpointBase);

    this.aws = new AwsClient({
      accessKeyId: config.accessKeyId.trim(),
      secretAccessKey: config.secretAccessKey.trim(),
      service: 's3',
      region,
    });
  }

  private buildObjectUrl(key: string): string {
    return `${this.endpointBase}/${encodeURIComponent(this.bucket)}/${encodeS3Key(key)}`;
  }

  async upload(params: UploadObjectParams): Promise<{ key: string; size: number }> {
    const bytes =
      params.body instanceof Uint8Array ? params.body : new Uint8Array(params.body);

    const headers: Record<string, string> = {
      'Content-Type': params.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    };

    if (params.customMetadata) {
      for (const [k, v] of Object.entries(params.customMetadata)) {
        const safeKey = k.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        if (safeKey) {
          headers[`x-amz-meta-${safeKey}`] = v;
        }
      }
    }

    const res = await this.aws.fetch(this.buildObjectUrl(params.key), {
      method: 'PUT',
      headers,
      body: bytes as BodyInit,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(
        `Backblaze B2 upload failed (${res.status}): ${errBody.slice(0, 200)}`
      );
    }

    return {
      key: params.key,
      size: bytes.byteLength,
    };
  }

  /**
   * Generates a SigV4 presigned GET URL so browsers fetch images directly from Backblaze B2
   * while keeping the bucket private (no Worker bandwidth overhead).
   */
  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const clampedExpiry = Math.min(604800, Math.max(60, Math.floor(expiresInSeconds)));
    const url = new URL(this.buildObjectUrl(key));
    url.searchParams.set('X-Amz-Expires', String(clampedExpiry));

    const signed = await this.aws.sign(url.toString(), {
      method: 'GET',
      aws: { signQuery: true },
    });

    return signed.url;
  }

  async getStream(key: string): Promise<StoredObject | null> {
    const res = await this.aws.fetch(this.buildObjectUrl(key), {
      method: 'GET',
    });

    if (res.status === 404) return null;
    if (!res.ok || !res.body) {
      throw new Error(`Backblaze B2 get failed (${res.status})`);
    }

    return {
      body: res.body,
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      size: Number(res.headers.get('content-length') || 0),
      etag: res.headers.get('etag') || undefined,
    };
  }

  async delete(key: string): Promise<void> {
    const res = await this.aws.fetch(this.buildObjectUrl(key), {
      method: 'DELETE',
    });

    // 200, 204, and 404 are all valid idempotent delete outcomes
    if (!res.ok && res.status !== 404) {
      const errBody = await res.text().catch(() => '');
      throw new Error(
        `Backblaze B2 delete failed (${res.status}): ${errBody.slice(0, 200)}`
      );
    }
  }

  async deleteMany(keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    // Bounded concurrent signed DELETEs work identically on Backblaze B2 & on-prem MinIO
    // without requiring non-WebCrypto MD5 hashing for S3 Multi-Object Delete XML.
    const CONCURRENCY = 10;
    let deleted = 0;

    for (let i = 0; i < keys.length; i += CONCURRENCY) {
      const batch = keys.slice(i, i + CONCURRENCY);
      await Promise.all(batch.map((k) => this.delete(k)));
      deleted += batch.length;
    }

    return deleted;
  }
}

/**
 * Local development fallback when B2_KEY_ID / B2_APPLICATION_KEY are not yet set in `.dev.vars`.
 * Serves uploaded images via `/api/photos/file/:key` so the local prototype remains testable.
 */
class DevMemoryStorageService implements StorageService {
  readonly providerName = 'dev-memory-fallback';
  private readonly store = new Map<
    string,
    { bytes: Uint8Array; contentType: string }
  >();

  async upload(params: UploadObjectParams): Promise<{ key: string; size: number }> {
    const bytes =
      params.body instanceof Uint8Array
        ? new Uint8Array(params.body)
        : new Uint8Array(params.body);
    this.store.set(params.key, {
      bytes,
      contentType: params.contentType || 'application/octet-stream',
    });
    return { key: params.key, size: bytes.byteLength };
  }

  async getSignedUrl(key: string): Promise<string> {
    return `/api/photos/file/${encodeURIComponent(key)}`;
  }

  async getStream(key: string): Promise<StoredObject | null> {
    const item = this.store.get(key);
    if (!item) return null;
    return {
      body: item.bytes.buffer.slice(
        item.bytes.byteOffset,
        item.bytes.byteOffset + item.bytes.byteLength
      ) as ArrayBuffer,
      contentType: item.contentType,
      size: item.bytes.byteLength,
    };
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async deleteMany(keys: string[]): Promise<number> {
    let count = 0;
    for (const k of keys) {
      this.store.delete(k);
      count++;
    }
    return count;
  }
}

const sharedDevStorage = new DevMemoryStorageService();

export interface StorageEnv {
  B2_ENDPOINT?: string;
  B2_REGION?: string;
  B2_BUCKET_NAME?: string;
  B2_KEY_ID?: string;
  B2_APPLICATION_KEY?: string;
  APP_ENV?: string;
}

/**
 * Factory creating the active StorageService from Worker environment variables.
 * Uses Backblaze B2 (S3-compatible via aws4fetch) whenever credentials are configured.
 */
export function createStorageService(env: StorageEnv): StorageService {
  const hasB2Creds = Boolean(
    env.B2_ENDPOINT?.trim() &&
      env.B2_BUCKET_NAME?.trim() &&
      env.B2_KEY_ID?.trim() &&
      env.B2_APPLICATION_KEY?.trim()
  );

  if (hasB2Creds) {
    return new BackblazeB2StorageService({
      endpoint: env.B2_ENDPOINT!,
      region: env.B2_REGION,
      bucket: env.B2_BUCKET_NAME!,
      accessKeyId: env.B2_KEY_ID!,
      secretAccessKey: env.B2_APPLICATION_KEY!,
    });
  }

  if (env.APP_ENV === 'development') {
    return sharedDevStorage;
  }

  throw new Error(
    'Backblaze B2 storage credentials are not configured. Set B2_ENDPOINT, B2_BUCKET_NAME, B2_KEY_ID, and B2_APPLICATION_KEY.'
  );
}

/**
 * Generate a deterministic, fiscal-year-partitioned object key for easy lifecycle management.
 * Example: fy2569/clinic_abc123/assess_xyz789/exam_room/1712345678-uuid.webp
 */
export function buildPhotoStorageKey(params: {
  fiscalYear: number;
  clinicId: string;
  assessmentId: string;
  sectionCode: string;
  extension: string;
}): string {
  const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'webp';
  const uniqueId = crypto.randomUUID().slice(0, 12);
  return `fy${params.fiscalYear}/${params.clinicId}/${params.assessmentId}/${params.sectionCode}/${Date.now()}-${uniqueId}.${safeExt}`;
}
