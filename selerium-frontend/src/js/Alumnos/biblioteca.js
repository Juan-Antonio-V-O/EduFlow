// src/js/biblioteca.js

const books = [...document.querySelectorAll(".book")];
const search = document.getElementById("resource-search");
const subject = document.getElementById("subject-filter");
const format = document.getElementById("format-filter");
const savedFilter = document.getElementById("saved-filter");
let onlySaved = false;

function normalize(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function filterBooks() {
  const query = normalize(search.value.trim());
  let visible = 0;

  books.forEach(book => {
    const saved = book.querySelector(".save").getAttribute("aria-pressed") === "true";
    const matches =
      normalize(book.textContent).includes(query) &&
      (subject.value === "all" || book.dataset.subject === subject.value) &&
      (format.value === "all" || book.dataset.format === format.value) &&
      (!onlySaved || saved);

    book.hidden = !matches;
    if (matches) visible++;
  });

  document.getElementById("empty").hidden = visible > 0;
}

document.querySelectorAll(".save").forEach(button => {
  button.addEventListener("click", () => {
    const saved = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(saved));
    button.textContent = saved ? "★" : "☆";

    const count = document.querySelectorAll('.save[aria-pressed="true"]').length;
    savedFilter.textContent = "Mis guardados · " + count;
    filterBooks();
  });
});

savedFilter.addEventListener("click", () => {
  onlySaved = !onlySaved;
  savedFilter.setAttribute("aria-pressed", String(onlySaved));
  filterBooks();
});

search.addEventListener("input", filterBooks);
subject.addEventListener("change", filterBooks);
format.addEventListener("change", filterBooks);

document.getElementById("continue-reading").addEventListener("click", () => {
  document.getElementById("status").textContent =
    "El lector todavía no está conectado. Añade el documento real de Voces de la Generación del 27.";
});