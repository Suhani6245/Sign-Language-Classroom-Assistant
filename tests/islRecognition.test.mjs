import assert from 'node:assert/strict';
import test from 'node:test';
import { ISLClassifier } from '../src/services/islRecognition.ts';

function makeIndexOneHand() {
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }));
  hand[0] = { x: 0.5, y: 0.85, z: 0 };

  const fingers = [
    { mcp: 5, points: [[0.43, 0.64], [0.42, 0.50], [0.42, 0.36], [0.42, 0.20]] },
    { mcp: 9, points: [[0.48, 0.63], [0.48, 0.52], [0.48, 0.59], [0.49, 0.69]] },
    { mcp: 13, points: [[0.54, 0.64], [0.54, 0.53], [0.54, 0.60], [0.55, 0.70]] },
    { mcp: 17, points: [[0.59, 0.66], [0.59, 0.56], [0.59, 0.64], [0.60, 0.73]] },
  ];

  for (const finger of fingers) {
    finger.points.forEach(([x, y], index) => {
      hand[finger.mcp + index] = { x, y, z: 0 };
    });
  }
  hand[1] = { x: 0.47, y: 0.80, z: 0 };
  hand[2] = { x: 0.43, y: 0.75, z: 0 };
  hand[3] = { x: 0.42, y: 0.71, z: 0 };
  hand[4] = { x: 0.45, y: 0.69, z: 0 };
  return hand;
}

test('rejects malformed or non-finite landmarks', () => {
  const classifier = new ISLClassifier();
  const incomplete = Array.from({ length: 10 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const invalid = makeIndexOneHand();
  invalid[8] = { x: Number.NaN, y: 0.2, z: 0 };

  for (let frame = 0; frame < 8; frame++) {
    assert.equal(classifier.evaluate([incomplete]), null);
    assert.equal(classifier.evaluate([invalid]), null);
  }
});

test('requires a stable static-shape suggestion and rearms after the hand leaves frame', () => {
  const classifier = new ISLClassifier();
  const hand = makeIndexOneHand();

  for (let frame = 0; frame < 4; frame++) {
    assert.equal(classifier.evaluate([hand]), null);
  }
  assert.equal(classifier.evaluate([hand])?.gesture.id, 'NUMBER_1');
  assert.equal(classifier.evaluate([hand]), null);

  classifier.evaluate([]);
  classifier.evaluate([]);
  classifier.evaluate([]);
  for (let frame = 0; frame < 4; frame++) {
    assert.equal(classifier.evaluate([hand]), null);
  }
  assert.equal(classifier.evaluate([hand])?.gesture.id, 'NUMBER_1');
});
