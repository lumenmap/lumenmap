import { NextResponse } from "next/server";

export const SECURITY_TXT_EXPIRES = "2027-12-31T23:59:59Z";

export const SECURITY_TXT_BODY = [
  "Contact: https://github.com/lumenmap/lumenmap/security/advisories/new",
  `Expires: ${SECURITY_TXT_EXPIRES}`,
  "Preferred-Languages: en",
  "Policy: https://github.com/lumenmap/lumenmap/blob/main/SECURITY.md",
  "",
].join("\n");

export async function GET() {
  return new NextResponse(SECURITY_TXT_BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
