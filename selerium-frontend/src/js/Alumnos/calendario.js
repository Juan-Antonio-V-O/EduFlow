const filters = document.querySelectorAll("[data-filter]");
    const events = document.querySelectorAll("[data-type]");

    filters.forEach(button => {
      button.addEventListener("click", () => {
        filters.forEach(item => {
          const active = item === button;
          item.classList.toggle("active", active);
          item.setAttribute("aria-pressed", String(active));
        });

        events.forEach(event => {
          const visible =
            button.dataset.filter === "all" ||
            event.dataset.type === button.dataset.filter;

          event.style.display = visible ? "" : "none";
        });
      });
    });

    const addReminder = document.getElementById("add-reminder");

    if (addReminder) {
      addReminder.addEventListener("click", () => {
        const mensaje =
          "La creación de recordatorios todavía no está conectada. Estará disponible en una próxima actualización.";

        if (window.SeleriumUI) {
          window.SeleriumUI.toast(mensaje, { type: "info" });
        } else {
          alert(mensaje);
        }
      });
    }