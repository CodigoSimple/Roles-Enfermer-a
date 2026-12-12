/**
 * models.js
 * Modelos de dominio y constantes compartidas.
 * Sin dependencias externas — solo definiciones de forma de datos y helpers puros.
 */

const TURNO = Object.freeze({
  DIURNO: 'diurno',
  NOCTURNO: 'nocturno',
});

const DIAS_SEMANA = Object.freeze([
  { key: 'lunes', label: 'Lunes', short: 'Lun' },
  { key: 'martes', label: 'Martes', short: 'Mar' },
  { key: 'miercoles', label: 'Miércoles', short: 'Mié' },
  { key: 'jueves', label: 'Jueves', short: 'Jue' },
  { key: 'viernes', label: 'Viernes', short: 'Vie' },
  { key: 'sabado', label: 'Sábado', short: 'Sáb' },
  { key: 'domingo', label: 'Domingo', short: 'Dom' },
]);

const HORARIOS_TURNO = Object.freeze({
  [TURNO.DIURNO]: '7:00 - 19:00',
  [TURNO.NOCTURNO]: '19:00 - 7:00',
});

const TURNOS_OBJETIVO_DEFAULT = 4;

/**
 * Fábrica de un colaborador nuevo.
 */
function crearColaborador({ id, nombre, turnosObjetivo = TURNOS_OBJETIVO_DEFAULT, turnoPreferido = null, activo = true }) {
  return {
    id: id || generarId('col'),
    nombre,
    turnosObjetivo,
    turnoPreferido, // 'diurno' | 'nocturno' | null -> rotación mensual (mes actual en turno nocturno)
    activo,
  };
}

/**
 * Fábrica de la configuración/datos de una semana.
 * fechaInicio: 'YYYY-MM-DD' (lunes de esa semana)
 */
function crearSemana(fechaInicio) {
  const fechas = obtenerFechasSemana(fechaInicio);
  const turnosActivos = {};
  const cobertura = {};
  const asignaciones = {};
  fechas.forEach((f) => {
    turnosActivos[f] = { [TURNO.DIURNO]: true, [TURNO.NOCTURNO]: true };
    cobertura[f] = { [TURNO.DIURNO]: 1, [TURNO.NOCTURNO]: 1 };
    asignaciones[f] = { [TURNO.DIURNO]: [], [TURNO.NOCTURNO]: [] };
  });
  return {
    fechaInicio,
    turnosActivos,
    cobertura,
    descansos: {}, // { colaboradorId: [fecha,...] }
    asignaciones,
    extras: [], // [{ colaboradorId, fecha, turno }]
    generado: false,
  };
}

function generarId(prefijo = 'id') {
  return `${prefijo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Devuelve el lunes (ISO YYYY-MM-DD) de la semana que contiene `date`. */
function obtenerLunes(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = domingo
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatearFechaISO(d);
}

function formatearFechaISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Dado un lunes ISO, retorna array de 7 fechas ISO (lunes..domingo). */
function obtenerFechasSemana(fechaInicioISO) {
  const [y, m, d] = fechaInicioISO.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const fechas = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    fechas.push(formatearFechaISO(dt));
  }
  return fechas;
}

function formatearFechaCorta(fechaISO) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function sumarDias(fechaISO, dias) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + dias);
  return formatearFechaISO(dt);
}

function obtenerMesLabel(fechaISO) {
  const [y, m] = fechaISO.split('-').map(Number);
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${meses[m - 1]} ${y}`;
}
