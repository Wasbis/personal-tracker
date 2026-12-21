import { describe, expect, it } from "vitest";
import { allocate, formatMoneyInput, formatRupiah, formatRupiahCompact, parseRupiah } from "./index";

describe("formatRupiah", () => {
  it("formats with dot thousands", () => {
    expect(formatRupiah(87500)).toBe("Rp 87.500");
    expect(formatRupiah(5000000)).toBe("Rp 5.000.000");
    expect(formatRupiah(0)).toBe("Rp 0");
  });
  it("puts minus before Rp", () => expect(formatRupiah(-87500)).toBe("-Rp 87.500"));
  it("rejects non-integers", () => expect(() => formatRupiah(10.5)).toThrow());
});

describe("formatRupiahCompact", () => {
  it("compacts", () => {
    expect(formatRupiahCompact(87000)).toBe("Rp 87 rb");
    expect(formatRupiahCompact(1500000)).toBe("Rp 1,5 jt");
    expect(formatRupiahCompact(2000000)).toBe("Rp 2 jt");
    expect(formatRupiahCompact(2000000000)).toBe("Rp 2 M");
    expect(formatRupiahCompact(500)).toBe("Rp 500");
    expect(formatRupiahCompact(-1500000)).toBe("-Rp 1,5 jt");
  });
  it("rolls over near a million", () => expect(formatRupiahCompact(999600)).toBe("Rp 1 jt"));
});

describe("parseRupiah", () => {
  it.each([
    ["Rp 87.500", 87500],
    ["87,500", 87500],
    ["87.500,00", 87500],
    ["Rp87.500", 87500],
    ["87rb", 87000],
    ["1,5jt", 1500000],
    ["2 juta", 2000000],
    ["87500", 87500],
  ])("parses %s", (input, expected) => expect(parseRupiah(input)).toBe(expected));
  it.each(["", "abc", "87.5", "Rp"])("returns null for %j", (input) => expect(parseRupiah(input)).toBeNull());
});

describe("allocate", () => {
  it("sums exactly (scenario S5 tax split)", () => {
    // items: abid 60.000, shared 210.000, x 30.000, total with tax 330.000
    expect(allocate(330000, [60000, 210000, 30000])).toEqual([66000, 231000, 33000]);
  });
  it("puts remainder on the largest weight", () => {
    const parts = allocate(100, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("formatMoneyInput", () => {
  it.each([
    ["", ""],
    ["3", "3"],
    ["30000", "30.000"],
    ["30000000", "30.000.000"],
    ["30.000.0", "300.000"],
    ["30.000.000", "30.000.000"],
    ["Rp 87500", "87.500"],
    ["007", "7"],
    ["0", "0"],
    ["abc123", "abc123"],
  ])("formats %j as %j", (input, expected) => expect(formatMoneyInput(input)).toBe(expected));

  it("keeps shorthand typed with letters so the parser can read it", () => {
    expect(formatMoneyInput("87rb")).toBe("87rb");
    expect(parseRupiah(formatMoneyInput("1,5jt"))).toBe(1_500_000);
  });

  it("keeps a typed decimal comma so 1,5jt is not read as 15jt", () => {
    expect(formatMoneyInput("1,")).toBe("1,");
    expect(formatMoneyInput("1,5")).toBe("1,5");
    expect(formatMoneyInput("1,50")).toBe("1,50");
    expect(formatMoneyInput("1,500")).toBe("1.500");
    expect(parseRupiah(formatMoneyInput(formatMoneyInput("1,5") + "jt"))).toBe(1_500_000);
  });

  it("output always parses back to the typed number", () => {
    expect(parseRupiah(formatMoneyInput("30000000"))).toBe(30_000_000);
    expect(parseRupiah(formatMoneyInput("1250"))).toBe(1_250);
  });
});
