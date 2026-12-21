import type { ActivityResponseMetadata } from "@/lib/types";
import { FRESHNESS_FIXTURE_NOW, isoMinutesBeforeClock } from "./clock";

export const freshMetadata: Pick<
  ActivityResponseMetadata,
  "sourceTimestamp" | "isPeriodComplete"
> = {
  sourceTimestamp: isoMinutesBeforeClock(5, Date.parse(FRESHNESS_FIXTURE_NOW)),
  isPeriodComplete: true,
};

export const delayedMetadata: Pick<
  ActivityResponseMetadata,
  "sourceTimestamp" | "isPeriodComplete"
> = {
  sourceTimestamp: isoMinutesBeforeClock(185, Date.parse(FRESHNESS_FIXTURE_NOW)),
  isPeriodComplete: true,
};

export const cachedMetadata: Pick<
  ActivityResponseMetadata,
  "sourceTimestamp" | "isPeriodComplete"
> = {
  sourceTimestamp: isoMinutesBeforeClock(185, Date.parse(FRESHNESS_FIXTURE_NOW)),
  isPeriodComplete: true,
};

export const unavailableMetadata: Pick<
  ActivityResponseMetadata,
  "sourceTimestamp" | "isPeriodComplete"
> = {
  sourceTimestamp: "",
  isPeriodComplete: true,
};
