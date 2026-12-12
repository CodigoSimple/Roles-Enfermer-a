/**
 * validator.js
 * Reglas de validación de asignaciones. Responsabilidad única: decir si una
 * asignación (colaborador, fecha, turno) es válida dado el estado actual de
 * la semana. Usada tanto por el generador automático como por la UI al
 * asignar/mover turnos manualmente.
 */

class RuleValidator {
  /**
   * @param {object} semana - datos de la semana (asignaciones, descansos)
   * @param {string[]} fechas - fechas ordenadas de la semana (lunes..domingo)
   */
  constructor(semana, fechas) {
    this.semana = semana;
    this.fechas = fechas;
  }

  /** ¿El colaborador ya está asignado ese mismo día (en cualquier turno)? */
  colaboradorOcupadoEseDia(colaboradorId, fecha, turnoIgnorar = null) {
    const asigDia = this.semana.asignaciones[fecha];
    if (!asigDia) return false;
    return Object.entries(asigDia).some(
      ([turno, lista]) => turno !== turnoIgnorar && lista.includes(colaboradorId)
    );
  }

  /** ¿El colaborador pidió descanso ese día? */
  colaboradorSolicitoDescanso(colaboradorId, fecha) {
    const dias = this.semana.descansos[colaboradorId] || [];
    return dias.includes(fecha);
  }

  /**
   * Regla: no puede entrar a turno DIURNO el día D+1 si trabajó NOCTURNO el día D
   * (el turno nocturno termina 7am del día siguiente, choca con el diurno que
   * inicia también a las 7am -> sin descanso).
   */
  violaDescansoEntreTurnos(colaboradorId, fecha, turno) {
    if (turno !== TURNO.DIURNO) return false;
    const idx = this.fechas.indexOf(fecha);
    if (idx <= 0) return false;
    const fechaAnterior = this.fechas[idx - 1];
    const asigAnterior = this.semana.asignaciones[fechaAnterior];
    if (!asigAnterior) return false;
    return asigAnterior[TURNO.NOCTURNO].includes(colaboradorId);
  }

  /**
   * Evalúa si asignar (colaboradorId -> fecha/turno) es válido.
   * @returns {{valido: boolean, motivo?: string}}
   */
  validarAsignacion(colaboradorId, fecha, turno, { permitirDescansoSolicitado = false } = {}) {
    if (this.colaboradorOcupadoEseDia(colaboradorId, fecha, turno)) {
      return { valido: false, motivo: 'Ya tiene un turno asignado ese día.' };
    }
    if (this.violaDescansoEntreTurnos(colaboradorId, fecha, turno)) {
      return { valido: false, motivo: 'Trabajó turno nocturno el día anterior; no puede entrar de día sin descanso.' };
    }
    if (!permitirDescansoSolicitado && this.colaboradorSolicitoDescanso(colaboradorId, fecha)) {
      return { valido: false, motivo: 'El colaborador solicitó descanso ese día.' };
    }
    return { valido: true };
  }
}
