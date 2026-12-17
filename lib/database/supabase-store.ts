import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type {
  AuditStore,
  StoredAnalyticsEvent,
  StoredAudit,
  StoredEmailDelivery,
  StoredFeedback,
  StoredLead,
  StoredShare,
} from "./types";

/**
 * Supabase Postgres adapter (service-role client, server-only).
 * Tables and RLS policies live in supabase/migrations/0001_init.sql.
 * The service-role key is read from server env only and never leaves the server.
 */
export class SupabaseStore implements AuditStore {
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string, client?: SupabaseClient) {
    this.client =
      client ??
      createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
  }

  async createAudit(audit: StoredAudit): Promise<void> {
    const { error } = await this.client.from("audits").insert({
      id: audit.id,
      access_id_hash: audit.accessIdHash,
      created_at: audit.createdAt,
      currency: audit.currency,
      team_size: audit.teamSize,
      primary_use_case: audit.primaryUseCase,
      input_snapshot: audit.inputSnapshot,
      result_snapshot: audit.resultSnapshot,
      pricing_version: audit.pricingVersion,
      expires_at: audit.expiresAt,
    });
    if (error) throw new Error(`createAudit failed: ${error.message}`);
  }

  private mapAuditRow(row: Record<string, unknown>): StoredAudit {
    return {
      id: row.id as string,
      accessIdHash: row.access_id_hash as string,
      createdAt: row.created_at as string,
      currency: "USD",
      teamSize: (row.team_size as number | null) ?? null,
      primaryUseCase: (row.primary_use_case as string | null) ?? null,
      inputSnapshot: row.input_snapshot as StoredAudit["inputSnapshot"],
      resultSnapshot: row.result_snapshot as StoredAudit["resultSnapshot"],
      pricingVersion: row.pricing_version as string,
      expiresAt: row.expires_at as string,
    };
  }

  async getAuditByAccessIdHash(accessIdHash: string): Promise<StoredAudit | null> {
    const { data, error } = await this.client
      .from("audits")
      .select("*")
      .eq("access_id_hash", accessIdHash)
      .maybeSingle();
    if (error) throw new Error(`getAudit failed: ${error.message}`);
    return data ? this.mapAuditRow(data as Record<string, unknown>) : null;
  }

  async getAuditById(id: string): Promise<StoredAudit | null> {
    const { data, error } = await this.client.from("audits").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`getAudit failed: ${error.message}`);
    return data ? this.mapAuditRow(data as Record<string, unknown>) : null;
  }

  async createShare(share: StoredShare): Promise<void> {
    const { error } = await this.client.from("shared_reports").insert({
      public_id: share.publicId,
      audit_id: share.auditInternalId,
      sanitized_result: share.sanitizedResult,
      created_at: share.createdAt,
      revoked_at: share.revokedAt,
    });
    // 23505 = another request created the active share for this audit first;
    // the caller re-reads the persisted share so both callers get the same URL.
    if (error && error.code !== "23505") throw new Error(`createShare failed: ${error.message}`);
  }

  private mapShareRow(row: Record<string, unknown>): StoredShare {
    return {
      publicId: row.public_id as string,
      auditInternalId: row.audit_id as string,
      sanitizedResult: row.sanitized_result as StoredShare["sanitizedResult"],
      createdAt: row.created_at as string,
      revokedAt: (row.revoked_at as string | null) ?? null,
    };
  }

  async getShareByPublicId(publicId: string): Promise<StoredShare | null> {
    const { data, error } = await this.client
      .from("shared_reports")
      .select("*")
      .eq("public_id", publicId)
      .maybeSingle();
    if (error) throw new Error(`getShare failed: ${error.message}`);
    return data ? this.mapShareRow(data as Record<string, unknown>) : null;
  }

  async getShareByAuditId(auditInternalId: string): Promise<StoredShare | null> {
    const { data, error } = await this.client
      .from("shared_reports")
      .select("*")
      .eq("audit_id", auditInternalId)
      .is("revoked_at", null)
      .maybeSingle();
    if (error) throw new Error(`getShare failed: ${error.message}`);
    return data ? this.mapShareRow(data as Record<string, unknown>) : null;
  }

  async createLeadWithDelivery(
    lead: StoredLead,
    delivery: StoredEmailDelivery,
  ): Promise<{ lead: StoredLead; delivery: StoredEmailDelivery; created: boolean }> {
    const existing = await this.findExistingLead(lead, delivery);
    if (existing) return existing;

    const leadInsert = await this.client.from("leads").insert({
      id: lead.id,
      audit_id: lead.auditInternalId,
      email: lead.email,
      company_name: lead.companyName,
      role: lead.role,
      spend_band: lead.spendBand,
      marketing_consent: lead.marketingConsent,
      created_at: lead.createdAt,
      idempotency_key: lead.idempotencyKey,
    });
    if (leadInsert.error) {
      if (leadInsert.error.code === "23505") {
        // Concurrent duplicate or case-insensitive email match: re-read once.
        const retry = await this.findExistingLead(lead, delivery);
        if (retry) return retry;
      }
      throw new Error(`createLead failed: ${leadInsert.error.message}`);
    }

    const deliveryInsert = await this.client.from("email_deliveries").insert({
      id: delivery.id,
      lead_id: delivery.leadId,
      idempotency_key: delivery.idempotencyKey,
      provider_message_id: delivery.providerMessageId,
      status: delivery.status,
      attempt_count: delivery.attemptCount,
      last_error: delivery.lastError,
      created_at: delivery.createdAt,
      updated_at: delivery.updatedAt,
    });
    if (deliveryInsert.error)
      throw new Error(`createDelivery failed: ${deliveryInsert.error.message}`);
    return { lead, delivery, created: true };
  }

  /** Looks up an existing lead by idempotency key or by (audit, email). Emails are lowercased by the schema. */
  private async findExistingLead(
    lead: StoredLead,
    fallbackDelivery: StoredEmailDelivery,
  ): Promise<{ lead: StoredLead; delivery: StoredEmailDelivery; created: boolean } | null> {
    const filter = lead.auditInternalId
      ? `idempotency_key.eq.${lead.idempotencyKey},and(audit_id.eq.${lead.auditInternalId},email.eq.${lead.email})`
      : `idempotency_key.eq.${lead.idempotencyKey}`;
    const existingRes = await this.client.from("leads").select("*").or(filter).maybeSingle();
    if (existingRes.error && existingRes.error.code !== "PGRST116") {
      throw new Error(`lead lookup failed: ${existingRes.error.message}`);
    }
    if (!existingRes.data) return null;
    const existing = this.mapLeadRow(existingRes.data as Record<string, unknown>);
    const deliveryRes = await this.client
      .from("email_deliveries")
      .select("*")
      .eq("lead_id", existing.id)
      .maybeSingle();
    return {
      lead: existing,
      delivery: deliveryRes.data
        ? this.mapDeliveryRow(deliveryRes.data as Record<string, unknown>)
        : fallbackDelivery,
      created: false,
    };
  }

  private mapLeadRow(row: Record<string, unknown>): StoredLead {
    return {
      id: row.id as string,
      auditInternalId: (row.audit_id as string | null) ?? null,
      email: row.email as string,
      companyName: (row.company_name as string | null) ?? null,
      role: (row.role as string | null) ?? null,
      spendBand: (row.spend_band as StoredLead["spendBand"]) ?? null,
      marketingConsent: Boolean(row.marketing_consent),
      createdAt: row.created_at as string,
      idempotencyKey: row.idempotency_key as string,
    };
  }

  private mapDeliveryRow(row: Record<string, unknown>): StoredEmailDelivery {
    return {
      id: row.id as string,
      leadId: row.lead_id as string,
      idempotencyKey: row.idempotency_key as string,
      providerMessageId: (row.provider_message_id as string | null) ?? null,
      status: row.status as StoredEmailDelivery["status"],
      attemptCount: Number(row.attempt_count ?? 0),
      lastError: (row.last_error as string | null) ?? null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }

  async updateEmailDelivery(
    id: string,
    patch: Partial<
      Pick<StoredEmailDelivery, "status" | "providerMessageId" | "attemptCount" | "lastError">
    >,
  ): Promise<void> {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.providerMessageId !== undefined) update.provider_message_id = patch.providerMessageId;
    if (patch.attemptCount !== undefined) update.attempt_count = patch.attemptCount;
    if (patch.lastError !== undefined) update.last_error = patch.lastError;
    const { error } = await this.client.from("email_deliveries").update(update).eq("id", id);
    if (error) throw new Error(`updateEmailDelivery failed: ${error.message}`);
  }

  async recordEvent(event: StoredAnalyticsEvent): Promise<void> {
    const { error } = await this.client.from("analytics_events").insert({
      anonymous_session_id: event.anonymousSessionId,
      event_name: event.eventName,
      sanitized_properties: event.sanitizedProperties,
      created_at: event.createdAt,
    });
    if (error) throw new Error(`recordEvent failed: ${error.message}`);
  }

  async createFeedback(response: StoredFeedback): Promise<void> {
    const { error } = await this.client.from("feedback_responses").insert({
      id: response.id,
      role: response.role,
      payer_status: response.payerStatus,
      providers: response.providers,
      spend_band: response.spendBand,
      challenge: response.challenge,
      techniques: response.techniques,
      trust_feedback: response.trustFeedback,
      usefulness_score: response.usefulnessScore,
      missing: response.missing,
      reuse_intent: response.reuseIntent,
      quote_consent: response.quoteConsent,
      email: response.email,
      created_at: response.createdAt,
    });
    if (error) throw new Error(`createFeedback failed: ${error.message}`);
  }

  async ping(): Promise<boolean> {
    const { error } = await this.client.from("audits").select("id").limit(1);
    return !error;
  }

  async getSpentMicroUsd(day: string): Promise<number> {
    const { data, error } = await this.client
      .from("llm_spend")
      .select("spent_micro_usd")
      .eq("day", day)
      .maybeSingle();
    if (error) throw new Error(`getSpentMicroUsd failed: ${error.message}`);
    return data ? Number(data.spent_micro_usd) : 0;
  }

  async reserveSpentMicroUsd(
    day: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<{ allowed: boolean; spentMicroUsd: number }> {
    // Atomic single-statement reservation via the SQL function in 0001_init.sql.
    const { data, error } = await this.client.rpc("reserve_llm_budget", {
      p_day: day,
      p_reserve_micro_usd: Math.max(0, Math.round(reserveMicroUsd)),
      p_cap_micro_usd: Math.max(0, Math.round(capMicroUsd)),
    });
    if (error) throw new Error(`reserveSpentMicroUsd failed: ${error.message}`);
    const spent = Number(data ?? 0);
    // The SQL function returns -1 when the cap would be exceeded.
    if (spent < 0) {
      return { allowed: false, spentMicroUsd: await this.getSpentMicroUsd(day) };
    }
    return { allowed: true, spentMicroUsd: spent };
  }

  async addSpentMicroUsd(day: string, amountMicroUsd: number): Promise<number> {
    const res = await this.reserveSpentMicroUsd(day, amountMicroUsd, Number.MAX_SAFE_INTEGER);
    return res.spentMicroUsd;
  }
}
