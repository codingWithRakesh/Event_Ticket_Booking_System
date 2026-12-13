import { afterEach, expect, it, vi } from "vitest";
import { mail, checkMail } from "../../src/config/mail.js";
import { handleEmail } from "../../src/modules/email/email.controller.js";
import { isCurrent } from "../../src/modules/otp/otp.repository.js";

vi.mock("../../src/modules/users/user.repository.js", () => ({
  accountById: async () => ({
    is_active: true,
    email_verified: false,
    email: "private@example.org",
  }),
}));
vi.mock("../../src/modules/otp/otp.repository.js", () => ({
  isCurrent: vi.fn(async () => true),
}));

const job = { kind: "otp", userId: "test", nonce: "private" } as const;
const rejected = Object.assign(new Error("private SMTP details"), {
  code: "EAUTH",
  responseCode: 535,
});

afterEach(() => vi.restoreAllMocks());

it("reports SMTP authentication failure without exposing credentials or job data", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(mail, "verify").mockRejectedValue(rejected);
  vi.spyOn(mail, "sendMail").mockRejectedValue(rejected);
  expect(await checkMail()).toBe(false);
  await expect(handleEmail(job)).rejects.toThrow("Email delivery failed");
  expect(log).toHaveBeenCalledWith(
    "Failed to send email -",
    "otp",
    "-",
    expect.stringContaining("SMTP authentication failed (535)"),
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});

it("only logs success when SMTP accepts a current code", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const send = vi.spyOn(mail, "sendMail").mockImplementation(async () => ({
    accepted: ["private@example.org"],
  }));
  vi.mocked(isCurrent).mockResolvedValueOnce(false);
  await handleEmail(job);
  expect(send).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith(
    expect.stringContaining("OTP email skipped"),
  );
  await handleEmail(job);
  expect(send).toHaveBeenCalledOnce();
  expect(log).toHaveBeenLastCalledWith(
    "Email sent successfully (SMTP accepted) -",
    "OTP",
  );
});
