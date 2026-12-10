import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_LOCALE,
  EN_MESSAGES,
  MESSAGE_CATALOGS,
  REQUIRED_MESSAGE_KEYS,
  findMissingMessageKeys,
  getMessage,
} from "./messages";

describe("i18n message catalog (#590)", () => {
  it("has non-empty strings for all required chrome keys in the default en locale", () => {
    assert.equal(DEFAULT_LOCALE, "en");
    const missing = findMissingMessageKeys(MESSAGE_CATALOGS.en);
    assert.deepEqual(missing, []);

    for (const key of REQUIRED_MESSAGE_KEYS) {
      assert.equal(getMessage(key), EN_MESSAGES[key]);
    }
  });

  it("detects missing keys cleanly when validating incomplete locale catalogs", () => {
    const partial = { ...EN_MESSAGES } as Partial<Record<string, string>>;
    delete partial["nav.overview"];
    delete partial["period.compareWith"];
    const missing = findMissingMessageKeys(partial);
    assert.deepEqual(missing.sort(), ["nav.overview", "period.compareWith"]);
  });
});
