import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatAbsoluteUtc, formatRelativeTime } from "./relative-time";

const NOW = Date.parse("2026-06-15T12:00:00.000Z");

describe("formatAbsoluteUtc", () => {
  it("formats a timestamp in UTC regardless of local offset", () => {
    assert.equal(
      formatAbsoluteUtc("2026-06-15T11:48:00.000Z"),
      "2026-06-15 11:48 UTC",
    );
  });

  it("returns null for missing or invalid input", () => {
    assert.equal(formatAbsoluteUtc(undefined), null);
    assert.equal(formatAbsoluteUtc(""), null);
    assert.equal(formatAbsoluteUtc("not-a-date"), null);
  });
});

describe("formatRelativeTime", () => {
  it("uses <1m ago for timestamps under one minute old", () => {
    const iso = new Date(NOW - 30_000).toISOString();
    assert.equal(formatRelativeTime(iso, NOW), "<1m ago");
  });

  it("uses <1m ago at exactly zero lag", () => {
    assert.equal(
      formatRelativeTime("2026-06-15T12:00:00.000Z", NOW),
      "<1m ago",
    );
  });

  it("uses <1m ago for future timestamps caused by clock skew", () => {
    const iso = new Date(NOW + 5_000).toISOString();
    assert.equal(formatRelativeTime(iso, NOW), "<1m ago");
  });

  it("formats whole minutes under one hour", () => {
    const iso = new Date(NOW - 12 * 60_000).toISOString();
    assert.equal(formatRelativeTime(iso, NOW), "12m ago");
  });

  it("formats hours and leftover minutes under 24 hours", () => {
    const iso = new Date(NOW - (3 * 60 + 5) * 60_000).toISOString();
    assert.equal(formatRelativeTime(iso, NOW), "3h 5m ago");
  });

  it("formats whole hours without leftover minutes", () => {
    const iso = new Date(NOW - 3 * 60 * 60_000).toISOString();
    assert.equal(formatRelativeTime(iso, NOW), "3h ago");
  });

  it("uses day buckets at and beyond 24 hours", () => {
    const exactly24h = new Date(NOW - 24 * 60 * 60_000).toISOString();
    assert.equal(formatRelativeTime(exactly24h, NOW), "1d ago");

    const over24h = new Date(NOW - 26 * 60 * 60_000).toISOString();
    assert.equal(formatRelativeTime(over24h, NOW), "1d ago");

    const twoDays = new Date(NOW - 50 * 60 * 60_000).toISOString();
    assert.equal(formatRelativeTime(twoDays, NOW), "2d ago");
  });

  it("returns null for missing or invalid input", () => {
    assert.equal(formatRelativeTime(undefined, NOW), null);
    assert.equal(formatRelativeTime("not-a-date", NOW), null);
  });
});
