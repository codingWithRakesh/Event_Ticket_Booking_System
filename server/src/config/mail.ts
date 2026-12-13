import nodemailer from "nodemailer";
import { env } from "./env.js";

// Gmail displays its app passwords in four groups. Preserve other SMTP passwords.
const password =
  env.SMTP_HOST.toLowerCase() === "smtp.gmail.com" &&
  /^[a-z]{4}( [a-z]{4}){3}$/i.test(env.SMTP_PASS)
    ? env.SMTP_PASS.replaceAll(" ", "")
    : env.SMTP_PASS;

export const mail = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  requireTLS: env.NODE_ENV !== "test" && !env.SMTP_SECURE,
  auth: { user: env.SMTP_USER, pass: password },
  connectionTimeout: 5000,
  greetingTimeout: 5000,
  socketTimeout: 10000,
  disableFileAccess: true,
  disableUrlAccess: true,
});

// Never print the raw SMTP error. It can include addresses or message details.
export function mailFailure(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error))
    return "Email processing failed";
  const status =
    "responseCode" in error && typeof error.responseCode === "number"
      ? ` (${error.responseCode})`
      : "";
  switch (error.code) {
    case "EAUTH":
      return `SMTP authentication failed${status}. Check SMTP_USER and SMTP_PASS.`;
    case "ETIMEDOUT":
      return "SMTP connection timed out";
    case "ETLS":
      return "SMTP TLS negotiation failed";
    case "ESOCKET":
    case "ECONNECTION":
    case "EDNS":
      return "SMTP connection failed. Check SMTP_HOST, SMTP_PORT and SMTP_SECURE.";
    case "EENVELOPE":
      return `SMTP rejected the sender or recipient${status}`;
    case "EMESSAGE":
      return `SMTP rejected the message${status}`;
    default:
      return "Email processing failed";
  }
}

export async function checkMail() {
  try {
    await mail.verify();
    console.log("SMTP connected and authenticated");
    return true;
  } catch (error) {
    console.error("SMTP check failed -", mailFailure(error));
    return false;
  }
}
