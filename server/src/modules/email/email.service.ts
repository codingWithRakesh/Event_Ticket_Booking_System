import { env } from "../../config/env.js";
import type { SendMailOptions } from "nodemailer";
import { checkSender, mail } from "../../config/mail.js";
import { transaction } from "../../config/database.js";
import { accountById } from "../users/user.repository.js";
import { isCurrent } from "../otp/otp.repository.js";
import { generateOTP, digest } from "../../utils/generateOTP.js";
import { otpTemplate } from "./templates/otp.template.js";
import { received } from "./templates/booking-request.template.js";
import { confirmed } from "./templates/booking-confirmation.template.js";
import { cancelled } from "./templates/booking-cancellation.template.js";
import { lockNotice, delivered } from "./email.repository.js";

const templates = {
  RECEIVED: received,
  CONFIRMED: confirmed,
  CANCELLED: cancelled,
};

async function send(kind: string, message: SendMailOptions) {
  checkSender();
  const result = await mail.sendMail({ from: env.EMAIL_FROM, ...message });
  if (!result.accepted.length) {
    throw Object.assign(new Error("No recipient accepted"), {
      code: "EENVELOPE",
    });
  }
  console.log("Email sent successfully (SMTP accepted) -", kind);
}

export async function deliverOTP(id: string, nonce: string): Promise<void> {
  const user = await accountById(id);
  if (!user?.is_active || user.email_verified) {
    console.log("OTP email skipped - account unavailable or already verified");
    return;
  }

  const code = generateOTP(id, nonce);
  if (!(await isCurrent(id, digest(id, code)))) {
    console.log(
      "OTP email skipped - code expired or replaced. Request a new code.",
    );
    return;
  }

  await send("OTP", {
    to: user.email,
    ...otpTemplate(code),
  });
}

export async function deliverNotice(id: string): Promise<void> {
  await transaction(async (client) => {
    const notice = await lockNotice(client, id);
    if (!notice) {
      console.log("Booking email skipped - unavailable or already delivered");
      return;
    }

    await send(notice.event_type, {
      to: notice.email,
      messageId: `<${id}@${env.EMAIL_FROM.split("@")[1]}>`,
      ...templates[notice.event_type](notice.payload),
    });

    await delivered(client, id);
  });
}
