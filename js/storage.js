/**
 * storage.js
 * Encapsula toda la persistencia en localStorage.
 * Si en el futuro se cambia a otro medio (IndexedDB, API), solo esta clase cambia.
 */

const COLABORADORES_POR_DEFECTO = ['Colaborador 1', 'Colaborador 2', 'Colaborador 3', 'Colaborador 4'];

class StorageService {
  constructor(namespace = 'rolEnfermeria') {
    this.key = namespace;
  }

  _leerTodo() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return this._estadoInicial();
      const data = JSON.parse(raw);
      const estado = { ...this._estadoInicial(), ...data };
      estado.colaboradores = this._fusionarColaboradoresPorDefecto(estado.colaboradores);
      return estado;
    } catch (e) {
      console.error('Error leyendo almacenamiento local, usando estado inicial:', e);
      return this._estadoInicial();
    }
  }

  _guardarTodo(data) {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Error guardando en almacenamiento local:', e);
      return false;
    }
  }

  _estadoInicial() {
    return {
      colaboradores: COLABORADORES_POR_DEFECTO.map((nombre) => crearColaborador({ nombre })),
      semanas: {},
      semanaActual: null,
    };
  }

  _fusionarColaboradoresPorDefecto(lista) {
    const nombres = new Set((lista || []).map((c) => c.nombre.trim().toLowerCase()));
    COLABORADORES_POR_DEFECTO.forEach((nombre) => {
      if (!nombres.has(nombre.trim().toLowerCase())) {
        lista.push(crearColaborador({ nombre }));
      }
    });
    return lista;
  }

  obtenerColaboradores() {
    return this._leerTodo().colaboradores;
  }

  guardarColaboradores(colaboradores) {
    const data = this._leerTodo();
    data.colaboradores = colaboradores;
    this._guardarTodo(data);
  }

  obtenerSemana(fechaInicio) {
    const data = this._leerTodo();
    return data.semanas[fechaInicio] || null;
  }

  guardarSemana(fechaInicio, semana) {
    const data = this._leerTodo();
    data.semanas[fechaInicio] = semana;
    data.semanaActual = fechaInicio;
    this._guardarTodo(data);
  }

  obtenerSemanaActualId() {
    return this._leerTodo().semanaActual;
  }

  exportarJSON() {
    return JSON.stringify(this._leerTodo(), null, 2);
  }

  importarJSON(json) {
    const data = JSON.parse(json);
    this._guardarTodo({ ...this._estadoInicial(), ...data });
  }

  limpiarTodo() {
    localStorage.removeItem(this.key);
  }
}
