(() => {
'use strict';
const $ = s => document.querySelector(s);

/* ── Paste the form link between the quotes once the form exists. ── */
const FORM_URL = '';

const KEY  = 'ld.draw.v1';
const TURNS = [12, 15];          // whole turns each wheel makes before it settles
const MS    = [2600, 3450];      // and how long each takes to get there

/* The faces on the wheels, two characters each. */
const FACES = '01020304050607080910111213141516171819202122232425345168';
const face  = i => FACES.slice(i * 2, i * 2 + 2);

function pick() {
  const n = FACES.length / 2;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  let v;
  do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
  return face(v % n);
}

/* ── the wheels ── */
function fill(strip, target, turns) {
  const land = turns * 10 + target;
  let html = '';
  for (let i = 0; i <= land + 1; i++) html += '<span>' + (i % 10) + '</span>';
  strip.innerHTML = html;
  strip.style.transition = 'none';
  strip.style.transform = 'translateY(0)';
  return land;
}
function roll(strip, reel, land, ms) {
  const y = land * reel.clientHeight;
  void strip.offsetWidth;                       // flush, so the transition actually runs
  strip.style.transition = 'transform ' + ms + 'ms cubic-bezier(.16,.84,.26,1.015)';
  strip.style.transform = 'translateY(-' + y + 'px)';
}
function settle(strip, reel, target) {          // no animation, for a number already drawn
  const land = fill(strip, target, 0);
  strip.style.transform = 'translateY(-' + land * reel.clientHeight + 'px)';
}

/* ── state ── */
const saved = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
const keep  = n  => { try { localStorage.setItem(KEY, n); } catch (e) {} };

function reveal(n, scroll) {
  $('#resultNum').textContent = n;
  $('#after').hidden = false;
  $('#drawBtn').disabled = true;
  $('#drawBtn').textContent = 'Your draw is done';
  $('#caption').textContent = '';
  // on a phone the number and the form link sit below the fold
  if (scroll) $('#after').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function run() {
  const n = pick();
  const r0 = $('#reel0'), r1 = $('#reel1');
  const s0 = $('#strip0'), s1 = $('#strip1');

  $('#reels').classList.remove('idle');
  $('#drawBtn').disabled = true;
  $('#caption').textContent = 'Drawing…';

  const l0 = fill(s0, +n[0], TURNS[0]);
  const l1 = fill(s1, +n[1], TURNS[1]);
  requestAnimationFrame(() => {
    roll(s0, r0, l0, MS[0]);
    roll(s1, r1, l1, MS[1]);
  });

  // Finish when the slower wheel actually stops, not when a timer says it should
  // have: a backgrounded tab throttles both, and the two must not drift apart.
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    settle(s0, r0, +n[0]);          // park the wheels exactly on the number
    settle(s1, r1, +n[1]);
    keep(n);
    reveal(n, true);
  };
  s1.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, MS[1] + 1500);
}

/* ── wiring ── */
$('#drawBtn').addEventListener('click', run);

$('#copyBtn').addEventListener('click', () => {
  const n = $('#resultNum').textContent;
  const done = () => {
    const b = $('#copyBtn');
    b.textContent = 'Copied';
    setTimeout(() => { b.textContent = 'Copy'; }, 1600);
  };
  navigator.clipboard.writeText(n).then(done, () => prompt('Your number:', n));
});

(function boot() {
  if (location.search.indexOf('reset') > -1) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    history.replaceState(null, '', location.pathname);
  }

  const link = $('#formLink');
  if (FORM_URL) {
    link.href = FORM_URL; link.target = '_blank'; link.rel = 'noopener';
  } else {
    link.setAttribute('aria-disabled', 'true');
    link.addEventListener('click', e => e.preventDefault());
  }

  const had = saved();
  if (had && /^\d\d$/.test(had)) {
    settle($('#strip0'), $('#reel0'), +had[0]);
    settle($('#strip1'), $('#reel1'), +had[1]);
    reveal(had);
  } else {
    $('#reels').classList.add('idle');
    fill($('#strip0'), 0, 0);
    fill($('#strip1'), 0, 0);
  }
})();

})();
