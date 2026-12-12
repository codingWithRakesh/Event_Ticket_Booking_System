import {
  accountById,
  safeUser,
  type User,
} from "../modules/users/user.repository.js";
import { verifyToken } from "../utils/generateToken.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new ApiError(401, "Bearer token required");
  const { sub, version } = verifyToken(token);
  const account = await accountById(sub);
  if (
    !account?.is_active ||
    !account.email_verified ||
    account.token_version !== version
  )
    throw new ApiError(401, "Access revoked");
  req.user = safeUser(account);
  next();
});
