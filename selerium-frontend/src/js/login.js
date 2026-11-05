// selerium-frontend/src/js/login.js

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  const identifierInput = document.getElementById("identifier") || document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("toggle-password");
  const statusText = document.getElementById("status");
  const schoolLoginBtn = document.getElementById("school-login");

  // 1. Mostrar / Ocultar Contraseña
  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener("click", () => {
      const isPassword = passwordInput.type === "password";
      passwordInput.type = isPassword ? "text" : "password";
      toggleBtn.setAttribute("aria-label", isPassword ? "Ocultar contraseña" : "Mostrar contraseña");
      // Cambia el ícono SVG de forma limpia
      if (isPassword) {
        toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#eye"/></svg>';
      } else {
        toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#eye-off"/></svg>';
      }
    });
  }

  // 2. Envío del Formulario al Backend Real
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const identifier = identifierInput ? identifierInput.value.trim() : "";
      const password = passwordInput ? passwordInput.value : "";

      if (!identifier || !password) {
        showStatus("Por favor completa todos los campos requeridos.", true);
        return;
      }

      // Feedback visual de carga
      showStatus("Verificando credenciales con Selerium...", false);

      const submitBtn = loginForm.querySelector("button[type=\"submit\"]");
      if (submitBtn) submitBtn.disabled = true;

      try {
        const response = await fetch("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ identifier, password })
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Credenciales incorrectas.");
        }

        // Caso A: Primer inicio de sesión (Requiere cambio de contraseña)
        if (result.requiresActivation) {
          showStatus("⚠️ Primer inicio de sesión. Redirigiendo para activar tu cuenta...", false);
          if (result.data?.userId) {
            sessionStorage.setItem("activationUserId", result.data.userId);
            sessionStorage.setItem("activationEmail", result.data.email || "");
          }
          setTimeout(() => {
            window.location.href = "./Templates/registro.html";
          }, 1000);
          return;
        }

        // Caso B: Inicio de sesión exitoso
        showStatus("✅ ¡Acceso correcto! Entrando al campus...", false);

        if (result.data?.user) {
          sessionStorage.setItem("user", JSON.stringify(result.data.user));
        }

        // Redirigir a la vista principal
        setTimeout(() => {
          window.location.href = "./Templates/Alumnos/inicio.html";
        }, 800);

      } catch (err) {
        showStatus(err.message || "Error al conectar con el servidor.", true);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // 3. Botón de Google Workspace
  if (schoolLoginBtn) {
    schoolLoginBtn.addEventListener("click", () => {
      showStatus("La autenticación con Google Workspace estará disponible próximamente.", false);
    });
  }

  function showStatus(message, isError) {
    if (!statusText) return;
    statusText.textContent = message;
    statusText.className = isError ? "status error" : "status";
  }
});

// Lógica para las Ventanas Flotantes (Modales) en el Login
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

modals.forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });
});