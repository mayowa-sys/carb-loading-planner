import { makePlan, toKg, FOODS } from './planner.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const result = $('result');
const pick = (name) => form.querySelector(`input[name=${name}]:checked`).value;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const plural = (n, word) => `${n} ${n === 1 ? word : word + 's'}`;

function amount({ food, grams }) {
  const { name, unit, liquid } = FOODS[food];
  const count = unit ? ` (about ${plural(Math.round(grams / unit[1]), unit[0])})` : '';
  return `${grams} ${liquid ? 'ml' : 'g'} ${name}${count}`;
}

const messages = {
  'bad-weight': 'Enter a weight between 35 and 160 kg (77 to 352 lb).',
  'no-staple': 'Pick at least one food for lunches and dinners.',
  'not-needed': "You probably don't need to carb-load. The advice is for events over 90 minutes. For a shorter race, eat your normal meals and have something familiar beforehand.",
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
  if (plan.status !== 'ok') { result.append(el('p', messages[plan.status], 'note')); return; }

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
      meal.parts.forEach((p) => list.append(el('li', amount(p))));
      box.append(title, list);
      card.append(box);
    });
    days.append(card);
  });

  const shop = el('section', '', 'shop');
  shop.append(el('h2', 'Shopping list for both days'));
  const items = el('ul');
  plan.shopping.forEach((s) => items.append(el('li', `${s.amount} ${s.liquid ? 'ml' : 'g'} ${s.name}${s.count ? ` (about ${plural(...s.count)})` : ''}`)));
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
