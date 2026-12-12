import { expect, it } from "vitest";
import { challenge, generateOTP, digest } from "../../src/utils/generateOTP.js";
it("derives six digits and binds the digest to the account", () => {
  const code = generateOTP("a", challenge());
  expect(/^\d{6}$/.test(code)).toBe(true);
  expect(digest("a", code)).not.toBe(digest("b", code));
});
