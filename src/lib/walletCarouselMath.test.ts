import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWalletDeck,
  computeCardOrbitTransform,
  computeDeckCardPhysics,
  computeElasticPocketDrag,
  getFrontCardIndex,
  stepSpring1D,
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

test("stepSpring1D converges stably toward target with damped physics", () => {
  let s = { value: 0, velocity: 0 };
  for (let i = 0; i < 60; i++) {
    s = stepSpring1D(s, 1, 1 / 60, 260, 26);
  }
  assert.ok(Math.abs(s.value - 1) < 0.02, `expected convergence near 1, got ${s.value}`);
});

test("computeElasticPocketDrag resists pushing into bottom seam and yields upward pull", () => {
  const pushedDown = computeElasticPocketDrag(0, 80, 0, 0);
  const pulledUp = computeElasticPocketDrag(0, -68, 0, 0);

  assert.ok(pushedDown.y > 0 && pushedDown.y < 16, "bottom seam prevents card sinking past leather base");
  assert.equal(pushedDown.shouldAdvance, false);
  assert.ok(pulledUp.y <= -60, "upward drag pulls smoothly along extraction axis");
  assert.equal(pulledUp.shouldAdvance, true);
});

test("computeDeckCardPhysics lifts promoted card clear above pocket before crossing z-order", () => {
  const start = computeDeckCardPhysics({
    cardIndex: 1,
    totalCards: 4,
    fromIndex: 0,
    toIndex: 1,
    progress: 0,
  });
  const midLift = computeDeckCardPhysics({
    cardIndex: 1,
    totalCards: 4,
    fromIndex: 0,
    toIndex: 1,
    progress: 0.45,
  });
  const settled = computeDeckCardPhysics({
    cardIndex: 1,
    totalCards: 4,
    fromIndex: 0,
    toIndex: 1,
    progress: 1,
  });

  assert.ok(midLift.y < settled.y - 40, "promoted card arcs upward clear of leather lip mid-swap");
  assert.ok(midLift.zIndex > start.zIndex, "zIndex crosses above front once card clears pocket");
  assert.equal(settled.isFront, true);
});

test("computeDeckCardPhysics seats slots strictly below Layer 3 pocket (zIndex < 30) and slides hovered background cards upward", () => {
  const deckSize = 4;
  const poses = [0, 1, 2, 3].map((idx) =>
    computeDeckCardPhysics({
      cardIndex: idx,
      totalCards: deckSize,
      fromIndex: 1,
      toIndex: 1,
      progress: 1,
      hoverOffset: 0,
    }),
  );

  assert.equal(poses[1].rotateZ, -1.5);
  assert.equal(poses[2].rotateZ, 2.5);
  assert.equal(poses[3].rotateZ, 5);
  for (const pose of poses) {
    assert.ok(pose.zIndex >= 19 && pose.zIndex <= 26, `expected zIndex < 30 inside Layer 2, got ${pose.zIndex}`);
  }

  const bgHovered = computeDeckCardPhysics({
    cardIndex: 2,
    totalCards: deckSize,
    fromIndex: 1,
    toIndex: 1,
    progress: 1,
    hoverOffset: 1,
  });
  assert.equal(bgHovered.y, poses[2].y - 26);
});


