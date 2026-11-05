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