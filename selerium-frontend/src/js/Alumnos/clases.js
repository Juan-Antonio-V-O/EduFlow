// src/js/clases.js

let view = "all";
const cards = [...document.querySelectorAll("[data-course]")];
const tabs = [...document.querySelectorAll("[data-view]")];
const status = document.getElementById("favorites-status");

function refresh() {
  let visible = 0;

  cards.forEach(card => {
    const favorite = card.querySelector(".bookmark")
      .getAttribute("aria-pressed") === "true";

    card.hidden = view === "favorites" && !favorite;
    if (!card.hidden) visible++;
  });

  if (status) {
    status.textContent = view === "favorites" && visible === 0
      ? "Todavía no tienes favoritas. Marca una estrella en Todas las clases."
      : "Las favoritas de esta demostración se conservan solo mientras esta página permanece abierta.";
  }
}

document.querySelectorAll(".bookmark").forEach(button => {
  button.addEventListener("click", () => {
    const favorite = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(favorite));
    button.textContent = favorite ? "★" : "☆";
    refresh();
  });
});

tabs.forEach(button => {
  button.addEventListener("click", () => {
    view = button.dataset.view;
    tabs.forEach(tab => {
      const active = tab === button;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    refresh();
  });
});