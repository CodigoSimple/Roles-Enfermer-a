/**
 * scheduler.js
 * Servicio de generación automática del rol semanal.
 * No toca el DOM ni el almacenamiento: recibe datos, retorna datos.
 */

class SchedulerService {
  /**
   * Genera (o regenera) las asignaciones de la semana respetando:
   * - turnos activos y cobertura requerida por día/turno
   * - descansos solicitados
   * - objetivo de turnos por colaborador (>objetivo = tiempo extra)
   * - rotación mensual (turnoPreferido)
   * - sin dos turnos el mismo día, sin turno diurno tras nocturno del día anterior
   * - preferencia por agrupar días consecutivos y respetar el tipo de turno
   *
   * @param {Array} colaboradores
   * @param {object} semana
   * @returns {object} semana actualizada (nueva referencia)
   */
  generarRol(colaboradores, semana) {
    const fechas = obtenerFechasSemana(semana.fechaInicio);
    const nueva = this._clonar(semana);

    // Reiniciar asignaciones y faltantes, conservar descansos y configuración
    fechas.forEach((f) => {
      nueva.asignaciones[f] = { [TURNO.DIURNO]: [], [TURNO.NOCTURNO]: [] };
    });
    const faltantes = [];
    const contador = {}; // colaboradorId -> turnos asignados hasta ahora

    const activos = colaboradores.filter((c) => c.activo);
    const validator = new RuleValidator(nueva, fechas);

    fechas.forEach((fecha) => {
      // Procesar nocturno primero: es el más restringido (rotación mensual, 1 persona)
      [TURNO.NOCTURNO, TURNO.DIURNO].forEach((turno) => {
        const activo = nueva.turnosActivos[fecha]?.[turno];
        if (!activo) return;
        const necesarios = nueva.cobertura[fecha]?.[turno] ?? (turno === TURNO.NOCTURNO ? 1 : 1);
        const yaAsignados = nueva.asignaciones[fecha][turno].length;
        const faltan = necesarios - yaAsignados;
        if (faltan <= 0) return;

        const candidatos = activos
          .filter((c) => validator.validarAsignacion(c.id, fecha, turno).valido)
          .map((c) => ({ colaborador: c, score: this._puntuar(c, fecha, turno, fechas, nueva, contador) }))
          .sort((a, b) => b.score - a.score);

        const elegidos = candidatos.slice(0, faltan);
        elegidos.forEach(({ colaborador }) => {
          nueva.asignaciones[fecha][turno].push(colaborador.id);
          contador[colaborador.id] = (contador[colaborador.id] || 0) + 1;
        });

        const siguenFaltando = faltan - elegidos.length;
        if (siguenFaltando > 0) {
          faltantes.push({ fecha, turno, faltan: siguenFaltando });
        }
      });
    });

    nueva.faltantes = faltantes;
    nueva.extras = this._calcularExtras(colaboradores, nueva, fechas);
    nueva.generado = true;
    return nueva;
  }

  /**
   * Asigna manualmente un colaborador a un turno (usado para cubrir faltantes
   * o para ajustes manuales). Valida reglas duras salvo que se indique lo contrario.
   */
  asignarManual(colaboradores, semana, colaboradorId, fecha, turno, { forzar = false } = {}) {
    const fechas = obtenerFechasSemana(semana.fechaInicio);
    const nueva = this._clonar(semana);
    const validator = new RuleValidator(nueva, fechas);
    const chequeo = validator.validarAsignacion(colaboradorId, fecha, turno, { permitirDescansoSolicitado: forzar });
    if (!chequeo.valido && !forzar) {
      return { ok: false, motivo: chequeo.motivo, semana };
    }
    if (!nueva.asignaciones[fecha][turno].includes(colaboradorId)) {
      nueva.asignaciones[fecha][turno].push(colaboradorId);
    }
    nueva.extras = this._calcularExtras(colaboradores, nueva, fechas);
    return { ok: true, semana: nueva };
  }

  quitarAsignacion(colaboradores, semana, colaboradorId, fecha, turno) {
    const fechas = obtenerFechasSemana(semana.fechaInicio);
    const nueva = this._clonar(semana);
    nueva.asignaciones[fecha][turno] = nueva.asignaciones[fecha][turno].filter((id) => id !== colaboradorId);
    nueva.extras = this._calcularExtras(colaboradores, nueva, fechas);
    return nueva;
  }

