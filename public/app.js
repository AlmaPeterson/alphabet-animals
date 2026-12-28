import { playSound, startConfetti, stopConfetti } from './feedback.js';
import { flags } from './flags.js';
import { answer, deal, levels, newGame, restore, rules } from './game.js';
import { alphabet, animals, artFor } from './letters.js';
import { startOffline } from './offline.js';
import { hush, saySound, sayWithAnimal } from './voice.js';

const $ = (id) => document.getElementById(id);
const LEVEL_KEY = 'alphabet-animals-level';
const WINS_KEY = 'alphabet-animals-wins';
const DRAG_DISTANCE = 10; // fingers wobble, so a small movement still counts as a tap

let state = newGame();
let selected = null; // { side, letter, tile }
let pairs = [];
let drag = null;
let ignoreClicksUntil = 0;
let timer = null;
const choices = new WeakMap(); // tile -> choice

// ---- saving ----
function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
function write(key, value) {
  if (!flags.saveProgress) return;
  try { localStorage.setItem(key, String(value)); } catch { /* play on without saving */ }
}
const wins = () => { const n = Number(read(WINS_KEY)); return Number.isInteger(n) && n > 0 ? n : 0; };
const names = (level) => levels[level].join(' ');
const isFor = (letter) => `${letter} is for ${animals[letter]}`;

// ---- screens ----
function showHome() {
  clearTimeout(timer);
  endDrag();
  hush();
  const saved = flags.saveProgress ? restore(read(LEVEL_KEY)) : null;
  $('continue').hidden = !saved;
  $('continue').textContent = saved ? `Keep going: ${names(saved.level)}` : '';
  $('new').textContent = saved ? 'Start at A B C' : 'Play';
  $('wins').hidden = !wins();
  $('wins').textContent = `🏆 Whole alphabet finished: ${wins()}`;
  $('home').hidden = false;
  $('play').hidden = true;
}

function drawProgress() {
  const known = levels.slice(0, state.level).flat().length;
  const now = levels[state.level];
  $('progress').replaceChildren(...alphabet.map((letter, i) => {
    const mark = document.createElement('span');
    mark.textContent = letter;
    mark.className = i < known ? 'known' : now.includes(letter) ? 'now' : '';
    return mark;
  }));
  $('progress').setAttribute('aria-label', `Level ${state.level + 1} of ${levels.length}, letters ${names(state.level)}`);
}

// Shows the new letters with their animals before testing them.
function showLearn() {
  $('home').hidden = true;
  $('play').hidden = false;
  $('learn').hidden = false;
  $('board').hidden = true;
  write(LEVEL_KEY, state.level);
  drawProgress();
  $('message').textContent = 'Learn these. Tap to hear them';
  $('cards').replaceChildren(...levels[state.level].map((letter) => {
    const card = document.createElement('button');
    card.className = 'card';
    const big = document.createElement('b');
    big.textContent = `${letter}${letter.toLowerCase()}`;
    const name = document.createElement('span');
    name.textContent = animals[letter];
    card.append(big, picture(letter), name);
    card.addEventListener('click', () => sayWithAnimal(letter));
    return card;
  }));
  sayWithAnimal(...levels[state.level]);
}

function picture(letter) {
  const img = document.createElement('img');
  img.src = artFor(letter);
  img.alt = '';
  img.draggable = false;
  return img;
}

function startRound() {
  endDrag();
  hush();
  selected = null;
  pairs = [];
  $('learn').hidden = true;
  $('board').hidden = false;
  $('message').textContent = state.round === 0 ? 'Match each letter to its animal' : 'One more time!';
  const { left, right } = deal(levels[state.level]);
  fill('letters', left, (tile, letter) => {
    tile.textContent = `${letter}${letter.toLowerCase()}`;
    tile.setAttribute('aria-label', `Letter ${letter}`);
  });
  fill('animals', right, (tile, letter) => {
    tile.setAttribute('aria-label', `Picture: ${animals[letter]}`);
    tile.append(picture(letter));
  });
  drawLines();
}

function fill(side, letters, decorate) {
  $(side).replaceChildren(...letters.map((letter) => {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.setAttribute('aria-pressed', 'false');
    decorate(tile, letter);
    const choice = { side, letter, tile };
    choices.set(tile, choice);
    tile.addEventListener('click', () => {
      if (!drag && performance.now() > ignoreClicksUntil) tap(choice);
    });
    if (flags.dragToConnect) tile.addEventListener('pointerdown', (event) => startDrag(event, choice));
    return tile;
  }));
}

// ---- playing ----
const isDone = (choice) => choice.tile.classList.contains('done');
const sayLetter = (choice) => { if (choice.side === 'letters') saySound(choice.letter); };

function select(choice) {
  if (selected) {
    selected.tile.classList.remove('selected');
    selected.tile.setAttribute('aria-pressed', 'false');
  }
  selected = choice;
  if (choice) {
    choice.tile.classList.add('selected');
    choice.tile.setAttribute('aria-pressed', 'true');
  }
}

function tap(choice, alreadySaid = false) {
  if (!$('overlay').hidden) return;
  if (!alreadySaid) sayLetter(choice); // finished letters can still be heard
  if (isDone(choice)) return;
  if (selected && selected.side !== choice.side) {
    const first = selected;
    select(null);
    return connect(first, choice);
  }
  select(selected?.tile === choice.tile ? null : choice);
}

