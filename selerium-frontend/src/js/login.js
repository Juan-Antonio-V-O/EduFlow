// selerium-frontend/src/js/login.js

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  const identifierInput = document.getElementById("identifier") || document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("toggle-password");
  const statusText = document.getElementById("status");
  const schoolLoginBtn = document.getElementById("school-login");
  const submitBtn = loginForm
    ? loginForm.querySelector('button[type="submit"]')
    : null;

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

      if (window.SeleriumUI) {
        window.SeleriumUI.setButtonLoading(submitBtn, true, "Entrando…");
      } else if (submitBtn) {
        submitBtn.disabled = true;
      }

      try {
        const result = await SeleriumAPI.post(
          "/api/auth/login",
          { identifier, password },
          { auth: false }
        );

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
        if (!result.token) {
          throw new Error("El servidor no devolvió un token de sesión.");
        }

        // Guarda token + usuario en un único lugar para todas las páginas.
        SeleriumSession.saveSession(result);

        const role = result.data?.user?.role;
        let destino = null;

        if (role === "student") {
          destino = "./Templates/Alumnos/inicio.html";
        } else if (role === "teacher") {
          destino = "./Templates/Profesores/inicio.html";
        }

        if (!destino) {
          SeleriumSession.clearSession();
          throw new Error("El usuario no tiene un rol válido para entrar al campus.");
        }

        showStatus("✅ ¡Acceso correcto! Entrando al campus...", false);

        // Redirigir a la vista principal según el rol.
        setTimeout(() => {
          window.location.href = destino;
        }, 800);

      } catch (err) {
        showStatus(err.message || "Error al conectar con el servidor.", true);

        if (window.SeleriumUI) {
          window.SeleriumUI.setButtonLoading(submitBtn, false);
        } else if (submitBtn) {
          submitBtn.disabled = false;
        }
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

  /**
   * La página puede volver desde la caché del navegador (bfcache) con el
   * botón bloqueado, el spinner de "Entrando…" y las credenciales escritas.
   * Al salir o restaurar la página dejamos el formulario limpio y usable.
   */
  function restablecerFormulario() {
    showStatus("", false);

    if (window.SeleriumUI) {
      window.SeleriumUI.setButtonLoading(submitBtn, false);
    } else if (submitBtn) {
      submitBtn.disabled = false;
    }

    if (identifierInput) identifierInput.value = "";
    if (passwordInput) {
      passwordInput.value = "";
      passwordInput.type = "password";
    }

    if (toggleBtn) {
      toggleBtn.setAttribute("aria-label", "Mostrar contraseña");
      toggleBtn.innerHTML =
        '<svg class="icon" aria-hidden="true"><use href="#eye-off"/></svg>';
    }
  }

  // pagehide deja una copia limpia antes de que el navegador la guarde.
  // pageshow cubre a quienes restauran el DOM sin ejecutar pagehide.
  window.addEventListener("pagehide", restablecerFormulario);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) restablecerFormulario();
  });
});

// Los modales de privacidad y soporte se gestionan desde shared/ui.js:
// apertura, cierre con Escape, clic en el fondo, foco atrapado y scroll bloqueado.