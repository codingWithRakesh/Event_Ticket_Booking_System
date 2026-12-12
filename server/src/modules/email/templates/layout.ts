import type { Notification } from "../../../database/schema.js";

const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export function layout(subject: string, body: string) {
  const safe = body.replace(/[&<>"']/g, (c) => escapes[c]!);
  return {
    subject,
    text: body,
    html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
 <body style="background:#eef2ff;padding:16px;font:16px/1.6 Arial,sans-serif;color:#172554">
 <div style="max-width:520px;margin:auto;background:white;padding:24px;border-radius:12px">
 <h1 style="font-size:22px;color:#3730a3">${subject}</h1>
 <p style="overflow-wrap:anywhere">${safe.replaceAll("\n", "<br>")}</p></div></body></html>`,
  };
}
export function summary(data: Notification) {
  return `${data.title}\nTickets: ${data.quantity}\nReference: ${data.reference}`;
}
