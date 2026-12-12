/**
 * ui-board.js
 * Renderiza la barra superior (selector de semana), las tarjetas de resumen,
 * el panel de cobertura pendiente (faltantes) y el tablero visual del rol.
 */

Object.assign(App.prototype, {
  /* ---------------- Topbar ---------------- */

  renderTopbar() {
    const inicio = this.fechas[0];
    const fin = this.fechas[6];
    const label = document.getElementById('week-nav-label');
    const sub = document.getElementById('week-nav-sub');
    if (label) label.textContent = `${formatearFechaCorta(inicio)} — ${formatearFechaCorta(fin)}`;
    if (sub) sub.textContent = obtenerMesLabel(inicio).replace(/^\w/, (c) => c.toUpperCase());
  },

  /* ---------------- Resumen ---------------- */

  renderSummary() {
    const cont = document.getElementById('summary-strip');
    if (!cont) return;
    const requerido = this.totalCoberturaRequerida();
    const asignado = this.totalAsignados();
    const faltan = this.semana.faltantes?.reduce((s, f) => s + f.faltan, 0) || 0;
    const extras = this.totalExtras();
    const activos = this.colaboradoresActivos().length;

    cont.innerHTML = `
      <div class="summary-card ${faltan > 0 ? 'warn' : 'ok'}">
        <div class="summary-card__value">${asignado}/${requerido}</div>
        <div class="summary-card__label">Turnos cubiertos</div>
      </div>
      <div class="summary-card ${faltan > 0 ? 'warn' : 'ok'}">
        <div class="summary-card__value">${faltan}</div>
        <div class="summary-card__label">Turnos sin cubrir</div>
      </div>
      <div class="summary-card ${extras > 0 ? 'warn' : ''}">
        <div class="summary-card__value">${extras}</div>
        <div class="summary-card__label">Turnos de tiempo extra</div>
      </div>
      <div class="summary-card">
        <div class="summary-card__value">${activos}</div>
        <div class="summary-card__label">Colaboradores activos</div>
      </div>`;
  },

  /* ---------------- Cobertura pendiente / faltantes (requerimiento 5) ---------------- */

  renderFaltantes() {
    const cont = document.getElementById('lista-faltantes');
    const badge = document.getElementById('badge-faltantes');
    if (!cont) return;

    const faltantes = this.semana.faltantes || [];
    if (badge) {
      badge.textContent = faltantes.length;
      badge.style.display = faltantes.length ? '' : 'none';
    }

    if (faltantes.length === 0) {
      cont.innerHTML = `<div class="empty-state">Sin turnos pendientes por cubrir. ✓</div>`;
      return;
    }

    cont.innerHTML = faltantes
      .map((f, idx) => {
        const validator = new RuleValidator(this.semana, this.fechas);
        const elegibles = this.colaboradoresActivos().filter((c) => validator.validarAsignacion(c.id, f.fecha, f.turno).valido);
        const opciones = elegibles.length
          ? elegibles.map((c) => `<option value="${c.id}">${this._esc(c.nombre)}</option>`).join('')
          : `<option value="">Nadie disponible sin forzar</option>`;
        const conDescanso = this.colaboradoresActivos().filter(
          (c) => !elegibles.includes(c) && this.semana.descansos[c.id]?.includes(f.fecha) && !validator.colaboradorOcupadoEseDia(c.id, f.fecha) && !validator.violaDescansoEntreTurnos(c.id, f.fecha, f.turno)
        );

        return `
          <div class="faltante-item">
            <div class="faltante-item__titulo">
              <span>${f.turno === TURNO.NOCTURNO ? '☾' : '☀'}</span>
              <span>${this._diaLabelDeFecha(f.fecha)} · ${f.turno === TURNO.NOCTURNO ? 'Noche' : 'Día'} · faltan ${f.faltan}</span>
            </div>
            <select class="select" id="faltante-select-${idx}">
              ${opciones}
              ${conDescanso.map((c) => `<option value="${c.id}" data-forzar="1">${this._esc(c.nombre)} (pidió descanso)</option>`).join('')}
            </select>
            <button class="btn btn-primary btn-sm btn-block" ${elegibles.length === 0 && conDescanso.length === 0 ? 'disabled' : ''}
              onclick="app.cubrirFaltante(${idx}, '${f.fecha}', '${f.turno}')">Asignar como cobertura</button>
          </div>`;
      })
      .join('');
  },

  cubrirFaltante(idx, fecha, turno) {
    const select = document.getElementById(`faltante-select-${idx}`);
    const colaboradorId = select.value;
    if (!colaboradorId) return;
    const forzar = select.selectedOptions[0]?.dataset.forzar === '1';
    const resultado = this.scheduler.asignarManual(this.colaboradores, this.semana, colaboradorId, fecha, turno, { forzar });
    if (!resultado.ok) {
      this.toast(resultado.motivo, 'danger');
      return;
    }
    this.semana = resultado.semana;
    this.semana.faltantes = this.scheduler.calcularFaltantes(this.semana);
    this.guardarEstado();
    this.render();
    this.toast('Turno cubierto. Se contabiliza como tiempo extra si supera el objetivo del colaborador.', 'success');
  },

  /* ---------------- Generar rol automático ---------------- */

  generarRolAutomatico() {
    if (this.colaboradoresActivos().length === 0) {
      this.toast('Agrega al menos un colaborador activo antes de generar el rol.', 'danger');
      return;
    }
    this.semana = this.scheduler.generarRol(this.colaboradores, this.semana);
    this.guardarEstado();
    this.render();
    const faltan = this.semana.faltantes?.reduce((s, f) => s + f.faltan, 0) || 0;
    if (faltan > 0) {
      this.toast(`Rol generado. Quedaron ${faltan} turno(s) sin cubrir: revisa "Cobertura pendiente".`, 'danger');
    } else {
      this.toast('Rol generado sin turnos pendientes.', 'success');
    }
  },

  /* ---------------- Tablero visual (requerimiento 2) ---------------- */

  _diaLabelDeFecha(fecha) {
    const idx = this.fechas.indexOf(fecha);
    return idx >= 0 ? `${DIAS_SEMANA[idx].label} ${formatearFechaCorta(fecha)}` : formatearFechaCorta(fecha);
  },

  _turnoAsignadoDeColaborador(colaboradorId, fecha) {
    if (this.semana.asignaciones[fecha][TURNO.DIURNO].includes(colaboradorId)) return TURNO.DIURNO;
    if (this.semana.asignaciones[fecha][TURNO.NOCTURNO].includes(colaboradorId)) return TURNO.NOCTURNO;
    return null;
  },

  renderBoard() {
    const wrap = document.getElementById('board-wrap');
    if (!wrap) return;

    const filas = [...this.colaboradores].sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre));

    if (filas.length === 0) {
      wrap.innerHTML = `<div class="empty-state" style="margin:24px;">Agrega colaboradores en el panel izquierdo para ver aquí el rol semanal.</div>`;
      return;
    }

    const hoyISO = formatearFechaISO(new Date());

    const thead = `
      <thead>
        <tr>
          <th class="col-nombre">Colaborador</th>
          ${this.fechas
            .map((f, i) => `
            <th class="${f === hoyISO ? 'is-today' : ''}">
              <div class="day-head ${f === hoyISO ? 'is-today' : ''}">
                <div class="day-head__dow">${DIAS_SEMANA[i].short}</div>
                <div class="day-head__date">${formatearFechaCorta(f)}</div>
              </div>
            </th>`)
            .join('')}
        </tr>
      </thead>`;

    const tbody = `
      <tbody>
        ${filas
          .map((c) => `
          <tr>
            <td class="col-nombre">
              <div class="row-colaborador">
                <div class="row-colaborador__avatar">${this.inicialesDe(c.nombre)}</div>
                <div class="row-colaborador__info">
                  <div class="row-colaborador__nombre">${this._esc(c.nombre)}${!c.activo ? ' (inactivo)' : ''}</div>
                  <div class="row-colaborador__meta">${this.turnosAsignadosDe(c.id)}/${c.turnosObjetivo} turnos</div>
                </div>
              </div>
            </td>
            ${this.fechas.map((f) => this._renderCelda(c, f)).join('')}
          </tr>`)
          .join('')}
      </tbody>`;

    const tfoot = `
      <tfoot>
        <tr>
          <td class="col-nombre">Cobertura del día</td>
          ${this.fechas
            .map((f) => {
              const reqDia = this.semana.turnosActivos[f][TURNO.DIURNO] ? this.semana.cobertura[f][TURNO.DIURNO] : 0;
              const asigDia = this.semana.asignaciones[f][TURNO.DIURNO].length;
              const reqNoche = this.semana.turnosActivos[f][TURNO.NOCTURNO] ? this.semana.cobertura[f][TURNO.NOCTURNO] : 0;
              const asigNoche = this.semana.asignaciones[f][TURNO.NOCTURNO].length;
              const okDia = asigDia >= reqDia;
              const okNoche = asigNoche >= reqNoche;
              return `<td>
                <span class="coverage-chip ${okDia ? 'ok' : 'falta'}">☀ ${asigDia}/${reqDia}</span><br>
                <span class="coverage-chip ${okNoche ? 'ok' : 'falta'}">☾ ${asigNoche}/${reqNoche}</span>
              </td>`;
            })
            .join('')}
        </tr>
      </tfoot>`;

    wrap.innerHTML = `<table class="board">${thead}${tbody}${tfoot}</table>`;
  },

  _renderCelda(colaborador, fecha) {
    const diaActivo = this.semana.turnosActivos[fecha][TURNO.DIURNO];
    const nocheActivo = this.semana.turnosActivos[fecha][TURNO.NOCTURNO];
    const turnoAsignado = this._turnoAsignadoDeColaborador(colaborador.id, fecha);
    const clickable = colaborador.activo;
    const onclick = clickable ? `onclick="app.abrirModalCelda('${colaborador.id}', '${fecha}')"` : '';

    if (!diaActivo && !nocheActivo) {
      return `<td><div class="shift-cell inhabilitado">Sin turno</div></td>`;
    }

    if (turnoAsignado) {
      const esExtra = this.scheduler.esExtra(this.semana, colaborador.id, fecha, turnoAsignado);
      const claseTurno = turnoAsignado === TURNO.NOCTURNO ? 'turno-noche' : 'turno-dia';
      return `<td>
        <div class="shift-cell ${claseTurno} ${esExtra ? 'es-extra' : ''}" ${onclick}>
          ${esExtra ? `<span class="shift-cell__extra-badge">EXTRA</span>` : ''}
          <span class="shift-cell__label">${turnoAsignado === TURNO.NOCTURNO ? 'Noche' : 'Día'}</span>
          <span class="shift-cell__hora">${HORARIOS_TURNO[turnoAsignado]}</span>
        </div>
      </td>`;
    }

    const pidioDescanso = this.semana.descansos[colaborador.id]?.includes(fecha);
    return `<td>
      <div class="shift-cell libre" ${onclick}>${pidioDescanso ? '🌙 Descanso' : '+ asignar'}</div>
    </td>`;
  },
});