function connect(a, b) {
  const [letter, animal] = a.side === 'letters' ? [a, b] : [b, a];
  const result = answer(state, letter.letter, animal.letter);
  state = result.state;

  if (result.event === 'restart') {
    write(LEVEL_KEY, 0);
    playSound('wrong');
    for (const { tile } of [a, b]) tile.classList.add('wrong');
    timer = setTimeout(() => {
      sayWithAnimal(letter.letter);
      // Show the right answer, so a mistake teaches something.
      showOverlay(artFor(letter.letter), isFor(letter.letter), 'Good try! Let’s practice from A B C.', 'Start at A B C', showLearn);
    }, 800);
    $('play').inert = true;
    return;
  }

  for (const { tile } of [a, b]) tile.classList.add('done');
  animal.tile.setAttribute('aria-disabled', 'true'); // the letter can still be tapped to hear it
  pairs.push([letter.tile, animal.tile]);
  $('message').textContent = `Yes! ${isFor(letter.letter)}`;
  drawLines();
  playSound('right');
  if (result.event === 'right') return;
  if (result.event === 'level') write(LEVEL_KEY, state.level);
  if (result.event === 'finished') {
    write(LEVEL_KEY, 0);
    write(WINS_KEY, wins() + 1);
  }
  timer = setTimeout(() => finish(result.event), 1300);
}

function finish(event) {
  if (event === 'round') return startRound();
  startConfetti();
  playSound('tada');
  if (event === 'finished') {
    return showOverlay('art/trophy.svg', 'You know your ABCs!', 'You matched every letter from A to Z!', 'Hooray!', showHome);
  }
  const learned = levels[state.level - 1];
  showOverlay(artFor(learned[0]), `You know ${learned.join(' ')}!`, `Next: ${names(state.level)}`, 'Next letters', showLearn);
}

function showOverlay(image, title, text, button, next) {
  $('overlay-picture').src = image;
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-button').textContent = button;
  $('overlay-button').onclick = () => {
    stopConfetti();
    $('overlay').hidden = true;
    $('play').inert = false;
    next();
  };
  $('play').inert = true;
  $('overlay').hidden = false;
  $('overlay-button').focus();
}

// ---- dragging ----
function startDrag(event, choice) {
  if (drag || event.button !== 0 || isDone(choice)) return;
  drag = { choice, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, target: null };
}

function moveDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.moved) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_DISTANCE) return;
    drag.moved = true;
    drag.choice.tile.classList.add('selected');
    sayLetter(drag.choice);
  }
  const over = choiceAt(event.clientX, event.clientY);
  const target = over && over.side !== drag.choice.side && !isDone(over) ? over : null;
  if (target !== drag.target) {
    drag.target?.tile.classList.remove('target');
    target?.tile.classList.add('target');
    drag.target = target;
  }
  drawLines(event);
}

function dropDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.moved) return endDrag(); // the click that follows handles it
  moveDrag(event);
  const { choice, target } = drag;
  const over = choiceAt(event.clientX, event.clientY);
  endDrag();
  ignoreClicksUntil = performance.now() + 80;
  if (over === choice) return tap(choice, true); // slid around inside one tile
  select(null);
  if (target) connect(choice, target);
}

function endDrag() {
  if (!drag) return;
  const { choice, target } = drag;
  drag = null;
  if (selected?.tile !== choice.tile) choice.tile.classList.remove('selected');
  target?.tile.classList.remove('target');
  drawLines();
}

function choiceAt(x, y) {
  return choices.get(document.elementFromPoint(x, y)?.closest('.tile')) || null;
}

function drawLines(finger) {
  const box = $('board').getBoundingClientRect();
  const lines = pairs.map(([letter, animal]) => {
    const l = letter.getBoundingClientRect();
    const a = animal.getBoundingClientRect();
    return `<line x1="${l.right - box.left}" y1="${l.top + l.height / 2 - box.top}" x2="${a.left - box.left}" y2="${a.top + a.height / 2 - box.top}"/>`;
  });
  if (finger && drag) {
    const t = drag.choice.tile.getBoundingClientRect();
    const x = drag.choice.side === 'letters' ? t.right : t.left;
    lines.push(`<line class="dragging" x1="${x - box.left}" y1="${t.top + t.height / 2 - box.top}" x2="${finger.clientX - box.left}" y2="${finger.clientY - box.top}"/>`);
  }
  $('lines').innerHTML = lines.join('');
}

// ---- start ----
$('new').addEventListener('click', () => { state = newGame(); showLearn(); });
$('continue').addEventListener('click', () => { state = restore(read(LEVEL_KEY)) || newGame(); showLearn(); });
$('ready').addEventListener('click', startRound);
$('quit').addEventListener('click', () => {
  state = { ...newGame(), level: state.level };
  showHome();
});
window.addEventListener('resize', () => drawLines());
window.addEventListener('pointermove', moveDrag);
window.addEventListener('pointerup', dropDrag);
window.addEventListener('pointercancel', (event) => { if (drag?.id === event.pointerId) endDrag(); });
showHome();
startOffline($('offline'), $('update'));
