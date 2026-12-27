import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, loadingDays, FOODS, STAPLES, toKg } from './planner.js';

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

test('two chosen foods do not give two identical days', () => {
  for (const pair of [['rice', 'plantain'], ['yam', 'pasta'], ['potato', 'couscous']]) {
    const [a, b] = makePlan({ weightKg: 70, staples: pair }).days;
    assert.notDeepEqual(a.meals[2].parts, b.meals[2].parts);
  }
});

test('every lunch and dinner has a dish idea, and one food gets different ideas', () => {
  for (const s of STAPLES) {
    const p = makePlan({ weightKg: 70, staples: [s] });
    for (const d of p.days) for (const i of [2, 4]) assert.ok(d.meals[i].idea, s);
    assert.notEqual(p.days[0].meals[2].idea, p.days[0].meals[4].idea);
  }
});

test('race date gives the right days, including month and year ends', () => {
  assert.deepEqual(loadingDays('2027-01-01', '2026-12-27'), { status: 'ok', dates: ['2026-12-30', '2026-12-31'] });
  assert.deepEqual(loadingDays('2028-03-01', '2028-02-01'), { status: 'ok', dates: ['2028-02-28', '2028-02-29'] });
  assert.equal(loadingDays('', '2026-12-27').status, 'no-date');
});

test('a race tomorrow, today or in the past is handled', () => {
  assert.deepEqual(loadingDays('2026-12-28', '2026-12-27'), { status: 'tomorrow', dates: [null, '2026-12-27'] });
  assert.equal(loadingDays('2026-12-27', '2026-12-27').status, 'today');
  assert.equal(loadingDays('2026-12-26', '2026-12-27').status, 'past');
});

test('a swap is only suggested when it would add carbs', () => {
  assert.equal(makePlan({ weightKg: 95, gramsPerKg: 12, staples: ['plantain'] }).swap, null);
  const p = makePlan({ weightKg: 95, gramsPerKg: 12, staples: ['potato'] });
  assert.equal(p.swap, 'plantain');
  assert.ok(makePlan({ weightKg: 95, gramsPerKg: 12, staples: [p.swap] }).days[0].short < p.days[0].short);
});
