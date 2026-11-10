// src/js/registro.js

document.addEventListener('DOMContentLoaded', () => {
  const p = document.getElementById('pass');
  const b = document.getElementById('btn');
  const emailInput = document.querySelector('input[type="email"]');
  const form = document.getElementById('f');
  const toggleBtn = document.getElementById('toggle-password');

  // Precargar el correo si viene guardado en sessionStorage
  const savedEmail = sessionStorage.getItem('activationEmail');
  if (emailInput && savedEmail) {
    emailInput.value = savedEmail;
    emailInput.disabled = true;
  }

  // Lógica para Mostrar / Ocultar Contraseña con el ojito limpio
  if (toggleBtn && p) {
    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const isPassword = p.type === 'password';
      
      p.type = isPassword ? 'text' : 'password';
      toggleBtn.setAttribute('aria-label', isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');
      
      if (isPassword) {
        toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#eye"/></svg>';
      } else {
        toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#eye-off"/></svg>';
      }
    });
  }

  // Validación de reglas de la contraseña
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
      if (b) b.disabled = !all;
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
        // Mismo criterio que src/services/api.js: funciona en localhost y en LAN.
        const hostActual = window.location.hostname || 'localhost';
        const apiBaseUrl = (window.SELERIUM_API_URL || `http://${hostActual}:3000`).replace(/\/+$/, '');
        const response = await fetch(`${apiBaseUrl}/api/auth/activate`, {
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
});

// Lógica para las Ventanas Flotantes (Modales)
const openModalLinks = document.querySelectorAll('.open-modal');
const modals = document.querySelectorAll('.modal-overlay');
const closeButtons = document.querySelectorAll('.modal-close, .close-btn');

openModalLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const targetId = link.getAttribute('data-target');
    const modal = document.getElementById(targetId);
    if (modal) modal.style.display = 'flex';
  });
});

closeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    modals.forEach(modal => modal.style.display = 'none');
  });
});

// Cerrar haciendo clic fuera de la caja blanca
modals.forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });
});