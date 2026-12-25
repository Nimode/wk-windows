import { describe, expect, it } from "vite-plus/test";
import { planMovedRows } from "./plan-moved-rows";

const rows = [
  { id: "a", uid: 4 },
  { id: "b", uid: 5 },
];

describe("planMovedRows", () => {
  it("follows the COPYUID map to the new UIDs", () => {
    expect(
      planMovedRows(rows, { uidValidity: 30, uidMap: new Map([[4, 11]]) }, 30),
    ).toEqual({
      relocate: [{ id: "a", uid: 11, uidValidity: 30 }],
      drop: ["b"],
    });
  });

  it("drops rows when the server sent no map", () => {
    expect(
      planMovedRows(rows, { uidValidity: null, uidMap: null }, 30),
    ).toEqual({ relocate: [], drop: ["a", "b"] });
    expect(planMovedRows(rows, null, null).drop).toEqual(["a", "b"]);
  });

  it("does not trust a map for another UIDVALIDITY than the known one", () => {
    expect(
      planMovedRows(
        rows,
        {
          uidValidity: 31,
          uidMap: new Map([
            [4, 11],
            [5, 12],
          ]),
        },
        30,
      ).drop,
    ).toEqual(["a", "b"]);
  });

  it("accepts the map when the destination was never synced", () => {
    expect(
      planMovedRows(
        rows,
        {
          uidValidity: 31,
          uidMap: new Map([
            [4, 11],
            [5, 12],
          ]),
        },
        null,
      ).relocate,
    ).toHaveLength(2);
  });
});
