import { describe, expect, it } from "vitest";
import { axisTicks, barHeight, niceCeil, smoothPath, spreadX } from "./charts";

describe("niceCeil", () => {
  it.each([
    [0, 1], [-5, 1], [1, 1], [7, 10], [13, 20], [23, 25], [41, 50], [51, 100],
    [87_500, 100_000], [1_230_000, 2_000_000], [2_000_000, 2_000_000], [2_000_001, 2_500_000],
  ])("niceCeil(%i) is %i", (input, expected) => {
    expect(niceCeil(input)).toBe(expected);
  });
  it("is never below the input", () => {
    for (const n of [3, 99, 1234, 76_543, 9_999_999]) expect(niceCeil(n)).toBeGreaterThanOrEqual(n);
  });
});

describe("axisTicks", () => {
  it("runs from 0 to the nice maximum", () => {
    expect(axisTicks(37_000)).toEqual([0, 12_500, 25_000, 37_500, 50_000]);
    expect(axisTicks(40_000)).toEqual([0, 12_500, 25_000, 37_500, 50_000]);
    expect(axisTicks(0)).toEqual([0, 0, 1, 1, 1]);
  });
});

describe("barHeight", () => {
  it("scales and keeps tiny values visible", () => {
    expect(barHeight(50, 100, 200)).toBe(100);
    expect(barHeight(1, 1_000_000, 200)).toBe(2);
    expect(barHeight(0, 100, 200)).toBe(0);
    expect(barHeight(10, 0, 200)).toBe(0);
  });
});

describe("smoothPath and spreadX", () => {
  it("builds a path with one curve per segment", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M1,2");
    expect(smoothPath([{ x: 0, y: 10 }, { x: 10, y: 0 }, { x: 20, y: 5 }])).toBe("M0,10 C5,10 5,0 10,0 C15,0 15,5 20,5");
  });
  it("spreads x positions", () => {
    expect(spreadX(0, 0, 100)).toEqual([]);
    expect(spreadX(1, 0, 100)).toEqual([50]);
    expect(spreadX(3, 0, 100)).toEqual([0, 50, 100]);
  });
});
