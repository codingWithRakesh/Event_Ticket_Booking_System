import { updateName } from "./user.repository.js";
import { ApiError } from "../../utils/apiError.js";

export async function editProfile(id: string, name: string) {
  const user = await updateName(id, name);
  if (!user) throw new ApiError(404, "User unavailable");
  
  return user;
}
