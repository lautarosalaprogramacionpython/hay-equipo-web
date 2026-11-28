import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  clearAuthCallbackUrl,
  getAuthRedirectUrl,
  hasAuthCallbackError,
} from "../src/authRedirect.js";

const productionEnvironment = {
  baseUrl: "/hay-equipo-web/",
  origin: "https://lautarosalaprogramacionpython.github.io",
  publicSiteUrl: "https://lautarosalaprogramacionpython.github.io/hay-equipo-web/",
  isProduction: true,
};

test("production auth URLs preserve the GitHub Pages subpath for every callback", () => {
  for (const flow of ["signup", "recovery", "oauth", "callback"]) {
    const redirect = new URL(getAuthRedirectUrl(flow, productionEnvironment));
    assert.equal(redirect.origin, productionEnvironment.origin);
    assert.equal(redirect.pathname, "/hay-equipo-web/");
    assert.equal(redirect.searchParams.get("auth_flow"), flow);
    assert.equal(redirect.href.includes("localhost"), false);
  }
});

test("development auth URLs use the Vite origin and base, not the production URL", () => {
  const redirect = new URL(getAuthRedirectUrl("recovery", {
    baseUrl: "/",
    origin: "http://localhost:5173",
    publicSiteUrl: productionEnvironment.publicSiteUrl,
    isProduction: false,
  }));

  assert.equal(redirect.origin, "http://localhost:5173");
  assert.equal(redirect.pathname, "/");
  assert.equal(redirect.searchParams.get("auth_flow"), "recovery");
});

test("production rejects a redirect URL with the wrong host or base path", () => {
  assert.throws(() => getAuthRedirectUrl("recovery", {
    ...productionEnvironment,
    publicSiteUrl: "http://localhost:3000/",
  }), /no coincide/);
});

test("callback cleanup removes codes and tokens without losing the Pages path", () => {
  const previousWindow = globalThis.window;
  const replacedUrls = [];
  const location = {
    href: "https://lautarosalaprogramacionpython.github.io/hay-equipo-web/?auth_flow=recovery&code=test-code&keep=yes#access_token=test-token",
  };
  globalThis.window = {
    location,
    history: {
      state: null,
      replaceState: (_state, _title, url) => {
        replacedUrls.push(url);
        location.href = new URL(url, location.href).toString();
      },
    },
  };

  try {
    clearAuthCallbackUrl();
    assert.deepEqual(replacedUrls, ["/hay-equipo-web/?keep=yes"]);
    assert.equal(hasAuthCallbackError(), false);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test("auth callback errors are detected without exposing provider text", () => {
  const previousWindow = globalThis.window;
  globalThis.window = {
    location: {
      href: "https://lautarosalaprogramacionpython.github.io/hay-equipo-web/?error=access_denied&error_description=cancelled",
    },
    history: { state: null, replaceState: () => {} },
  };

  try {
    assert.equal(hasAuthCallbackError(), true);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test("Supabase signup request sends the explicit confirmation redirect", async () => {
  const requests = [];
  const client = createClient("https://example.supabase.co", "test-publishable-key", {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    global: {
      fetch: async (input) => {
        requests.push(String(input));
        return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  const redirectTo = getAuthRedirectUrl("signup", productionEnvironment);

  const { error } = await client.auth.signUp({
    email: "player@example.test",
    password: "TestPassword123!",
    options: { emailRedirectTo: redirectTo },
  });

  assert.equal(error, null);
  const requestUrl = new URL(requests[0]);
  assert.equal(requestUrl.pathname, "/auth/v1/signup");
  assert.equal(requestUrl.searchParams.get("redirect_to"), redirectTo);
});

test("Supabase recovery request sends the explicit public redirect", async () => {
  const requests = [];
  const client = createClient("https://example.supabase.co", "test-publishable-key", {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: {
      fetch: async (input) => {
        requests.push(String(input));
        return new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  });
  const redirectTo = getAuthRedirectUrl("recovery", productionEnvironment);

  const { error } = await client.auth.resetPasswordForEmail("player@example.test", { redirectTo });

  assert.equal(error, null);
  assert.equal(requests.length, 1);
  const requestUrl = new URL(requests[0]);
  assert.equal(requestUrl.pathname, "/auth/v1/recover");
  assert.equal(requestUrl.searchParams.get("redirect_to"), redirectTo);
  assert.equal(requestUrl.searchParams.get("redirect_to").includes("localhost:3000"), false);
});

test("Google OAuth client URL includes the explicit public callback", async () => {
  const client = createClient("https://example.supabase.co", "test-publishable-key", {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const redirectTo = getAuthRedirectUrl("oauth", productionEnvironment);

  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });

  assert.equal(error, null);
  assert.equal(new URL(data.url).searchParams.get("redirect_to"), redirectTo);
});
