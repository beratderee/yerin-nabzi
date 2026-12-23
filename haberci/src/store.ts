import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Subscription } from './types';

const KEPT_MS = 7 * 24 * 60 * 60 * 1000;

interface Saved {
  subscriptions: Subscription[];
  /** "login quakeId" and when it was sent. */
  sent: Array<[string, number]>;
}

/** Subscriptions in one small JSON file. Plenty for a class project, and easy to look into. */
export class Store {
  private readonly subscriptions = new Map<string, Subscription>();
  private readonly sent = new Map<string, number>();

  constructor(private readonly file: string) {
    if (existsSync(file)) {
      const saved: Saved = JSON.parse(readFileSync(file, 'utf8'));
      saved.subscriptions.forEach((item) => this.subscriptions.set(item.login, item));
      saved.sent.forEach(([key, time]) => this.sent.set(key, time));
    }
  }

  all(): Subscription[] {
    return [...this.subscriptions.values()];
  }

  get(login: string): Subscription | undefined {
    return this.subscriptions.get(login);
  }

  put(subscription: Subscription): void {
    this.subscriptions.set(subscription.login, subscription);
    this.save();
  }

  remove(login: string): void {
    this.subscriptions.delete(login);
    this.save();
  }

  wasSent(login: string, quakeId: string): boolean {
    return this.sent.has(`${login} ${quakeId}`);
  }

  markSent(login: string, quakeId: string, now: number): void {
    this.sent.set(`${login} ${quakeId}`, now);
    this.sent.forEach((time, key) => now - time > KEPT_MS && this.sent.delete(key));
    this.save();
  }

  /** Written next to the old file and then swapped, so a crash cannot leave half a file. */
  private save(): void {
    mkdirSync(dirname(this.file), { recursive: true });
    const saved: Saved = { subscriptions: this.all(), sent: [...this.sent] };
    writeFileSync(`${this.file}.tmp`, JSON.stringify(saved, null, 2), { mode: 0o600 });
    renameSync(`${this.file}.tmp`, this.file);
  }
}
