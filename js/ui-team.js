/**
 * ui-team.js
 * Renderiza y gestiona la sección "Equipo" del panel de control:
 * alta, edición, baja y activación/desactivación de colaboradores.
 */

Object.assign(App.prototype, {
  renderSidebarEquipo() {
    const cont = document.getElementById('lista-equipo');
    if (!cont) return;

    if (this.colaboradores.length === 0) {
      cont.innerHTML = `<div class="empty-state">Aún no hay colaboradores.<br>Agrega el primero con el botón de abajo.</div>`;
    } else {
      cont.innerHTML = this.colaboradores
        .map((c) => {
          const asignados = this.turnosAsignadosDe(c.id);
          const objetivo = c.turnosObjetivo;
          const extra = Math.max(0, asignados - objetivo);
          const pillTurno = c.turnoPreferido
            ? `<span class="pill ${c.turnoPreferido === TURNO.NOCTURNO ? 'pill-noche' : 'pill-dia'}">${c.turnoPreferido === TURNO.NOCTURNO ? '☾ noche' : '☀ día'}</span>`
            : `<span class="pill pill-neutral">sin rotación</span>`;
          return `
            <div class="colaborador-card ${c.activo ? '' : 'colaborador-card--inactivo'}">
              <div class="colaborador-card__avatar">${this.inicialesDe(c.nombre)}</div>
              <div class="colaborador-card__body">
                <div class="colaborador-card__nombre">${this._esc(c.nombre)}</div>
                <div class="colaborador-card__meta">
                  <span>${asignados}/${objetivo} turnos</span>
                  ${extra > 0 ? `<span class="pill pill-extra">+${extra} extra</span>` : ''}
                  ${pillTurno}
                  ${!c.activo ? `<span class="pill pill-inactivo">inactivo</span>` : ''}
                </div>
              </div>
              <button class="icon-btn" title="Editar" onclick="app.abrirModalColaborador('${c.id}')">✎</button>
              <button class="icon-btn" title="Eliminar" onclick="app.confirmarEliminarColaborador('${c.id}')">✕</button>
            </div>`;
        })
        .join('');
    }

    // refrescar selects que dependen del equipo
    this._actualizarSelectColaboradorDescanso();
  },

  abrirModalColaborador(id = null) {
    const colaborador = id ? this.colaboradorPorId(id) : null;
    this.ui.modal = { tipo: 'colaborador', id, borrador: colaborador ? { ...colaborador } : { nombre: '', turnosObjetivo: TURNOS_OBJETIVO_DEFAULT, turnoPreferido: null, activo: true } };
    this.renderModal();
  },

  cerrarModal() {
    this.ui.modal = null;
    this.renderModal();
  },

  guardarColaboradorModal() {
    const modal = this.ui.modal;
    if (!modal || modal.tipo !== 'colaborador') return;
    const nombre = document.getElementById('modal-col-nombre').value.trim();
    const turnosObjetivo = Math.max(0, parseInt(document.getElementById('modal-col-objetivo').value, 10) || 0);
    const turnoPreferido = document.getElementById('modal-col-turno').value || null;

    if (!nombre) {
      this.toast('Escribe un nombre para el colaborador.', 'danger');
      return;
    }

    if (modal.id) {
      const c = this.colaboradorPorId(modal.id);
      Object.assign(c, { nombre, turnosObjetivo, turnoPreferido });
    } else {
      this.colaboradores.push(crearColaborador({ nombre, turnosObjetivo, turnoPreferido }));
    }
    this.guardarEstado();
    this.cerrarModal();
    this.render();
    this.toast(modal.id ? 'Colaborador actualizado.' : 'Colaborador agregado.', 'success');
  },

  toggleActivoColaboradorModal() {
    const modal = this.ui.modal;
    if (!modal || !modal.id) return;
    const c = this.colaboradorPorId(modal.id);
    c.activo = !c.activo;
    this.guardarEstado();
    this.render();
  },

  confirmarEliminarColaborador(id) {
    const c = this.colaboradorPorId(id);
    if (!c) return;
    this.abrirConfirm({
      titulo: 'Eliminar colaborador',
      mensaje: `¿Eliminar a "${c.nombre}" del equipo? Se quitará de todos sus turnos asignados en esta semana.`,
      textoConfirmar: 'Eliminar',
      peligro: true,
      onConfirm: () => {
        this.colaboradores = this.colaboradores.filter((x) => x.id !== id);
        this.fechas.forEach((f) => {
          [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
            this.semana.asignaciones[f][t] = this.semana.asignaciones[f][t].filter((cid) => cid !== id);
          });
        });
        delete this.semana.descansos[id];
        this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
        this.semana.extras = this.scheduler._calcularExtras(this.colaboradores, this.semana, this.fechas);
        this.guardarEstado();
        this.render();
        this.toast('Colaborador eliminado.', 'success');
      },
    });
  },

  _esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },
});
