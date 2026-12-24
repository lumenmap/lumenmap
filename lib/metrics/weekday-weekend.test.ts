import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyUtcDayType,
  computeWeekdayWeekendComparison,
  countUtcDaysInWindow,
  isUtcWeekend,
  WEEKDAY_WEEKEND_FIXTURE,
} from "./weekday-weekend";
import { getFixtureActivityData } from "@/lib/fixtures/activity";

describe("UTC weekday vs weekend classification (#674)", () => {
  it("classifies timestamps strictly along UTC 00:00-23:59 day boundaries", () => {
    // Friday 23:59:59.999Z -> weekday; Saturday 00:00:00.000Z -> weekend
    assert.equal(classifyUtcDayType("2026-01-09T23:59:59.999Z"), "weekday");
    assert.equal(isUtcWeekend("2026-01-09T23:59:59.999Z"), false);
    assert.equal(classifyUtcDayType("2026-01-10T00:00:00.000Z"), "weekend");
    assert.equal(isUtcWeekend("2026-01-10T00:00:00.000Z"), true);

    // Sunday 23:59:59.999Z -> weekend; Monday 00:00:00.000Z -> weekday
    assert.equal(classifyUtcDayType("2026-01-11T23:59:59.999Z"), "weekend");
    assert.equal(classifyUtcDayType("2026-01-12T00:00:00.000Z"), "weekday");
  });

  it("counts UTC weekday and weekend calendar days across full and partial windows", () => {
    assert.deepEqual(
      countUtcDaysInWindow("2026-01-05T00:00:00.000Z", "2026-01-11T23:59:59.999Z"),
      { weekdayDays: 5, weekendDays: 2, totalDays: 7 },
    );
    assert.deepEqual(
      countUtcDaysInWindow("2026-01-09T00:00:00.000Z", "2026-01-10T23:59:59.999Z"),
      { weekdayDays: 1, weekendDays: 1, totalDays: 2 },
    );
    assert.deepEqual(
      countUtcDaysInWindow("invalid", "2026-01-05T00:00:00.000Z"),
      { weekdayDays: 0, weekendDays: 0, totalDays: 0 },
    );
  });

  it("aggregates the 7-day UTC fixture without a short-period note", () => {
    const summary = computeWeekdayWeekendComparison(WEEKDAY_WEEKEND_FIXTURE);
    assert.equal(summary.weekdayOperations, 4_650_000);
    assert.equal(summary.weekendOperations, 1_050_000);
    assert.equal(summary.totalOperations, 5_700_000);
    assert.equal(summary.weekdayDays, 5);
    assert.equal(summary.weekendDays, 2);
    assert.equal(summary.weekdayAvgDailyOps, 930_000);
    assert.equal(summary.weekendAvgDailyOps, 525_000);
    assert.equal(summary.isShortPeriod, false);
    assert.equal(summary.coverageNote, null);
  });

  it("emits a coverage note when the period is shorter than a full week and handles zero ops safely", () => {
    const oneDay = getFixtureActivityData("1d");
    const shortSummary = computeWeekdayWeekendComparison({
      start: oneDay.start,
      end: oneDay.end,
      timeseries: oneDay.timeseries,
    });
    assert.equal(shortSummary.totalDays, 1);
    assert.equal(shortSummary.isShortPeriod, true);
    assert.ok(shortSummary.coverageNote?.includes("1 UTC day"));

    const empty = computeWeekdayWeekendComparison({
      start: "2026-01-07T00:00:00.000Z",
      end: "2026-01-08T23:59:59.999Z",
    });
    assert.equal(empty.totalOperations, 0);
    assert.equal(empty.weekdayShareOpsPct, 0);
    assert.equal(empty.weekendShareOpsPct, 0);
    assert.equal(empty.weekendAvgDailyOps, 0);
    assert.equal(empty.isShortPeriod, true);
  });
});
