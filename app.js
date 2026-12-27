import { makePlan, loadingDays, shoppingList, toKg, FOODS } from './planner.js';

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

// In the shop you buy a jar of honey, not 14 teaspoons.
const toBuy = (s) => (s.food && !['honey', 'jam'].includes(s.food) ? amount(s.food, s.amount) : `${s.amount} g ${s.name}`);

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayName = (iso) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

const messages = {
  past: 'That race date has passed. Pick a new one, or clear it to see the plan without dates.',
  today: "Your race is today, so there's no time left to load. Eat a breakfast you know sits well, and good luck.",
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

  const when = loadingDays($('race').value, today());
  if (messages[when.status]) { result.append(el('p', messages[when.status], 'note')); return; }
  const late = when.status === 'tomorrow';
  const shown = late ? [plan.days[1]] : plan.days;

  const lead = el('p', '', 'target');
  lead.append('Aim for about ', el('strong', `${plan.target} g of carbs${late ? '' : ' a day'}`), late ? ' today, because your race is tomorrow.' : ' for the two days before your race.');
  const plates = Math.round(plan.target / (FOODS.rice.carb * 2));
  result.append(lead, el('p', `That's like ${plates} plates of rice (200 g each), which is why it needs a plan.`, 'sub'));

  if (late) result.append(el('p', "Loading usually takes two days, so this is a late start. Don't try to eat both days at once.", 'note'));
  const short = Math.max(...shown.map((d) => d.short));
  if (short) result.append(el('p', `This plan falls about ${short} g a day short. We cap each plate at 450 g of cooked food. ${plan.swap ? `More ${plan.swap} would get you closer, or you could choose a gentler level.` : 'Try a gentler level.'}`, 'note'));

  const days = el('div', '', 'days');
  shown.forEach((day, n) => {
    const i = late ? 1 : n;
    const label = i === 0 ? 'Two days before' : 'The day before';
    const card = el('section', '', 'day');
    card.append(el('h2', when.dates ? dayName(when.dates[i]) : label), el('div', `${when.dates ? `${label}, ` : ''}${Math.round(day.total)} g of carbs`, 'small'));
    day.meals.forEach((meal) => {
      const box = el('div', '', 'meal');
      const title = el('h3', meal.name);
      title.append(el('span', `${Math.round(meal.carbs)} g`));
      const list = el('ul');
      meal.parts.forEach((p) => list.append(el('li', amount(p.food, p.grams))));
      box.append(title, list);
      if (meal.idea) box.append(el('p', `Idea: ${meal.idea}`, 'idea'));
      card.append(box);
    });
    days.append(card);
  });

  const shop = el('section', '', 'shop');
  shop.append(el('h2', late ? 'Shopping list' : 'Shopping list for both days'));
  const items = el('ul');
  shoppingList(shown).forEach((s) => items.append(el('li', toBuy(s))));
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
