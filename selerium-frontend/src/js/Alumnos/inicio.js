const searchInput = document.getElementById("search-input");
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (searchInput.value.trim() !== "") {
          const mensaje = `La búsqueda global todavía no está conectada. Buscaste: "${searchInput.value.trim()}".`;

          if (window.SeleriumUI) {
            window.SeleriumUI.toast(mensaje, { type: "info" });
          } else {
            alert(mensaje);
          }

          searchInput.value = "";
        }
      }
    });

// Mostrar información del usuario autenticado si existe en sessionStorage
const userData = sessionStorage.getItem("user");
if (userData) {
  try {
    const user = JSON.parse(userData);
    const welcomeTitle = document.getElementById("page-title");
    if (welcomeTitle && user.name) {
      welcomeTitle.textContent = `Bienvenido(a), ${user.name} 👋`;
    }
  } catch (e) {
    console.error("Error al leer sesión:", e);
  }
}
