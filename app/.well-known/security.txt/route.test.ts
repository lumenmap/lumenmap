import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GET, SECURITY_TXT_EXPIRES } from "./route";

describe("GET /.well-known/security.txt", () => {
  test("serves RFC 9116 security.txt with valid fields and future expiry", async () => {
    const response = await GET();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/plain\b/);

    const body = await response.text();
    assert.match(body, /^Contact:\s+https:\/\/github\.com\/lumenmap\/lumenmap\/security\/advisories\/new$/m);
    assert.match(body, /^Policy:\s+https:\/\/github\.com\/lumenmap\/lumenmap\/blob\/main\/SECURITY\.md$/m);
    assert.match(body, /^Expires:\s+\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/m);
    assert.ok(Date.parse(SECURITY_TXT_EXPIRES) > Date.now());
  });
});
