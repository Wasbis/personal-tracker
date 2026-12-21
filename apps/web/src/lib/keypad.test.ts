import { describe, expect, it } from "vitest";
import { applyKey, isBlocked, KEYPAD_MAX_DIGITS } from "./keypad";

describe("applyKey", () => {
  it("appends digits and groups of zeros", () => {
    expect(applyKey("", "1")).toBe("1");
    expect(applyKey("25", "000")).toBe("25000");
  });
  it("ignores leading zeros", () => {
    expect(applyKey("", "0")).toBe("");
    expect(applyKey("", "000")).toBe("");
    expect(applyKey("0", "5")).toBe("5");
  });
  it("deletes the last digit and tolerates empty", () => {
    expect(applyKey("1234", "del")).toBe("123");
    expect(applyKey("", "del")).toBe("");
  });
  it("stops at the digit limit", () => {
    const full = "9".repeat(KEYPAD_MAX_DIGITS);
    expect(applyKey(full, "1")).toBe(full);
    expect(applyKey("9".repeat(KEYPAD_MAX_DIGITS - 1), "000")).toBe("9".repeat(KEYPAD_MAX_DIGITS - 1));
  });
});

describe("isBlocked", () => {
  it("is true only when a real digit is refused", () => {
    const full = "9".repeat(KEYPAD_MAX_DIGITS);
    expect(isBlocked(full, "1")).toBe(true);
    expect(isBlocked(full, "del")).toBe(false);
    expect(isBlocked("", "0")).toBe(false);
    expect(isBlocked("12", "3")).toBe(false);
  });
});
