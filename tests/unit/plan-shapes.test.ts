import assert from "node:assert/strict";
import { test } from "node:test";
import { toPlanShapes } from "../../src/lib/site/plan-shapes";

test("site plan corners become metres with north at the top", () => {
  const shapes = toPlanShapes({
    "1": [
      [-32.77, 18.04],
      [-32.77, 18.0401],
      [-32.7701, 18.0401],
      [-32.7701, 18.04],
    ],
    "2": [[-32.771, 18.041]],
  });
  const one = shapes["1"];
  assert.equal(one.type, "polygon");
  if (one.type !== "polygon") return;
  // The north-west corner of the estate is (0, 0).
  assert.deepEqual(one.points[0], [0, 0]);
  // 0.0001° of longitude here is about 9.4 m; 0.0001° of latitude about 11.1 m.
  assert.ok(Math.abs(one.points[1][0] - 9.4) < 0.2);
  assert.ok(Math.abs(one.points[2][1] - 11.1) < 0.2);
  // Further south means further down the drawing.
  const two = shapes["2"];
  assert.ok(two.type === "polygon" && two.points[0][1] > one.points[2][1]);
});

test("an empty site plan gives no shapes", () => {
  assert.deepEqual(toPlanShapes({}), {});
});
