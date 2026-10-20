const searchInput = document.getElementById("search-input");
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (searchInput.value.trim() !== "") {
          alert(`Buscando: "${searchInput.value}" en la plataforma...`);
          searchInput.value = "";
        }
      }
    });

// Mostrar información del usuario autenticado si existe en sessionStorage
const userData = sessionStorage.getItem("user");
if (userData) {
  try {
    const user = JSON.parse(userData);
    const welcomeTitle = document.getElementById("welcome-title");
    if (welcomeTitle && user.name) {
      welcomeTitle.textContent = `Bienvenido(a), ${user.name} 👋`;
    }
  } catch (e) {
    console.error("Error al leer sesión:", e);
  }
}
