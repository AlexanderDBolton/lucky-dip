(() => {
'use strict';
const $ = s => document.querySelector(s);

/* ── Where the number gets submitted. ── */
const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScna-y5D4zbaw_77YVBoePRsV4biemWpuX1Um2MWIBdKS-wNQ/viewform';

const KEY   = 'ld.draw.v1';
const TURNS = [8, 10];           // whole turns each wheel makes before it settles
const MS    = [3100, 3900];      // and how long each takes to get there

/* Fitted so the wheel is still visibly turning late on: roughly three digits
   left to pass at the three-quarter mark, the last one sliding into place over
   the final half second. A plain ease-out is all but stopped by 80% of the
   way through, which is what makes it look like it halts rather than settles. */
const EASE = 'cubic-bezier(.16,.96,.88,1)';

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

const S0 = $('#strip0'), S1 = $('#strip1');

/* ── the wheels ──
   One cell per digit. The travel is (cells × cell height), and the cell height
   has to be measured off a rendered cell: the reel's own clientHeight excludes
   its border, and a couple of pixels of difference compounds over 150 cells. */
function cellHeight(strip) {
  const cell = strip.firstElementChild;
  return cell ? cell.getBoundingClientRect().height : 0;
}
function fill(strip, target, turns) {
  const land = turns * 10 + target;
  let html = '';
  for (let i = 0; i <= land + 1; i++) html += '<span>' + (i % 10) + '</span>';
  strip.innerHTML = html;
  strip.style.transition = 'none';
  strip.style.transform = 'translateY(0)';
  return land;
}
function park(strip, land) {
  strip.style.transform = 'translateY(-' + (land * cellHeight(strip)) + 'px)';
}
function roll(strip, land, ms) {
  const y = land * cellHeight(strip);
  void strip.offsetWidth;                       // flush, so the transition actually runs
  strip.style.transition = 'transform ' + ms + 'ms ' + EASE;
  strip.style.transform = 'translateY(-' + y + 'px)';
}
function settle(strip, target) {                // no animation: park on the digit
  park(strip, fill(strip, target, 0));
}

/* ── state ── */
const saved = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
const keep  = n  => { try { localStorage.setItem(KEY, n); } catch (e) {} };
let drawn = null;

function reveal(n, scroll) {
  drawn = n;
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

  $('#reels').classList.remove('idle');
  $('#drawBtn').disabled = true;
  $('#caption').textContent = 'Drawing\u2026';

  const l0 = fill(S0, +n[0], TURNS[0]);
  const l1 = fill(S1, +n[1], TURNS[1]);
  requestAnimationFrame(() => {
    roll(S0, l0, MS[0]);
    roll(S1, l1, MS[1]);
  });

  // Finish when the slower wheel actually stops, not when a timer says it should
  // have: a backgrounded tab throttles both, and the two must not drift apart.
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    settle(S0, +n[0]);              // park the wheels exactly on the number
    settle(S1, +n[1]);
    keep(n);
    reveal(n, true);
  };
  S1.addEventListener('transitionend', finish, { once: true });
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

// the cells are sized in vw, so a rotation or a resize moves them
let resizing;
addEventListener('resize', () => {
  if (!drawn) return;
  clearTimeout(resizing);
  resizing = setTimeout(() => { settle(S0, +drawn[0]); settle(S1, +drawn[1]); }, 120);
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
    settle(S0, +had[0]);
    settle(S1, +had[1]);
    reveal(had, false);
  } else {
    $('#reels').classList.add('idle');
    fill(S0, 0, 0);
    fill(S1, 0, 0);
  }
})();

})();
