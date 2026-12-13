import { afterEach, expect, it, vi } from "vitest";

// Exercise production TLS settings without loading real credentials or connecting.
vi.mock("../../src/config/load.js", () => ({ environment: "production" }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function transport(host: string, port?: string) {
  vi.stubEnv("SMTP_HOST", host);
  vi.stubEnv("SMTP_PORT", port);
  vi.stubEnv("SMTP_USER", "test@smtp-brevo.com");
  vi.stubEnv("SMTP_PASS", "test-smtp-key");
  return import("../../src/config/mail.js");
}

it("uses Brevo on port 2525 with mandatory STARTTLS", async () => {
  const { mail, checkSender } = await transport("smtp-relay.brevo.com");
  expect(mail.options).toMatchObject({
    host: "smtp-relay.brevo.com",
    port: 2525,
    secure: false,
    requireTLS: true,
    auth: { user: "test@smtp-brevo.com", pass: "test-smtp-key" },
  });
  expect(checkSender).not.toThrow();
});

it("rejects a Brevo relay login as the sender before SMTP authentication", async () => {
  vi.stubEnv("EMAIL_FROM", undefined);
  const { mail, checkMail } = await transport("smtp-relay.brevo.com");
  const verify = vi.spyOn(mail, "verify").mockResolvedValue(true);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(await checkMail()).toBe(false);
    expect(verify).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      "SMTP check failed -",
      expect.stringContaining("EMAIL_FROM"),
    );
  } finally {
    vi.restoreAllMocks();
  }
});

it("preserves explicit port overrides", async () => {
  const { mail } = await transport("smtp-relay.brevo.com", "587");
  expect(mail.options).toMatchObject({ port: 587 });
});

it("keeps the original port for other providers", async () => {
  const { mail } = await transport("smtp.gmail.com");
  expect(mail.options).toMatchObject({ port: 587, requireTLS: true });
});
