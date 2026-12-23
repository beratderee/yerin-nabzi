import { createPublicKey, JsonWebKey, KeyObject, verify } from 'node:crypto';
import { Person } from './types';

interface Claims {
  type?: string;
  exp?: number;
  username?: string;
  name?: string;
  email?: string;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/**
 * Checks the identity token that Grafana signs for every request it passes on.
 * The browser never reaches this service directly, and a made-up token fails the signature check.
 */
export class Identity {
  private readonly keys = new Map<string, KeyObject>();

  constructor(private readonly grafanaUrl: string) {}

  /** Undefined for anonymous visitors and for tokens that do not hold up. */
  async read(token: string | undefined, now = Date.now()): Promise<Person | undefined> {
    const parts = token?.split('.') ?? [];
    if (parts.length !== 3) {
      return undefined;
    }
    try {
      const { alg, kid } = decode(parts[0]);
      const key = alg === 'ES256' && typeof kid === 'string' ? await this.findKey(kid) : undefined;
      const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
      const signature = Buffer.from(parts[2], 'base64url');
      if (!key || !verify('sha256', signed, { key, dsaEncoding: 'ieee-p1363' }, signature)) {
        return undefined;
      }
      const claims: Claims = decode(parts[1]);
      const expired = !claims.exp || claims.exp * 1000 < now;
      if (expired || claims.type !== 'user' || !claims.username || !claims.email?.includes('@')) {
        return undefined;
      }
      return { login: claims.username, name: claims.name || claims.username, email: claims.email };
    } catch (error) {
      console.error('Kimlik okunamadı:', error);
      return undefined;
    }
  }

  private async findKey(kid: string): Promise<KeyObject | undefined> {
    if (!this.keys.has(kid)) {
      const answer = await fetch(`${this.grafanaUrl}/api/signing-keys/keys`, { signal: AbortSignal.timeout(5000) });
      const { keys } = (await answer.json()) as { keys: Array<JsonWebKey & { kid: string }> };
      keys.forEach((jwk) => this.keys.set(jwk.kid, createPublicKey({ key: jwk, format: 'jwk' })));
    }
    return this.keys.get(kid);
  }
}
