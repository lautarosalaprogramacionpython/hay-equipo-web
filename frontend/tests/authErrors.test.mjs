import assert from "node:assert/strict";
import { test } from "node:test";
import { authErrorMessage } from "../src/authErrors.js";

test("auth rate limits explain the temporary block and discourage repeat submissions", () => {
  const message = authErrorMessage({ code: "over_email_send_rate_limit", message: "Email rate limit exceeded" }, "Fallback");
  assert.match(message, /temporalmente/);
  assert.match(message, /evitá reenviar/);
  assert.match(message, /la cuenta ya se creó/);
});

test("auth provider errors explain that Google is not configured", () => {
  assert.equal(
    authErrorMessage({ code: "provider_disabled", message: "Unsupported provider" }, "Fallback"),
    "Google todavía no está activado en Supabase.",
  );
});
