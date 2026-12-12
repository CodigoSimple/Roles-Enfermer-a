/**
 * app.js
 * Punto de entrada. Instancia el controlador y realiza el primer render
 * una vez el DOM está listo. Todos los manejadores de eventos de elementos
 * generados dinámicamente llaman a métodos de `window.app` (patrón simple
 * sin framework, pensado para poder abrir index.html directamente).
 */

document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
  window.app.render();
});
