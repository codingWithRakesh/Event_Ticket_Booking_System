import { layout } from "./layout.js";
export const otpTemplate = (code: string) =>
  layout(
    "Verify your email",
    `Your verification code is ${code}. It expires in five minutes.`,
  );
