import { describe, expect, it } from "vitest";

import { getIntegrationReadiness, getServerEnv } from "@/lib/config/env";

describe("environment validation", () => {
  it("defaults to a mock AI provider and never throws when no env vars are set", () => {
    const env = getServerEnv({});
    expect(env.AI_PROVIDER).toBe("mock");
    expect(env.LLM_DAILY_SPEND_CAP_USD).toBe(5);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");

    const readiness = getIntegrationReadiness(env);
    expect(readiness).toEqual({
      aiProvider: "mock",
      aiLive: false,
      aiMode: "demo",
      databaseLive: false,
      emailLive: false,
      consultationUrl: null,
    });
  });

  it("reports AI as live only when the selected provider has a key", () => {
    const noKey = getServerEnv({ AI_PROVIDER: "anthropic" });
    expect(getIntegrationReadiness(noKey).aiLive).toBe(false);
    expect(getIntegrationReadiness(noKey).aiProvider).toBe("mock");
    expect(getIntegrationReadiness(noKey).aiMode).toBe("unavailable");

    // Key, provider and a catalog-priced model are all required before AI is "live".
    const keyOnly = getServerEnv({
      AI_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "placeholder-value",
    });
    expect(getIntegrationReadiness(keyOnly).aiLive).toBe(false);

    const unknownModel = getServerEnv({
      AI_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "placeholder-value",
      ANTHROPIC_MODEL: "not-in-the-catalog",
    });
    expect(getIntegrationReadiness(unknownModel).aiLive).toBe(false);

    const withKey = getServerEnv({
      AI_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "placeholder-value",
      ANTHROPIC_MODEL: "claude-haiku-5-5",
    });
    expect(getIntegrationReadiness(withKey).aiLive).toBe(true);
    expect(getIntegrationReadiness(withKey).aiProvider).toBe("anthropic");
  });

  it("treats blank strings as unset", () => {
    const env = getServerEnv({
      ANTHROPIC_API_KEY: "   ",
      LLM_DAILY_SPEND_CAP_USD: " ",
      NEXT_PUBLIC_CONSULTATION_URL: "",
    });
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.LLM_DAILY_SPEND_CAP_USD).toBe(5);
    expect(getIntegrationReadiness(env).consultationUrl).toBeNull();
  });

  it("drops a non-http(s) consultation URL instead of rendering it as a link", () => {
    const js = getServerEnv({ NEXT_PUBLIC_CONSULTATION_URL: "javascript:alert(1)" });
    expect(getIntegrationReadiness(js).consultationUrl).toBeNull();
    const data = getServerEnv({ NEXT_PUBLIC_CONSULTATION_URL: "data:text/html,hi" });
    expect(getIntegrationReadiness(data).consultationUrl).toBeNull();
    const ok = getServerEnv({ NEXT_PUBLIC_CONSULTATION_URL: "https://cal.example/metersift" });
    expect(getIntegrationReadiness(ok).consultationUrl).toBe("https://cal.example/metersift");
  });

  it("rejects an unknown AI provider or a non-numeric spend cap", () => {
    expect(() => getServerEnv({ AI_PROVIDER: "mystery" })).toThrow();
    expect(() => getServerEnv({ LLM_DAILY_SPEND_CAP_USD: "lots" })).toThrow();
  });
});
