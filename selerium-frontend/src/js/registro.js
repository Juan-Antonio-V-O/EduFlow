// src/js/registro.js

const p = document.getElementById('pass');
const b = document.getElementById('btn');
const emailInput = document.querySelector('input[type="email"]');
const form = document.getElementById('f');

// Precargar el correo si viene guardado en sessionStorage
const savedEmail = sessionStorage.getItem('activationEmail');
if (emailInput && savedEmail) {
  emailInput.value = savedEmail;
  emailInput.disabled = true;
}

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

    // --- AGREGAR ESTO PARA MOSTRAR U OCULTAR EL CUADRO ---
        const rulesBox = document.getElementById('rulesBox');
        if (rulesBox) {
            if (all || p.value.length === 0) {
                rulesBox.style.display = 'none'; // Se oculta si cumple todo o está vacío
            } else {
                rulesBox.style.display = 'block'; // Se muestra si le falta alguna regla
            }
        }
        // -----------------------------------------------------


  });
}

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const userId = sessionStorage.getItem('activationUserId');
    const newPassword = p ? p.value : '';

    if (!userId) {
      alert('No se encontró el identificador de usuario para activación. Por favor, inicia sesión nuevamente.');
      window.location.href = '../index.html';
      return;
    }

    if (!newPassword) {
      alert('Por favor ingresa tu nueva contraseña.');
      return;
    }

    b.disabled = true;
    b.textContent = 'Activando cuenta...';

    try {
      const response = await fetch('http://localhost:3000/api/auth/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId, newPassword })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Error al activar la cuenta.');
      }

      alert('¡Cuenta activada exitosamente! Ya puedes iniciar sesión con tu nueva contraseña.');
      sessionStorage.removeItem('activationUserId');
      sessionStorage.removeItem('activationEmail');
      window.location.href = '../index.html';

    } catch (err) {
      alert(err.message || 'Error de conexión con el servidor.');
      b.disabled = false;
      b.textContent = 'Registrarme →';
    }
  });
}