/**
 * ui-config-semana.js
 * Renderiza y gestiona: qué turnos de la semana se trabajan, cuántas
 * personas se requieren por turno, y los descansos solicitados.
 */

Object.assign(App.prototype, {
  /* ---------------- Turnos activos (requerimiento 3) ---------------- */

  renderConfigTurnos() {
    const cont = document.getElementById('grid-turnos-activos');
    if (!cont) return;

    const header = `<div class="col-head"></div>` + this.fechas.map((f, i) => `<div class="col-head">${DIAS_SEMANA[i].short}</div>`).join('');

    const filaDia = `<div class="row-head">☀ Día</div>` + this.fechas
      .map((f) => {
        const activo = this.semana.turnosActivos[f][TURNO.DIURNO];
        return `<button class="turno-toggle ${activo ? 'activo-dia' : ''}" title="${formatearFechaCorta(f)} · Turno diurno"
          onclick="app.toggleTurnoActivo('${f}', '${TURNO.DIURNO}')">${activo ? '☀' : ''}</button>`;
      })
      .join('');

    const filaNoche = `<div class="row-head">☾ Noche</div>` + this.fechas
      .map((f) => {
        const activo = this.semana.turnosActivos[f][TURNO.NOCTURNO];
        return `<button class="turno-toggle ${activo ? 'activo-noche' : ''}" title="${formatearFechaCorta(f)} · Turno nocturno"
          onclick="app.toggleTurnoActivo('${f}', '${TURNO.NOCTURNO}')">${activo ? '☾' : ''}</button>`;
      })
      .join('');

    cont.innerHTML = header + filaDia + filaNoche;

    const total = this.totalTurnosActivosSemana();
    const contador = document.getElementById('contador-turnos-activos');
    if (contador) contador.textContent = `${total} / 14 turnos seleccionados`;
  },

  toggleTurnoActivo(fecha, turno) {
    const estaActivo = this.semana.turnosActivos[fecha][turno];
    this.semana.turnosActivos[fecha][turno] = !estaActivo;
    if (estaActivo) {
      // Se desactivó: liberar asignaciones existentes de ese turno
      this.semana.asignaciones[fecha][turno] = [];
    }
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.semana.extras = this.scheduler._calcularExtras(this.colaboradores, this.semana, this.fechas);
    this.guardarEstado();
    this.render();
  },

  aplicarPresetTurnos(preset) {
    this.fechas.forEach((f, i) => {
      const esLaboral = i < 5; // lunes a viernes
      if (preset === 'todos') {
        this.semana.turnosActivos[f] = { [TURNO.DIURNO]: true, [TURNO.NOCTURNO]: true };
      } else if (preset === 'ninguno') {
        this.semana.turnosActivos[f] = { [TURNO.DIURNO]: false, [TURNO.NOCTURNO]: false };
        this.semana.asignaciones[f] = { [TURNO.DIURNO]: [], [TURNO.NOCTURNO]: [] };
      } else if (preset === 'solo-diurno') {
        this.semana.turnosActivos[f] = { [TURNO.DIURNO]: true, [TURNO.NOCTURNO]: false };
        this.semana.asignaciones[f][TURNO.NOCTURNO] = [];
      } else if (preset === 'solo-noche') {
        this.semana.turnosActivos[f] = { [TURNO.DIURNO]: false, [TURNO.NOCTURNO]: true };
        this.semana.asignaciones[f][TURNO.DIURNO] = [];
      }
    });
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.semana.extras = this.scheduler._calcularExtras(this.colaboradores, this.semana, this.fechas);
    this.guardarEstado();
    this.render();
  },

  /* ---------------- Cobertura requerida (requerimiento 4) ---------------- */

  renderCoberturaRequerida() {
    const cont = document.getElementById('lista-cobertura');
    if (!cont) return;

    cont.innerHTML = this.fechas
      .map((f, i) => {
        const diaActivo = this.semana.turnosActivos[f][TURNO.DIURNO];
        const nocheActivo = this.semana.turnosActivos[f][TURNO.NOCTURNO];
        return `
          <div class="cobertura-row">
            <div class="row-head">${DIAS_SEMANA[i].short} ${formatearFechaCorta(f)}</div>
            <div class="cobertura-mini dia" style="${diaActivo ? '' : 'opacity:.35'}">
              ☀
              <input type="number" min="0" max="20" value="${this.semana.cobertura[f][TURNO.DIURNO]}"
                ${diaActivo ? '' : 'disabled'}
                onchange="app.cambiarCobertura('${f}', '${TURNO.DIURNO}', this.value)">
            </div>
            <div class="cobertura-mini noche" style="${nocheActivo ? '' : 'opacity:.35'}">
              ☾
              <input type="number" min="0" max="20" value="${this.semana.cobertura[f][TURNO.NOCTURNO]}"
                ${nocheActivo ? '' : 'disabled'}
                onchange="app.cambiarCobertura('${f}', '${TURNO.NOCTURNO}', this.value)">
            </div>
          </div>`;
      })
      .join('');
  },

  cambiarCobertura(fecha, turno, valor) {
    const n = Math.max(0, parseInt(valor, 10) || 0);
    this.semana.cobertura[fecha][turno] = n;
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.guardarEstado();
    this.renderFaltantes();
    this.renderSummary();
    this.renderBoard();
  },

  /* ---------------- Descansos solicitados (requerimiento 3-b) ---------------- */

  _actualizarSelectColaboradorDescanso() {
    const sel = document.getElementById('select-colaborador-descanso');
    if (!sel) return;
    if (!this.colaboradores.find((c) => c.id === this.ui.colaboradorSeleccionadoDescanso)) {
      this.ui.colaboradorSeleccionadoDescanso = this.colaboradores[0]?.id || null;
    }
    sel.innerHTML = this.colaboradores.map((c) => `<option value="${c.id}" ${c.id === this.ui.colaboradorSeleccionadoDescanso ? 'selected' : ''}>${this._esc(c.nombre)}</option>`).join('')
      || `<option value="">Agrega un colaborador primero</option>`;
  },

  cambiarColaboradorDescanso(id) {
    this.ui.colaboradorSeleccionadoDescanso = id;
    this.renderDescansos();
  },

  renderDescansos() {
    const cont = document.getElementById('descanso-dias-grid');
    const tagsCont = document.getElementById('descanso-tags');
    if (!cont) return;

    const colaboradorId = this.ui.colaboradorSeleccionadoDescanso;
    if (!colaboradorId) {
      cont.innerHTML = '';
      if (tagsCont) tagsCont.innerHTML = `<span class="text-muted" style="font-size:11.5px;">Agrega colaboradores para gestionar descansos.</span>`;
      return;
    }

    const diasSolicitados = this.semana.descansos[colaboradorId] || [];

    cont.innerHTML = this.fechas
      .map((f, i) => {
        const marcado = diasSolicitados.includes(f);
        return `<button class="turno-toggle ${marcado ? 'activo-noche' : ''}" style="aspect-ratio:auto;height:30px;font-size:10px;"
          title="${DIAS_SEMANA[i].label} ${formatearFechaCorta(f)}"
          onclick="app.toggleDescanso('${colaboradorId}', '${f}')">${DIAS_SEMANA[i].short}</button>`;
      })
      .join('');

    if (tagsCont) {
      tagsCont.innerHTML = diasSolicitados.length
        ? diasSolicitados
            .map((f) => `<span class="descanso-tag">${formatearFechaCorta(f)}<button onclick="app.toggleDescanso('${colaboradorId}', '${f}')" title="Quitar">✕</button></span>`)
            .join('')
        : `<span class="text-muted" style="font-size:11.5px;">Sin días de descanso solicitados.</span>`;
    }
  },

  toggleDescanso(colaboradorId, fecha) {
    if (!this.semana.descansos[colaboradorId]) this.semana.descansos[colaboradorId] = [];
    const lista = this.semana.descansos[colaboradorId];
    const idx = lista.indexOf(fecha);
    if (idx >= 0) {
      lista.splice(idx, 1);
    } else {
      lista.push(fecha);
      // Si ya estaba asignado ese día, se libera automáticamente
      let liberado = false;
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((t) => {
        const arr = this.semana.asignaciones[fecha][t];
        if (arr.includes(colaboradorId)) {
          this.semana.asignaciones[fecha][t] = arr.filter((id) => id !== colaboradorId);
          liberado = true;
        }
      });
      if (liberado) this.toast('Se liberó el turno asignado ese día por el descanso solicitado.', 'info');
    }
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.semana.extras = this.scheduler._calcularExtras(this.colaboradores, this.semana, this.fechas);
    this.guardarEstado();
    this.render();
  },
});
