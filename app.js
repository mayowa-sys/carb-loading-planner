import { makePlan, toKg, FOODS } from './planner.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const result = $('result');
const pick = (name) => form.querySelector(`input[name=${name}]:checked`).value;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };

// Say it the way you'd count it in a kitchen, with grams in brackets.
function amount(food, grams) {
  const { name, one, many, each, liquid } = FOODS[food];
  if (liquid) return `${grams} ml ${name}`;
  if (!each) return `${grams} g ${name}`;
  const n = Math.round(grams / each);
  return `${n} ${n === 1 ? one : many} (${grams} g)`;
}

const messages = {
  'bad-weight': 'Enter a weight between 35 and 160 kg (77 to 352 lb).',
  'no-staple': 'Pick at least one food for lunches and dinners.',
  'short-race': ({ low, high }) => `You don't need two days of loading. For races under 90 minutes, the usual advice covers only the day before: about ${low} to ${high} g of carbs for you. Eat meals you already know sit well.`,
};

function render() {
  const staples = [...document.querySelectorAll('#staples input:checked')].map((i) => i.value);
  document.querySelectorAll('#staples input:not(:checked)').forEach((i) => { i.disabled = staples.length >= 4; });
  const level = Number($('level').value);
  $('levelText').textContent = `${level} g per kg`;
  const plan = makePlan({
    weightKg: toKg(parseFloat($('weight').value), $('unit').value),
    gramsPerKg: level, longRace: pick('long') === 'yes', staples, breakfast: pick('breakfast'),
  });
  result.replaceChildren();
  if (plan.status !== 'ok') {
    const m = messages[plan.status];
    result.append(el('p', typeof m === 'function' ? m(plan) : m, 'note'));
    return;
  }

  const lead = el('p', '', 'target');
  lead.append('Aim for about ', el('strong', `${plan.target} g of carbs a day`), ' for the two days before your race.');
  const plates = Math.round(plan.target / (FOODS.rice.carb * 2));
  result.append(lead, el('p', `That's like ${plates} plates of rice (200 g each), which is why it needs a plan.`, 'sub'));

  const short = Math.max(...plan.days.map((d) => d.short));
  if (short) result.append(el('p', `This plan falls about ${short} g a day short. We cap each plate at 450 g of cooked food. Swap potato, couscous or yam for plantain, pasta or rice, or choose a gentler level.`, 'note'));

  const days = el('div', '', 'days');
  plan.days.forEach((day, i) => {
    const card = el('section', '', 'day');
    card.append(el('h2', i === 0 ? 'Two days before' : 'The day before'), el('div', `${Math.round(day.total)} g of carbs`, 'small'));
    day.meals.forEach((meal) => {
      const box = el('div', '', 'meal');
      const title = el('h3', meal.name);
      title.append(el('span', `${Math.round(meal.carbs)} g`));
      const list = el('ul');
      meal.parts.forEach((p) => list.append(el('li', amount(p.food, p.grams))));
      box.append(title, list);
      card.append(box);
    });
    days.append(card);
  });

  const shop = el('section', '', 'shop');
  shop.append(el('h2', 'Shopping list for both days'));
  const items = el('ul');
  plan.shopping.forEach((s) => items.append(el('li', s.food ? amount(s.food, s.amount) : `${s.amount} g ${s.name}`)));
  const copy = el('button', 'Copy plan');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    const text = [...days.querySelectorAll('.day'), shop].map((s) => s.innerText.replace('Copy plan', '').trim()).join('\n\n');
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { copy.textContent = "Couldn't copy. Select the text instead."; }
    setTimeout(() => { copy.textContent = 'Copy plan'; }, 2000);
  });
  shop.append(items, copy);
  result.append(days, shop);
}

let lastUnit = 'kg';
$('unit').addEventListener('change', () => {
  const w = parseFloat($('weight').value);
  if (Number.isFinite(w) && lastUnit !== $('unit').value) {
    $('weight').value = Math.round((lastUnit === 'kg' ? w / 0.45359237 : w * 0.45359237) * 2) / 2;
  }
  lastUnit = $('unit').value;
});
form.addEventListener('input', render);
form.addEventListener('change', render);
form.addEventListener('submit', (e) => e.preventDefault());
render();
