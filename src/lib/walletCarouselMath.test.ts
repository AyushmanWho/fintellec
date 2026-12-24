import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWalletDeck,
  computeCardOrbitTransform,
  getFrontCardIndex,
} from "./walletCarouselMath";

test("computeCardOrbitTransform keeps cards tight inside wallet width and elevates front card", () => {
  const front = computeCardOrbitTransform(0, 4, 0);
  const side = computeCardOrbitTransform(1, 4, 0);
  const back = computeCardOrbitTransform(2, 4, 0);

  assert.equal(front.frontness, 1);
  assert.equal(back.frontness, 0);
  assert.ok(front.y < back.y, "front card rises higher out of wallet sleeve than back card");
  assert.ok(front.scale > back.scale, "front card scales larger than back card");
  assert.ok(front.zIndex > back.zIndex, "front card stacks above back card");
  assert.ok(Math.abs(side.x) <= 40, "horizontal fan stays tightly aligned inside wallet width");
  assert.equal(front.x, 0);
  assert.equal(front.rotateY, 0);
});

test("getFrontCardIndex cycles smoothly through all 4 cards as phase advances", () => {
  assert.equal(getFrontCardIndex(4, 0), 0);
  assert.equal(getFrontCardIndex(4, -Math.PI / 2), 1);
  assert.equal(getFrontCardIndex(4, -Math.PI), 2);
  assert.equal(getFrontCardIndex(4, (-3 * Math.PI) / 2), 3);
});

test("buildWalletDeck returns 4 distinct metallic cards with formatted INR figures", () => {
  const deck = buildWalletDeck({
    name: "Ayushman Gupta",
    campus: "Delhi · Semester 6",
    monthlyPool: 25000,
  });

  assert.equal(deck.length, 4);
  assert.deepEqual(
    deck.map((c) => c.theme),
    ["titanium", "emerald", "gold", "pearl"],
  );
  assert.equal(deck[0].title, "Ayushman Gupta");
  assert.equal(deck[0].metricValue, "₹25,000");
  assert.equal(deck[1].metricValue, "₹8,000");
});