  /** Recalcula la lista de turnos faltantes según cobertura configurada vs asignada. */
  calcularFaltantes(semana) {
    const fechas = obtenerFechasSemana(semana.fechaInicio);
    const faltantes = [];
    fechas.forEach((fecha) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((turno) => {
        if (!semana.turnosActivos[fecha]?.[turno]) return;
        const necesarios = semana.cobertura[fecha]?.[turno] ?? 1;
        const asignados = semana.asignaciones[fecha][turno].length;
        if (asignados < necesarios) {
          faltantes.push({ fecha, turno, faltan: necesarios - asignados });
        }
      });
    });
    return faltantes;
  }

  /** Puntúa qué tan buen candidato es un colaborador para (fecha, turno). Mayor = mejor. */
  _puntuar(colaborador, fecha, turno, fechas, semana, contador) {
    let score = 0;
    const asignadosActuales = contador[colaborador.id] || 0;
    const objetivo = colaborador.turnosObjetivo;

    // Rotación mensual: respetar el turno preferido del colaborador este mes
    if (colaborador.turnoPreferido === TURNO.NOCTURNO) {
      score += turno === TURNO.NOCTURNO ? 50 : -15;
    } else if (colaborador.turnoPreferido === TURNO.DIURNO) {
      score += turno === TURNO.DIURNO ? 20 : -40;
    }

    // Continuidad: preferir a quien ya trabajó el día anterior (agrupar racha)
    const idx = fechas.indexOf(fecha);
    if (idx > 0) {
      const fechaAnt = fechas[idx - 1];
      const asigAnt = semana.asignaciones[fechaAnt];
      const trabajoAyer = asigAnt && (asigAnt[TURNO.DIURNO].includes(colaborador.id) || asigAnt[TURNO.NOCTURNO].includes(colaborador.id));
      if (trabajoAyer) score += 25;
    }
    // Mirar también el día siguiente ya planificado (por si se recalcula) para evitar huecos de 1 día
    if (idx < fechas.length - 1) {
      const fechaSig = fechas[idx + 1];
      const asigSig = semana.asignaciones[fechaSig];
      const trabajaManana = asigSig && (asigSig[TURNO.DIURNO].includes(colaborador.id) || asigSig[TURNO.NOCTURNO].includes(colaborador.id));
      if (trabajaManana) score += 15;
    }

    // Priorizar llegar al objetivo sin pasarse (evitar tiempo extra no solicitado)
    if (asignadosActuales < objetivo) {
      score += (objetivo - asignadosActuales) * 8;
    } else {
      score -= (asignadosActuales - objetivo + 1) * 20;
    }

    // Empate: leve preferencia por quien lleva menos turnos (equidad)
    score += (50 - asignadosActuales) * 0.1;

    return score;
  }

  /**
   * Determina qué asignaciones cuentan como tiempo extra: para cada colaborador,
   * las que exceden su `turnosObjetivo` (las últimas cronológicamente asignadas).
   */
  _calcularExtras(colaboradores, semana, fechas) {
    const porColaborador = {};
    fechas.forEach((fecha) => {
      [TURNO.DIURNO, TURNO.NOCTURNO].forEach((turno) => {
        (semana.asignaciones[fecha]?.[turno] || []).forEach((colaboradorId) => {
          if (!porColaborador[colaboradorId]) porColaborador[colaboradorId] = [];
          porColaborador[colaboradorId].push({ fecha, turno });
        });
      });
    });

    const extras = [];
    const mapaColaboradores = new Map(colaboradores.map((c) => [c.id, c]));
    Object.entries(porColaborador).forEach(([colaboradorId, lista]) => {
      const colaborador = mapaColaboradores.get(colaboradorId);
      const objetivo = colaborador ? colaborador.turnosObjetivo : TURNOS_OBJETIVO_DEFAULT;
      if (lista.length > objetivo) {
        lista.slice(objetivo).forEach((item) => {
          extras.push({ colaboradorId, fecha: item.fecha, turno: item.turno });
        });
      }
    });
    return extras;
  }

  esExtra(semana, colaboradorId, fecha, turno) {
    return semana.extras?.some((e) => e.colaboradorId === colaboradorId && e.fecha === fecha && e.turno === turno);
  }

  _clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }
}
