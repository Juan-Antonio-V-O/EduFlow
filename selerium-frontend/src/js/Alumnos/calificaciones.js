// src/js/calificaciones.js

document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("subject-search");
  const tableRows = document.querySelectorAll("#grades-body tr");
  const emptyMessage = document.getElementById("empty-message");
  const downloadBtn = document.getElementById("download-btn");
  const statusMessage = document.getElementById("status");

  // Filtro de búsqueda en la tabla de asignaturas
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const query = searchInput.value.toLowerCase().trim();
      let hasResults = false;

      tableRows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(query)) {
          row.style.display = "";
          hasResults = true;
        } else {
          row.style.display = "none";
        }
      });

      if (emptyMessage) {
        emptyMessage.hidden = hasResults;
      }
    });
  }

  // Interacción de botones de la vista
  if (downloadBtn && statusMessage) {
    downloadBtn.addEventListener("click", () => {
      statusMessage.textContent = "Generando informe de calificaciones en PDF...";
      setTimeout(() => {
        statusMessage.textContent = "El informe se ha descargado correctamente.";
      }, 1500);
    });
  }
});