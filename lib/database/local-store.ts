import fs from "node:fs";
import path from "node:path";

import type {
  AuditStore,
  StoredAnalyticsEvent,
  StoredAudit,
  StoredEmailDelivery,
  StoredFeedback,
  StoredLead,
  StoredShare,
} from "./types";

interface LocalData {
  audits: StoredAudit[];
  shares: StoredShare[];
  leads: StoredLead[];
  deliveries: StoredEmailDelivery[];
  events: StoredAnalyticsEvent[];
  feedback: StoredFeedback[];
  spend: Record<string, number>;
}

const EMPTY_DATA: LocalData = {
  audits: [],
  shares: [],
  leads: [],
  deliveries: [],
  events: [],
  feedback: [],
  spend: {},
};

/**
 * Development/local storage adapter backed by a JSON file under .data/.
 * This is a local adapter, not a production database. When Supabase
 * credentials are configured the app switches to SupabaseStore automatically.
 */
export class LocalStore implements AuditStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  private read(): LocalData {
    try {
      if (!fs.existsSync(this.filePath)) return structuredClone(EMPTY_DATA);
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<LocalData>;
      return {
        audits: parsed.audits ?? [],
        shares: parsed.shares ?? [],
        leads: parsed.leads ?? [],
        deliveries: parsed.deliveries ?? [],
        events: parsed.events ?? [],
        feedback: parsed.feedback ?? [],
        spend: parsed.spend ?? {},
      };
    } catch {
      return structuredClone(EMPTY_DATA);
    }
  }

  private write(data: LocalData): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  /** Serializes read-modify-write cycles within this process. */
  private mutate<T>(fn: (data: LocalData) => T): Promise<T> {
    const run = this.queue.then(() => {
      const data = this.read();
      const result = fn(data);
      this.write(data);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async createAudit(audit: StoredAudit): Promise<void> {
    await this.mutate((data) => {
      data.audits.push(audit);
    });
  }

  async getAuditByAccessIdHash(accessIdHash: string): Promise<StoredAudit | null> {
    const data = this.read();
    return data.audits.find((a) => a.accessIdHash === accessIdHash) ?? null;
  }

  async getAuditById(id: string): Promise<StoredAudit | null> {
    return this.read().audits.find((a) => a.id === id) ?? null;
  }

  async createShare(share: StoredShare): Promise<void> {
    await this.mutate((data) => {
      data.shares.push(share);
    });
  }

  async getShareByPublicId(publicId: string): Promise<StoredShare | null> {
    return this.read().shares.find((s) => s.publicId === publicId) ?? null;
  }

  async getShareByAuditId(auditInternalId: string): Promise<StoredShare | null> {
    return (
      this.read().shares.find(
        (s) => s.auditInternalId === auditInternalId && s.revokedAt === null,
      ) ?? null
    );
  }

  async createLeadWithDelivery(
    lead: StoredLead,
    delivery: StoredEmailDelivery,
  ): Promise<{ lead: StoredLead; delivery: StoredEmailDelivery; created: boolean }> {
    return this.mutate((data) => {
      const existingByKey = data.leads.find((l) => l.idempotencyKey === lead.idempotencyKey);
      const existingByAuditEmail =
        lead.auditInternalId !== null
          ? data.leads.find(
              (l) =>
                l.auditInternalId === lead.auditInternalId &&
                l.email.toLowerCase() === lead.email.toLowerCase(),
            )
          : undefined;
      const existing = existingByKey ?? existingByAuditEmail;
      if (existing) {
        const existingDelivery = data.deliveries.find((d) => d.leadId === existing.id) ?? delivery;
        return { lead: existing, delivery: existingDelivery, created: false };
      }
      data.leads.push(lead);
      data.deliveries.push(delivery);
      return { lead, delivery, created: true };
    });
  }

  async updateEmailDelivery(
    id: string,
    patch: Partial<
      Pick<StoredEmailDelivery, "status" | "providerMessageId" | "attemptCount" | "lastError">
    >,
  ): Promise<void> {
    await this.mutate((data) => {
      const target = data.deliveries.find((d) => d.id === id);
      if (!target) return;
      Object.assign(target, patch, { updatedAt: new Date().toISOString() });
    });
  }

  async recordEvent(event: StoredAnalyticsEvent): Promise<void> {
    await this.mutate((data) => {
      data.events.push({ ...event, id: data.events.length + 1 });
      if (data.events.length > 5_000) data.events.splice(0, data.events.length - 5_000);
    });
  }

  async createFeedback(response: StoredFeedback): Promise<void> {
    await this.mutate((data) => {
      data.feedback.push(response);
    });
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async getSpentMicroUsd(day: string): Promise<number> {
    return this.read().spend[day] ?? 0;
  }

  async reserveSpentMicroUsd(
    day: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<{ allowed: boolean; spentMicroUsd: number }> {
    return this.mutate((data) => {
      const spent = data.spend[day] ?? 0;
      const reserve = Math.max(0, Math.round(reserveMicroUsd));
      if (spent + reserve > capMicroUsd) {
        return { allowed: false, spentMicroUsd: spent };
      }
      data.spend[day] = spent + reserve;
      return { allowed: true, spentMicroUsd: spent + reserve };
    });
  }

  async addSpentMicroUsd(day: string, amountMicroUsd: number): Promise<number> {
    return this.mutate((data) => {
      const next = (data.spend[day] ?? 0) + Math.max(0, Math.round(amountMicroUsd));
      data.spend[day] = next;
      return next;
    });
  }
}
