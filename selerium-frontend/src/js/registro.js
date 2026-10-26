// src/js/registro.js

const p = document.getElementById('pass');
const b = document.getElementById('btn');

const v = {
  r1: x => x.length >= 8 && x.length <= 16,
  r2: x => /[A-Z]/.test(x),
  r3: x => /[a-z]/.test(x),
  r4: x => /[0-9]/.test(x),
  r5: x => /[^A-Za-z0-9]/.test(x)
};

if (p) {
  p.addEventListener('input', () => {
    let all = true;
    for (let k in v) {
      const ok = v[k](p.value);
      const el = document.getElementById(k);
      if (el) {
        el.className = ok ? 'rule ok' : 'rule';
        el.querySelector('i').textContent = ok ? '✓' : '✕';
      }
      if (!ok) all = false;
    }
    b.disabled = !all;
  });
}