// src/js/comunicacion.js

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("message-form");
  const input = document.getElementById("message-input");
  const messages = document.getElementById("messages");
  const status = document.getElementById("status");
  const newQueryBtn = document.getElementById("new-query");
  const requestTutoringBtn = document.getElementById("request-tutoring");
  const contactSearch = document.getElementById("contact-search");

  // Envío del formulario de chat
  if (form) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) {
        status.textContent = "Escribe un mensaje antes de continuar.";
        return;
      }

      const article = document.createElement("article");
      article.className = "message mine";
      article.setAttribute("aria-label", "Borrador local de Sofía");

      const bubble = document.createElement("div");
      bubble.className = "bubble";
      bubble.textContent = text; // Seguro contra ataques XSS

      const state = document.createElement("span");
      state.className = "message-state";
      state.textContent = "Solo en esta demostración · No enviado";

      article.append(bubble, state);
      messages.appendChild(article);
      messages.scrollTop = messages.scrollHeight;

      input.value = "";
      status.textContent = "El mensaje se añadió únicamente a esta vista. No se ha enviado ni guardado.";
      input.focus();
    });
  }

  // Evento botón Nueva Consulta
  if (newQueryBtn) {
    newQueryBtn.addEventListener("click", () => {
      status.textContent = "La creación de nuevas consultas todavía no está conectada. Puedes probar el redactor de esta conversación.";
      input.focus();
    });
  }

  // Evento botón Solicitar Tutoría
  if (requestTutoringBtn) {
    requestTutoringBtn.addEventListener("click", () => {
      status.textContent = "La solicitud de tutoría necesita conectarse al sistema del colegio. No se ha enviado ninguna solicitud.";
      input.focus();
    });
  }

  // Búsqueda interactiva de contactos/profesores
  if (contactSearch) {
    contactSearch.addEventListener("input", event => {
      const query = event.target.value.toLocaleLowerCase("es").trim();

      document.querySelectorAll(".contact").forEach(contact => {
        const text = contact.textContent.toLocaleLowerCase("es");
        contact.style.display = text.includes(query) ? "" : "none";
      });
    });
  }
});