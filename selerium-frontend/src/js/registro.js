// src/js/registro.js

document.addEventListener('DOMContentLoaded', () => {
  const p = document.getElementById('pass');
  const b = document.getElementById('btn');
  const emailInput = document.querySelector('input[type="email"]');
  const form = document.getElementById('f');
  const toggleBtn = document.getElementById('toggle-password');

  function avisar(mensaje, tipo) {
    if (window.SeleriumUI) {
      window.SeleriumUI.toast(mensaje, { type: tipo || 'info' });
    } else {
      alert(mensaje);
    }
  }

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
        avisar('No se encontró el identificador de usuario para activación. Inicia sesión nuevamente.', 'error');
        window.setTimeout(() => {
          window.location.href = '../index.html';
        }, 1100);
        return;
      }

      if (!newPassword) {
        avisar('Por favor ingresa tu nueva contraseña.', 'error');
        return;
      }

      if (window.SeleriumUI) {
        window.SeleriumUI.setButtonLoading(b, true, 'Activando cuenta…');
      } else {
        b.disabled = true;
        b.textContent = 'Activando cuenta...';
      }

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

        avisar(
          result.message || '¡Cuenta activada exitosamente! Ya puedes iniciar sesión con tu nueva contraseña.',
          'success'
        );
        sessionStorage.removeItem('activationUserId');
        sessionStorage.removeItem('activationEmail');

        window.setTimeout(() => {
          window.location.href = '../index.html';
        }, 1200);

      } catch (err) {
        avisar(err.message || 'Error de conexión con el servidor.', 'error');

        if (window.SeleriumUI) {
          window.SeleriumUI.setButtonLoading(b, false);
        } else {
          b.disabled = false;
          b.textContent = 'Registrarme →';
        }
      }
    });
  }
});

// Los modales de privacidad, términos y soporte se gestionan desde
// shared/ui.js: apertura, cierre con Escape, clic en el fondo, foco
// atrapado y bloqueo del scroll.