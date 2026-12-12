# 🩺 Rol de Enfermería

> **Adiós a las planillas manuales.** El planificador de turnos que arma el rol
> semanal de tu equipo de enfermería en segundos — sin errores, sin sobrecargas,
> sin vueltas.

**Rol de Enfermería** es una aplicación web de escritorio que automatiza la
confección del rol de turnos semanal de un equipo de enfermería. Define tu
equipo, su objetivo de turnos y las reglas del servicio, y deja que el generador
automático arme la semana. Después, ajusta lo que quieras a mano.

No requiere servidor, no requiere internet, no requiere instalación. Abre el
archivo y funciona. Tu información nunca sale del navegador.

---

## ✨ Características principales

### ⚙️ Generación automática del rol
Un algoritmo inteligente arma toda la semana en un clic, respetando las reglas
del servicio. Puntúa a cada candidato y elige al mejor para cada turno:

- **Sin dobles turnos** el mismo día.
- **Sin turno diurno inmediatamente después de un nocturno** (respeta el
  descanso real entre turnos).
- **Descansos solicitados** siempre respetados.
- **Rotación mensual** de turno por colaborador (día/noche).
- **Distribución equitativa**: prioriza a quien está por debajo de su objetivo
  y equilibra la carga entre todo el equipo.
- **Continuidad asistencial**: favorece agrupar días consecutivos en vez de
  turnos aislados.

### 🧮 Objetivo de turnos y tiempo extra
Cada colaborador tiene un **objetivo semanal** (4 turnos por defecto). Todo lo
que exceda ese objetivo se marca automáticamente como **tiempo extra**, visible
en el tablero y contabilizado en el resumen.

### 🛡️ Cobertura requerida y faltantes
Configura cuántas personas necesitas por turno y día. El sistema calcula
permanentemente la **cobertura pendiente** y te sugiere, turno por turno, quién
está disponible para cubrirlo — incluso marcando cuando habría que forzar un
descanso solicitado.

### 👥 Gestión completa del equipo
- Alta, edición y baja de colaboradores.
- Activar/desactivar colaboradores sin perder su historial.
- Objetivo de turnos personalizable.
- Rotación mensual de turno (diurno/nocturno/sin preferencia).
- Solicitudes de descanso por colaborador y día.

### 🗓️ Navegación entre semanas
Navega entre semanas pasadas y futuras con un clic. Cada semana conserva su
propia configuración y asignaciones. Vuelve a "Hoy" cuando quieras.

### 💾 Respaldo y restauración
Exporta todo tu equipo y rol a un archivo `.json` y restáuralo en cualquier otro
equipo. Ideal para respaldos, cambios de máquina o compartir la configuración.

### 📊 Tablero visual claro
Un tablero semanal tipo matriz con códigos de color:
- 🟡 Turno día · 🟣 Turno noche · 🔴 Tiempo extra
- Descansos solicitados, turnos libres y días sin turno.
- Fila de cobertura por día para ver de un vistazo qué falta.

---

## 🎯 Qué problemas resuelve

| Problema | Cómo lo resuelve |
| --- | --- |
| **Armar el rol a mano lleva horas** | Generación automática en un clic, con ajustes manuales después. |
| **Errores humanos**: dobles turnos, sin descanso entre nocturno y diurno | Reglas de validación aplicadas automáticamente en cada asignación. |
| **Descansos y rotaciones olvidados** | El generador los respeta siempre; los descansos liberan turnos asignados. |
| **Carga desigual entre el equipo** | Reparto equitativo basado en el objetivo de cada colaborador. |
| **Sin control del tiempo extra** | Cálculo y marcado automático de turnos que exceden el objetivo. |
| **Turnos sin cubrir descubiertos tarde** | Panel de "Cobertura pendiente" con sugerencias de quién puede cubrir. |
| **Planillas en papel/Excel que se pierden** | Persistencia local automática + exportación a JSON. |

---

## 🚀 Cómo optimiza el flujo de asignación

1. **Configura una vez**: equipo, objetivos, rotaciones y cobertura.
2. **Solicita descansos** cuando el equipo los comunique.
3. **Genera el rol** con un clic.
4. **Cubre los faltantes** (si los hay) eligiendo entre los candidatos sugeridos.
5. **Exporta y comparte** el resultado.

Lo que antes era una tarde de trabajo con la planilla, ahora son **minutos** —
y sin el miedo a pasarse a alguien por alto.

---

## 🧰 Requisitos

- Un navegador moderno (Chrome, Edge, Firefox, Safari). **Nada más.**

  
  <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/fe3e26da-f1e6-47f9-bd09-65487e09e171" />


