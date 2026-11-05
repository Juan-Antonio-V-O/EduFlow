// src/js/tareas.js

document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("delivery-file");
  const status = document.getElementById("status");
  const deliverBtn = document.getElementById("deliver");

  if (input) {
    input.addEventListener("change", () => {
      const file = input.files[0];
      status.textContent = "";

      if (!file) return;

      if (!file.name.toLowerCase().endsWith(".pdf")) {
        status.textContent = "Selecciona un documento PDF.";
        input.value = "";
        return;
      }

      if (file.size > 20 * 1024 * 1024) {
        status.textContent = "El archivo supera el límite de 20 MB.";
        input.value = "";
        return;
      }

      status.textContent = "Archivo seleccionado: " + file.name + ". Todavía no se ha enviado.";
    });
  }

  if (deliverBtn) {
    deliverBtn.addEventListener("click", () => {
      status.textContent = input && input.files.length
        ? "Demostración: la entrega necesita conectarse al servidor del colegio. No se ha enviado el archivo."
        : "Selecciona primero un archivo PDF.";
    });
  }
});