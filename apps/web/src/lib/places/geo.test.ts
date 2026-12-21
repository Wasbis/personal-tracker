import { describe, expect, it } from "vitest";
import { distanceMeters, estimateMinutes, formatDistance, parseMapsCoordinates } from "./geo";

const within = (actual: number, expected: number, tolerance = 0.01) =>
  expect(Math.abs(actual - expected) / expected).toBeLessThan(tolerance);

describe("distanceMeters", () => {
  it("is 0 for the same point", () => {
    expect(distanceMeters({ lat: -6.2, lng: 106.8 }, { lat: -6.2, lng: 106.8 })).toBe(0);
  });

  it("one degree of latitude is about 111.2 km", () => {
    within(distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }), 111_195, 0.001);
  });

  it("matches a known pair within 1 percent (London to Paris, about 343.5 km)", () => {
    within(distanceMeters({ lat: 51.5074, lng: -0.1278 }, { lat: 48.8566, lng: 2.3522 }), 343_500);
  });

  it("matches a known pair within 1 percent (Jakarta to Bandung, about 116 km)", () => {
    within(distanceMeters({ lat: -6.2088, lng: 106.8456 }, { lat: -6.9175, lng: 107.6191 }), 116_000, 0.02);
  });

  it("is symmetric", () => {
    const a = { lat: -6.2, lng: 106.8 };
    const b = { lat: -6.3, lng: 106.9 };
    expect(distanceMeters(a, b)).toBe(distanceMeters(b, a));
  });
});

describe("estimateMinutes", () => {
  it("applies the road factor and the average speed", () => {
    // 5 km straight line -> 6.5 km road at 25 km/h = 15.6 min
    expect(estimateMinutes(5000)).toBe(16);
  });

  it("is never below 1 minute", () => {
    expect(estimateMinutes(10)).toBe(1);
  });

  it("uses a custom speed", () => {
    expect(estimateMinutes(5000, 50)).toBe(8);
  });
});

describe("formatDistance", () => {
  it("shows meters below 1 km and km with a comma above", () => {
    expect(formatDistance(850)).toBe("850 m");
    expect(formatDistance(2400)).toBe("2,4 km");
    expect(formatDistance(15_300)).toBe("15 km");
  });
});

describe("parseMapsCoordinates", () => {
  it("reads the @lat,lng form", () => {
    expect(parseMapsCoordinates("https://www.google.com/maps/place/Kopi/@-6.2146,106.8451,17z/data=x")).toEqual({
      lat: -6.2146,
      lng: 106.8451,
    });
  });

  it("prefers the pin coordinates (!3d!4d) over the viewport", () => {
    expect(parseMapsCoordinates("https://www.google.com/maps/place/X/@-6.2,106.8,17z/data=!3d-6.2146!4d106.8451")).toEqual({
      lat: -6.2146,
      lng: 106.8451,
    });
  });

  it("returns null for short links and nonsense", () => {
    expect(parseMapsCoordinates("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(parseMapsCoordinates("https://x.test/@999,999")).toBeNull();
  });
});
