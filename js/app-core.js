/**
 * app-core.js
 * Controlador principal de la aplicación (estado + orquestación).
 * Los métodos de renderizado de cada sección viven en ui-*.js y se agregan
 * a App.prototype para mantener cada archivo enfocado en una responsabilidad,
 * sin necesitar módulos ES (para funcionar también abriendo index.html directo).
 */

class App {
  constructor() {
    this.storage = new StorageService();
    this.scheduler = new SchedulerService();

    this.colaboradores = this.storage.obtenerColaboradores();
    const semanaGuardadaId = this.storage.obtenerSemanaActualId() || obtenerLunes();
    this.cargarSemana(semanaGuardadaId);

    this.ui = {
      panelesColapsados: {},
      modal: null, // { tipo, ... }
      colaboradorSeleccionadoDescanso: this.colaboradores[0]?.id || null,
    };

    this._toastId = 0;
  }

  /* ---------------- Semana / persistencia ---------------- */

  cargarSemana(fechaInicioISO) {
    const lunes = obtenerLunes(fechaInicioISO);
    let semana = this.storage.obtenerSemana(lunes);
    if (!semana) {
      semana = crearSemana(lunes);
      this.storage.guardarSemana(lunes, semana);
    }
    this.semana = semana;
    this.fechas = obtenerFechasSemana(lunes);
  }

  guardarEstado() {
    this.storage.guardarColaboradores(this.colaboradores);
    this.storage.guardarSemana(this.semana.fechaInicio, this.semana);
  }

  cambiarSemana(offsetSemanas) {
    const nuevaFecha = sumarDias(this.semana.fechaInicio, offsetSemanas * 7);
    this.cargarSemana(nuevaFecha);
    this.render();
  }

  irASemanaActual() {
    this.cargarSemana(obtenerLunes());
    this.render();
  }

  /* ---------------- Helpers derivados ---------------- */

  colaboradorPorId(id) {
    return this.colaboradores.find((c) => c.id === id);
  }

  colaboradoresActivos() {
    return this.colaboradores.filter((c) => c.activo);
  }

  totalTurnosActivosSemana() {
    let n = 0;
    this.fechas.forEach((f) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
        if (this.semana.turnosActivos[f]?.[t]) n++;
      });
    });
    return n;
  }

  totalCoberturaRequerida() {
    let n = 0;
    this.fechas.forEach((f) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
        if (this.semana.turnosActivos[f]?.[t]) n += this.semana.cobertura[f]?.[t] ?? 1;
      });
    });
    return n;
  }

  totalAsignados() {
    let n = 0;
    this.fechas.forEach((f) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
        n += this.semana.asignaciones[f]?.[t]?.length || 0;
      });
    });
    return n;
  }

  totalExtras() {
    return this.semana.extras?.length || 0;
  }

  turnosAsignadosDe(colaboradorId) {
    let n = 0;
    this.fechas.forEach((f) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
        if (this.semana.asignaciones[f]?.[t]?.includes(colaboradorId)) n++;
      });
    });
    return n;
  }

  inicialesDe(nombre) {
    return nombre
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }

  /* ---------------- Render orquestador ---------------- */

  render() {
    this.renderSidebarEquipo();
    this.renderConfigTurnos();
    this.renderCoberturaRequerida();
    this.renderDescansos();
    this.renderFaltantes();
    this.renderTopbar();
    this.renderSummary();
    this.renderBoard();
    this.renderModal();
  }

  /* ---------------- Panel colapsable genérico ---------------- */

  togglePanel(panelId) {
    this.ui.panelesColapsados[panelId] = !this.ui.panelesColapsados[panelId];
    const el = document.getElementById(panelId);
    if (el) el.classList.toggle('is-collapsed', !!this.ui.panelesColapsados[panelId]);
  }

  /* ---------------- Toasts ---------------- */

  toast(mensaje, tipo = 'info') {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const id = `toast_${this._toastId++}`;
    const div = document.createElement('div');
    div.className = `toast${tipo === 'danger' ? ' danger' : ''}${tipo === 'success' ? ' success' : ''}`;
    div.id = id;
    div.textContent = mensaje;
    stack.appendChild(div);
    setTimeout(() => {
      div.style.transition = 'opacity 0.2s ease';
      div.style.opacity = '0';
      setTimeout(() => div.remove(), 220);
    }, 2600);
  }

  /* ---------------- Import / export / reset ---------------- */

  exportarDatos() {
    const json = this.storage.exportarJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rol-enfermeria-${this.semana.fechaInicio}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast('Datos exportados.', 'success');
  }

  importarDatos(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        this.storage.importarJSON(e.target.result);
        this.colaboradores = this.storage.obtenerColaboradores();
        this.cargarSemana(this.storage.obtenerSemanaActualId() || obtenerLunes());
        this.render();
        this.toast('Datos importados correctamente.', 'success');
      } catch (err) {
        console.error(err);
        this.toast('El archivo no es válido.', 'danger');
      }
    };
    reader.readAsText(file);
  }

  reiniciarSemana() {
    this.abrirConfirm({
      titulo: 'Reiniciar semana',
      mensaje: 'Esto borrará todas las asignaciones, faltantes y horas extra de la semana visible (no afecta al equipo ni a otras semanas). ¿Continuar?',
      textoConfirmar: 'Reiniciar',
      peligro: true,
      onConfirm: () => {
        this.semana = crearSemana(this.semana.fechaInicio);
        this.guardarEstado();
        this.render();
        this.toast('Semana reiniciada.', 'success');
      },
    });
  }
}
