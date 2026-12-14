import { it, expect } from "vitest";
import {
  pick,
  params,
  initial,
  regionMetrics,
  resolveUrl,
  isSupportedGrid,
  type Manifest,
} from "../../apps/web/src/state";

const m = {
  pairs: [{ years: [2010, 2020] }, { years: [2020, 2025] }],
} as Manifest;
it("uses half-open 600 m squares", () => {
  expect([
    pick(0, 0),
    pick(11999, 0),
    pick(0, 8999),
    pick(11999, 8999),
  ]).toEqual(["r00c00", "r00c19", "r14c00", "r14c19"]);
  expect([pick(12000, 0), pick(0, 9000), pick(-1, 100), pick(0, -1)]).toEqual([
    "",
    "",
    "",
    "",
  ]);
  expect(pick(600, 600)).toBe("r01c01");
});
it("restores reversed sides, position, square and split and rejects unapproved overlays", () => {
  const v = initial(
    m,
    new URLSearchParams(
      "a=2025&b=2020&split=0.32&layer=change&square=r07c12&grid=1",
    ),
  );
  expect(v.layer).toBe("rgb");
  expect(initial(m, params("demo", v))).toEqual(v);
});
it("never silently substitutes a missing date", () => {
  expect(() => initial(m, new URLSearchParams("a=2000&b=2025"))).toThrow();
});

it("supports custom region grids, extents, and external tile URLs", () => {
  const india = {
    schema: 1,
    release: "in-01",
    area: "India",
    extent: [68.1, 6.7, 97.4, 35.5],
    grid: {
      epsg: 3857,
      width: 1000,
      height: 1000,
      square: 25,
      transform: [3000, 0, 7580000, 0, -3000, 4230000],
    },
    pairs: [{ years: [2015, 2025] }],
  } as unknown as Manifest;

  expect(isSupportedGrid(india.grid)).toBe(true);
  const rm = regionMetrics(india);
  expect(rm.worldW).toBe(3000000);
  expect(rm.squareSize).toBe(75000);
  expect(rm.pixelsPerSquare).toBe(625);
  expect(pick(0, 0, india)).toBe("r00c00");
  expect(pick(2999999, 2999999, india)).toBe("r39c39");

  const v = initial(india, new URLSearchParams("square=r39c39"));
  expect(v.square).toBe("r39c39");
  expect(v.a).toBe(2015);
  expect(v.b).toBe(2025);

  expect(resolveUrl("/releases/in-01/", "rgb/2025/{z}/{x}/{y}.png")).toBe(
    "/releases/in-01/rgb/2025/{z}/{x}/{y}.png",
  );
  expect(
    resolveUrl("/releases/in-01/", "https://tiles.example.com/{z}/{x}/{y}.png"),
  ).toBe("https://tiles.example.com/{z}/{x}/{y}.png");
});
