// All the maths lives here, with no page code, so it can be tested on its own.
// carb = grams of carbohydrate per 100 g, from USDA FoodData Central (SR Legacy). fdc = the entry used.
export const FOODS = {
  rice:     { name: 'white rice, cooked',   carb: 28.2, fdc: 168878, dry: { name: 'white rice, uncooked', carb: 80.0 } },
  pasta:    { name: 'pasta, cooked',        carb: 30.9, fdc: 168928, dry: { name: 'pasta, dry', carb: 74.7 } },
  yam:      { name: 'yam, boiled',          carb: 27.5, fdc: 170072 },
  plantain: { name: 'ripe plantain, baked', carb: 41.4, fdc: 169131 },
  potato:   { name: 'potato, boiled',       carb: 20.0, fdc: 170440 },
  couscous: { name: 'couscous, cooked',     carb: 23.2, fdc: 169700, dry: { name: 'couscous, dry', carb: 77.4 } },
  oats:     { name: 'oats, dry weight',     carb: 67.7, fdc: 173904 },
  bread:    { name: 'white bread', one: 'slice of white bread', many: 'slices of white bread', carb: 49.4, fdc: 174924, each: 30 },
  banana:   { name: 'bananas, peeled', one: 'banana', many: 'bananas', carb: 22.8, fdc: 173944, each: 120 },
  dates:    { name: 'dates, stoned', one: 'date', many: 'dates', carb: 75.0, fdc: 168191, each: 24 },
  honey:    { name: 'honey', one: 'teaspoon of honey', many: 'teaspoons of honey', carb: 82.4, fdc: 169640, each: 7 },
  jam:      { name: 'jam', one: 'tablespoon of jam', many: 'tablespoons of jam', carb: 68.9, fdc: 169641, each: 20 },
  juice:    { name: 'orange juice',         carb: 10.4, fdc: 169098, liquid: true },
};
export const STAPLES = ['rice', 'pasta', 'yam', 'plantain', 'potato', 'couscous'];

// [food, largest sensible portion in grams, step]. Steps are whole slices, bananas or 150 ml glasses,
// because nobody pours 50 ml of juice. Filled in this order until the meal reaches its share.
const slots = (breakfast, lunch, dinner) => [
  ['Breakfast', 0.22, [breakfast === 'bread' ? ['bread', 150, 30] : ['oats', 120, 10], ['banana', 240, 120], ['honey', 28, 7], ['juice', 300, 150]]],
  ['Morning snack', 0.12, [['bread', 90, 30], ['jam', 60, 20], ['juice', 300, 150]]],
  ['Lunch', 0.22, [[lunch, 450, 10], ['juice', 450, 150]]],
  ['Afternoon snack', 0.12, [['banana', 120, 120], ['dates', 72, 24], ['juice', 300, 150]]],
  ['Dinner', 0.22, [[dinner, 450, 10], ['juice', 450, 150]]],
  ['Evening', 0.10, [['bread', 90, 30], ['honey', 28, 7], ['juice', 300, 150]]],
];

const carbsIn = (food, grams) => (FOODS[food].carb * grams) / 100;

function fillMeal(target, items) {
  let left = target;
  const out = [];
  items.forEach(([food, cap, step], i) => {
    const exact = (left / FOODS[food].carb) * 100;
    // Round down until the last item, so an early food can't overshoot the meal.
    const steps = i === items.length - 1 ? Math.round(exact / step) : Math.floor(exact / step);
    const grams = Math.min(cap, Math.max(0, steps * step));
    if (grams > 0) {
      out.push({ food, grams, carbs: carbsIn(food, grams) });
      left -= carbsIn(food, grams);
    }
  });
  return out;
}

export function toKg(weight, unit) {
  return unit === 'lb' ? weight * 0.45359237 : weight;
}

export function makePlan({ weightKg, gramsPerKg = 10, longRace = true, staples = ['rice'], breakfast = 'oats' }) {
  if (!Number.isFinite(weightKg) || weightKg < 35 || weightKg > 160) {
    return { status: 'bad-weight' };
  }
  // Under 90 minutes the advice is one day of 6 to 12 g per kg, not two days of loading.
  if (!longRace) return { status: 'short-race', low: Math.round(weightKg * 6), high: Math.round(weightKg * 12) };
  const chosen = staples.filter((s) => STAPLES.includes(s));
  if (chosen.length === 0) return { status: 'no-staple' };

  const target = Math.round(weightKg * gramsPerKg);
  const days = [0, 1].map((d) => {
    const lunch = chosen[(d * 2) % chosen.length];
    const dinner = chosen[(d * 2 + 1) % chosen.length];
    let carry = 0; // what one meal can't hold moves to the next
    const meals = slots(breakfast, lunch, dinner).map(([name, share, items]) => {
      const want = target * share + carry;
      const parts = fillMeal(want, items);
      const carbs = parts.reduce((n, p) => n + p.carbs, 0);
      carry = want - carbs;
      return { name, parts, carbs };
    });
    const total = meals.reduce((n, m) => n + m.carbs, 0);
    return { meals, total, short: total < target * 0.95 ? Math.round(target - total) : 0 };
  });
  return { status: 'ok', target, days, shopping: shoppingList(days) };
}

export function shoppingList(days) {
  const sum = {};
  for (const day of days) for (const meal of day.meals) for (const p of meal.parts) sum[p.food] = (sum[p.food] || 0) + p.grams;
  return Object.entries(sum).map(([food, grams]) => {
    const { dry, name, liquid } = FOODS[food];
    // Cooking adds water, not carbs, so the dry weight is whatever holds the same carbs.
    if (dry) return { name: dry.name, amount: Math.ceil(carbsIn(food, grams) / dry.carb * 10) * 10, liquid: false };
    return { food, name, amount: grams, liquid: !!liquid };
  });
}
