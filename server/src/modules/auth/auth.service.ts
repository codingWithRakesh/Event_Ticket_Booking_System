import bcrypt from "bcrypt";
import { ApiError } from "../../utils/apiError.js";
import { generateToken } from "../../utils/generateToken.js";
import { safeUser } from "../users/user.repository.js";
import { findAccount, createAccount } from "./auth.repository.js";
import { sendOTP } from "../otp/otp.service.js";

export async function register(name: string, email: string, password: string) {
  const account = await createAccount(
    name,
    email,
    await bcrypt.hash(password, 12),
    "USER",
  );
  if (!account) throw new ApiError(409, "Email already registered");
  await sendOTP(account.id);
  return account;
}

export async function login(email: string, password: string) {
  const account = await findAccount(email);
  if (!account){
    throw new ApiError(401, "Invalid email or password");
  }
  
  const isMatch = await bcrypt.compare(password, account.password_hash);
  if (!isMatch) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (!account.is_active || !account.email_verified){
    throw new ApiError(403,"An active account with verified email is required",);
  }

  return { accessToken: generateToken(account), user: safeUser(account) };
}
