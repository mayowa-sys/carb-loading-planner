import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, FOODS, STAPLES, toKg } from './planner.js';

test('70 kg at 10 g/kg aims for 700 g and lands within 5%', () => {
  const p = makePlan({ weightKg: 70 });
  assert.equal(p.target, 700);
  for (const d of p.days) assert.ok(Math.abs(d.total - 700) <= 35, `got ${d.total}`);
});

test('every weight, target and food either lands within 5% or says how short it is', () => {
  for (let kg = 35; kg <= 160; kg++) for (let g = 8; g <= 12; g++) for (const s of STAPLES) for (const b of ['oats', 'bread']) {
    const p = makePlan({ weightKg: kg, gramsPerKg: g, staples: [s], breakfast: b });
    for (const d of p.days) {
      assert.ok(d.total <= p.target * 1.05, `over: ${kg} ${g} ${s} ${d.total}/${p.target}`);
      if (d.total < p.target * 0.95) assert.ok(d.short > 0); else assert.equal(d.short, 0);
    }
  }
});

test('totals match the food shown, worked out again from the table', () => {
  const p = makePlan({ weightKg: 82, gramsPerKg: 11, staples: ['yam', 'pasta'] });
  for (const d of p.days) {
    const again = d.meals.flatMap((m) => m.parts).reduce((n, x) => n + FOODS[x.food].carb * x.grams / 100, 0);
    assert.ok(Math.abs(again - d.total) < 1e-6);
  }
});

test('no plate goes over 450 g of a staple', () => {
  const p = makePlan({ weightKg: 160, gramsPerKg: 12, staples: STAPLES });
  for (const d of p.days) for (const m of d.meals) for (const x of m.parts) assert.ok(x.grams <= 450);
});

test('a short race gets a one-day range instead of a two-day plan', () => {
  assert.deepEqual(makePlan({ weightKg: 70, longRace: false }), { status: 'short-race', low: 420, high: 840 });
});

test('bad input gets a reason, never a plan', () => {
  for (const w of [NaN, 0, -5, 34, 161, Infinity]) assert.equal(makePlan({ weightKg: w }).status, 'bad-weight');
  assert.equal(makePlan({ weightKg: 70, staples: [] }).status, 'no-staple');
});

test('chosen staples take turns', () => {
  const p = makePlan({ weightKg: 70, staples: ['rice', 'yam', 'plantain'] });
  const used = p.days.flatMap((d) => [d.meals[2].parts[0].food, d.meals[4].parts[0].food]);
  assert.deepEqual(used, ['rice', 'yam', 'plantain', 'rice']);
});

test('shopping list turns cooked rice into the right dry weight', () => {
  const p = makePlan({ weightKg: 70, staples: ['rice'] });
  const cooked = p.days.flatMap((d) => d.meals).flatMap((m) => m.parts).filter((x) => x.food === 'rice').reduce((n, x) => n + x.grams, 0);
  const dry = p.shopping.find((x) => x.name.includes('uncooked')).amount;
  assert.ok(Math.abs(dry - cooked * 28.2 / 80) <= 10);
});

test('pounds convert', () => assert.ok(Math.abs(toKg(154, 'lb') - 69.85) < 0.01));

test('portions are ones a person would serve', () => {
  for (let kg = 45; kg <= 110; kg += 5) for (const s of STAPLES) {
    for (const d of makePlan({ weightKg: kg, staples: [s] }).days) for (const m of d.meals) for (const x of m.parts) {
      const { each, liquid } = FOODS[x.food];
      if (liquid) assert.equal(x.grams % 150, 0);
      if (each) assert.equal(x.grams % each, 0, `${x.grams} g ${x.food}`);
    }
  }
});
