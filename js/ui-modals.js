/**
 * ui-modals.js
 * Renderiza el modal activo (this.ui.modal) según su tipo:
 * 'colaborador' (alta/edición), 'celda' (asignar/quitar turno de un día
 * puntual) o 'confirm' (confirmaciones destructivas genéricas).
 */

Object.assign(App.prototype, {
  renderModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const modal = this.ui.modal;
    if (!modal) {
      root.innerHTML = '';
      return;
    }

    let inner = '';
    if (modal.tipo === 'colaborador') inner = this._htmlModalColaborador(modal);
    else if (modal.tipo === 'celda') inner = this._htmlModalCelda(modal);
    else if (modal.tipo === 'confirm') inner = this._htmlModalConfirm(modal);

    root.innerHTML = `
      <div class="modal-overlay" onclick="app.cerrarModal()">
        <div class="modal" onclick="event.stopPropagation()">${inner}</div>
      </div>`;
  },

  abrirConfirm({ titulo, mensaje, textoConfirmar = 'Confirmar', peligro = false, onConfirm }) {
    this.ui.modal = { tipo: 'confirm', titulo, mensaje, textoConfirmar, peligro, onConfirm };
    this.renderModal();
  },

  confirmarModal() {
    const cb = this.ui.modal?.onConfirm;
    this.ui.modal = null;
    this.renderModal();
    if (cb) cb();
  },

  /* ---------------- Modal: colaborador ---------------- */

  _htmlModalColaborador(modal) {
    const b = modal.borrador;
    return `
      <div class="modal__title">${modal.id ? 'Editar colaborador' : 'Nuevo colaborador'}</div>
      <div class="field">
        <label class="field__label">Nombre</label>
        <input class="input" id="modal-col-nombre" value="${this._esc(b.nombre)}" placeholder="Ej. Ana Torres" autofocus>
      </div>
      <div class="field">
        <label class="field__label">Turnos por semana (objetivo)</label>
        <div class="number-stepper" style="width:100px;">
          <button type="button" onclick="document.getElementById('modal-col-objetivo').stepDown(); document.getElementById('modal-col-objetivo').dispatchEvent(new Event('change'))">−</button>
          <input type="number" id="modal-col-objetivo" min="0" max="14" value="${b.turnosObjetivo}">
          <button type="button" onclick="document.getElementById('modal-col-objetivo').stepUp(); document.getElementById('modal-col-objetivo').dispatchEvent(new Event('change'))">+</button>
        </div>
        <span class="text-muted" style="font-size:11px;">Por defecto 4. Lo que exceda este número se marca como tiempo extra.</span>
      </div>
      <div class="field">
        <label class="field__label">Rotación mensual de turno</label>
        <select class="select" id="modal-col-turno">
          <option value="" ${!b.turnoPreferido ? 'selected' : ''}>Sin preferencia</option>
          <option value="${TURNO.DIURNO}" ${b.turnoPreferido === TURNO.DIURNO ? 'selected' : ''}>☀ Este mes en turno diurno</option>
          <option value="${TURNO.NOCTURNO}" ${b.turnoPreferido === TURNO.NOCTURNO ? 'selected' : ''}>☾ Este mes en turno nocturno</option>
        </select>
        <span class="text-muted" style="font-size:11px;">El generador automático prioriza este turno para el colaborador durante el mes.</span>
      </div>
      ${modal.id ? `
        <div class="checkbox-row">
          <input type="checkbox" id="modal-col-activo" ${this.colaboradorPorId(modal.id)?.activo ? 'checked' : ''} onchange="app.toggleActivoColaboradorModal()">
          <label for="modal-col-activo">Colaborador activo (disponible para el rol)</label>
        </div>` : ''}
      <div class="modal__actions">
        <button class="btn btn-secondary" onclick="app.cerrarModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="app.guardarColaboradorModal()">Guardar</button>
      </div>`;
  },

  /* ---------------- Modal: celda (asignación puntual) ---------------- */

  abrirModalCelda(colaboradorId, fecha) {
    const colaborador = this.colaboradorPorId(colaboradorId);
    if (!colaborador || !colaborador.activo) return;
    this.ui.modal = { tipo: 'celda', colaboradorId, fecha };
    this.renderModal();
  },

  _htmlModalCelda(modal) {
    const { colaboradorId, fecha } = modal;
    const colaborador = this.colaboradorPorId(colaboradorId);
    const validator = new RuleValidator(this.semana, this.fechas);
    const turnoActual = this._turnoAsignadoDeColaborador(colaboradorId, fecha);
    const diaActivo = this.semana.turnosActivos[fecha][TURNO.DIURNO];
    const nocheActivo = this.semana.turnosActivos[fecha][TURNO.NOCTURNO];
    const pidioDescanso = this.semana.descansos[colaboradorId]?.includes(fecha);

    const botonPara = (turno, activo, label, icon) => {
      if (!activo) return '';
      if (turnoActual === turno) return `<div class="pill ${turno === TURNO.NOCTURNO ? 'pill-noche' : 'pill-dia'}" style="padding:6px 10px;font-size:12px;">${icon} Ya asignado a ${label}</div>`;
      const chequeo = validator.validarAsignacion(colaboradorId, fecha, turno);
      if (chequeo.valido) {
        return `<button class="btn btn-secondary btn-block" onclick="app.asignarCelda('${turno}')">${icon} Asignar turno ${label}</button>`;
      }
      const esSoloDescanso = chequeo.motivo.includes('descanso');
      return `
        <button class="btn btn-secondary btn-block" disabled title="${chequeo.motivo}">${icon} ${chequeo.motivo}</button>
        ${esSoloDescanso ? `<button class="btn btn-ghost btn-block btn-sm" onclick="app.asignarCelda('${turno}', true)">Asignar de todos modos (quedará como tiempo extra si aplica)</button>` : ''}`;
    };

    return `
      <div class="modal__title">${this._esc(colaborador.nombre)}</div>
      <div class="text-muted" style="font-size:12.5px;margin-top:-8px;">${this._diaLabelDeFecha(fecha)}${pidioDescanso ? ' · solicitó descanso este día' : ''}</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${botonPara(TURNO.DIURNO, diaActivo, 'día', '☀')}
        ${botonPara(TURNO.NOCTURNO, nocheActivo, 'noche', '☾')}
        ${!diaActivo && !nocheActivo ? `<div class="panel__hint">Este día no tiene turnos habilitados en la configuración de la semana.</div>` : ''}
      </div>
      ${turnoActual ? `<button class="btn btn-danger btn-block" onclick="app.quitarCelda()">Quitar turno asignado</button>` : ''}
      <div class="modal__actions">
        <button class="btn btn-secondary" onclick="app.cerrarModal()">Cerrar</button>
      </div>`;
  },

  asignarCelda(turno, forzar = false) {
    const { colaboradorId, fecha } = this.ui.modal;
    const resultado = this.scheduler.asignarManual(this.colaboradores, this.semana, colaboradorId, fecha, turno, { forzar });
    if (!resultado.ok) {
      this.toast(resultado.motivo, 'danger');
      return;
    }
    this.semana = resultado.semana;
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.guardarEstado();
    this.cerrarModal();
    this.render();
    this.toast('Turno asignado.', 'success');
  },

  quitarCelda() {
    const { colaboradorId, fecha } = this.ui.modal;
    const turno = this._turnoAsignadoDeColaborador(colaboradorId, fecha);
    if (!turno) return;
    this.semana = this.scheduler.quitarAsignacion(this.colaboradores, this.semana, colaboradorId, fecha, turno);
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.guardarEstado();
    this.cerrarModal();
    this.render();
    this.toast('Turno liberado.', 'success');
  },

  /* ---------------- Modal: confirmación genérica ---------------- */

  _htmlModalConfirm(modal) {
    return `
      <div class="modal__title">${this._esc(modal.titulo)}</div>
      <div style="font-size:13px;color:var(--color-text-muted);line-height:1.5;">${this._esc(modal.mensaje)}</div>
      <div class="modal__actions">
        <button class="btn btn-secondary" onclick="app.cerrarModal()">Cancelar</button>
        <button class="btn ${modal.peligro ? 'btn-danger' : 'btn-primary'}" onclick="app.confirmarModal()">${this._esc(modal.textoConfirmar)}</button>
      </div>`;
  },
});
