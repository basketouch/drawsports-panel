// node --experimental-strip-types --test tests/panel-code.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/login-code/route.ts";

const origin = "https://panel.drawsports.app";
const valid = {success:true, hostname:"panel.drawsports.app", action:"panel_login"};
process.env.TURNSTILE_SECRET_KEY = "fixture";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fake.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture";

for (const [name, token, result, status] of [
  ["missing token", "", valid, 403],
  ["invalid token", "test", {success:false}, 403],
  ["different domain", "test", {...valid,hostname:"drawsports.app"}, 403],
  ["different form", "test", {...valid,action:"waitlist"}, 403],
  ["valid panel verification", "test", valid, 204],
]) {
  test(name, async t => {
    const calls = [];
    t.mock.method(globalThis, "fetch", async (input, init) => {
      const url = new URL(input);
      calls.push(url.hostname);
      if (url.hostname === "challenges.cloudflare.com") return Response.json(result);
      const body = JSON.parse(init.body);
      assert.equal(body.create_user, false);
      assert.equal(body.email, "test@example.invalid");
      assert.equal(url.searchParams.get("redirect_to"), origin+"/en/login");
      return Response.json({});
    });
    const res = await POST(new Request(origin+"/api/login-code", {
      method:"POST", headers:{origin,"content-type":"application/json"},
      body:JSON.stringify({email:"test@example.invalid",locale:"en",token})
    }));
    assert.equal(res.status,status);
    assert.deepEqual(calls, !token ? [] : status === 204 ?
      ["challenges.cloudflare.com","fake.invalid"] : ["challenges.cloudflare.com"]);
  });
}
