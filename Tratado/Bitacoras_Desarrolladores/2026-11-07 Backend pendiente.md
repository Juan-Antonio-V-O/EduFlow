Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[Modelo_Firestore]], [[2026-11-07 Backend implementado]].

# 🚧 Backend pendiente — estado al 7 de noviembre de 2026

**Área:** Backend  
**Estado:** 🔴 Hay trabajo pendiente  
**Prioridad inmediata:** migración de datos + seguridad de archivos (P3)

## 🎯 Resumen

Lo funcional de P0, P1, P2, cursos y perfil ya está implementado. Lo que queda se divide en:

1. **Migración de datos reales** — bloqueante para que profesores y alumnos usen la API con datos coherentes.
2. **P3 — Storage e infraestructura** — FTPS, protección de `/files`, magic bytes, limpieza y respaldos.
3. **P4 — Módulos restantes** — inscripciones, anuncios, horarios, calendario, mensajes y gestión de usuarios.
4. **P5 — Calidad** — tests, OpenAPI/Postman, validación, logger, modelo de usuario y README.
5. **Integración y operación** — adopción del JWT por el frontend y retirada del flag legacy.

## 1️⃣ Migración de datos reales — bloqueante

### Cursos sin profesor real

Los tres cursos antiguos siguen apuntando al UID ficticio `uid_profesor_001`:

| Curso | ID | Profesor actual | Profesor a asignar |
|---|---|---|---|
| Historia de España | `8Q901f1OVENlsyXseb4E` | `uid_profesor_001` | ❓ |
| Lengua y Literatura | `FrrzYEQoHbZvIvgsVAoQ` | `uid_profesor_001` | ❓ |
| Biología Celular | `SF1I4eve4f19TBjH8d05` | `uid_profesor_001` | ❓ |

Profesores disponibles:

- Carlos Ramírez — `4ZVPb9xlf9hT8nqznO5seA1iSsl1` — `profesor1@escuela.edu`
- Ana Gómez — `j5V0fH7H0CVg4KmGXqwenDuBLqg2` — `profesor2@escuela.edu`

### Inscripciones de alumnos

Actualmente hay **0 inscripciones activas** de alumnos reales. Los alumnos existen, pero no ven ningún curso.

| Alumno | UID | Curso(s) a inscribir |
|---|---|---|
| Luis Martínez | `Tpvrszn2gXb9qmKrZgWMr1OFI2R2` | ❓ |
| María Fernanda | `CNHT4B7FgecPjWSSCgTzzvXB5fM2` | ❓ |
| Jorge Pérez | `6srHNRY7NZVYanZtFIksVeaDgHr1` | ❓ |
| Juan Pérez | `fyzk8GI6S0NMY8lRk1eoM2ZEGZP2` | ❓ |

### Otros datos legacy

- El recurso **“Apuntes de Biología Celular”** (`1mr3M7uzNMSH5xT3OHC5`) conserva `uploadedBy: "uid_profesor_001"`. Se sincronizará cuando Biología tenga un profesor real y se reejecute la migración.
- El usuario `uid_prueba_001` (Juan Pérez, seed inicial) sigue con rol `"Alumno"` en lugar de `student`. Falta decidir si se normaliza o se elimina.

### Cómo se cierra

1. Completar el mapeo en `selerium-backend/scripts/migracion-p2.json`.
2. Ejecutar el dry-run:
   ```bash
   node scripts/migrarDatosP2.js scripts/migracion-p2.json
   ```
3. Revisar el plan y, con confirmación, aplicar:
   ```bash
   node scripts/migrarDatosP2.js scripts/migracion-p2.json --apply
   ```
4. Repetir el dry-run para confirmar que quedan 0 escrituras pendientes.

> El script no elimina documentos: actualiza campos y hace borrado lógico de inscripciones inválidas. Cualquier cambio destructivo requiere una decisión aparte.

## 2️⃣ P3 — Almacenamiento e infraestructura

### FTPS no está activo

- El adaptador ya soporta FTPS explícito mediante `FTP_SECURE` y `FTP_TLS_STRICT`.
- El `.env` actual tiene `FTP_SECURE=false`.
- Falta generar/instalar el certificado, activar `FTP_SECURE=true`, probar la conexión y documentar el procedimiento.

### `/files` sigue siendo público

- `index.js` sirve los archivos con `express.static` en `/files`.
- Cualquier persona con la URL puede descargar una entrega o un recurso.
- Falta servir los archivos con token, URLs firmadas o un control de acceso por propietario/curso.

### Sin validación de magic bytes

- Hoy solo se valida el MIME declarado por el cliente.
- Falta comprobar la firma real del archivo (por ejemplo con `file-type`) antes de guardarlo.

### Limpieza incompleta

- Biblioteca elimina el archivo físico al borrar un recurso.
- Las reentregas y las subidas fallidas limpian sus archivos.
- Falta un barrido de archivos huérfanos que no tengan documento en Firestore.
- Al borrar lógicamente una tarea, los archivos de sus entregas permanecen en disco.

### Sin respaldos

- No hay script ni documentación para respaldar `/srv/ftp/selerium`.
- Falta definir frecuencia, retención y restauración.

## 3️⃣ P4 — Módulos restantes

| Módulo | Estado | Notas |
|---|---|---|
| Cursos | ✅ Implementado | CRUD y permisos listos. |
| Inscripciones | 🔴 Falta API | Solo existen scripts; no hay endpoints para inscribir/desinscribir alumnos. |
| Anuncios | 🔴 Falta | Sin rutas ni modelo. |
| Horarios | 🔴 Falta | Sin rutas ni modelo. |
| Eventos de calendario | 🔴 Falta | Sin rutas ni modelo. |
| Mensajes/comunicación | 🔴 Falta | Sin rutas ni modelo. |
| Gestión de usuarios/profesores | 🔴 Falta | El perfil solo permite cambiar `name`; no hay módulo admin/coordinador. |

Antes de implementarlos hay que confirmar con el equipo qué vista necesita primero. La **API de inscripciones** es la que más desbloquea el uso real, porque sin ella los alumnos no ven cursos ni tareas.

## 4️⃣ P5 — Calidad

| Punto | Estado | Detalle |
|---|---|---|
| Jest + Supertest | 🔴 Falta | `npm test` sigue siendo el placeholder; no hay dependencias de test. |
| Colección Postman u OpenAPI | 🔴 Falta | No existe especificación para que el frontend integre sin adivinar. |
| Validación con zod/express-validator | 🔴 Falta | La validación es manual en servicios y controladores. |
| Logger estructurado | 🔴 Falta | Solo se usa `console.error`/`console.warn`. |
| `user.model.js` | 🔴 Falta | El archivo está vacío (0 bytes); no hay esquema ni validación centralizada. |
| README de arranque | 🔴 Falta | No existe README con instalación, variables y comandos. |
| Manejador global de errores | ✅ Hecho | Implementado en `index.js` y `src/utils/responder-error.js`. |
| Formato de respuesta uniforme | 🟡 Parcial | Los módulos nuevos usan `{ success, message, data, code }`; `register` y `login` todavía devuelven `{ message }` sin código. |

## 5️⃣ Integración y operación

- El frontend todavía debe guardar el JWT y enviarlo en `Authorization: Bearer <token>`.
- Mientras eso no ocurra, `ALLOW_LEGACY_UPLOAD=true` sigue activo únicamente para `POST /api/tareas/entregar`. Hay que retirarlo al terminar la integración.
- El `.env` usa `STORAGE_DRIVER=ftp`, pero el servidor FTP estaba detenido durante las pruebas. Para desarrollo local hay que levantarlo con `ftp-server.sh` o cambiar a `STORAGE_DRIVER=local`.
- Con los datos actuales, Carlos solo ve Matemáticas 101 y los alumnos ven `[]` hasta que se aplique la migración.
- Los cambios y notas de `Tratado/` siguen sin commitear; no forman parte del backend.

## 🧭 Orden recomendado

1. **Migración de datos** en cuanto exista el mapeo de profesores y alumnos.
2. **P3:** proteger `/files`, validar magic bytes y activar FTPS.
3. **API de inscripciones**, porque desbloquea cursos, tareas y biblioteca para los alumnos.
4. **Resto de P4** según la prioridad que confirme el equipo.
5. **P5:** tests, OpenAPI/Postman, validación, logger, `user.model.js` y README.

## ✅ Criterio para considerar cerrado el backend

- Los 3 cursos legacy tienen profesor real y los alumnos están inscritos.
- No quedan referencias a `uid_profesor_001` ni al rol `"Alumno"`.
- `/files` no permite descargas anónimas.
- Las subidas validan contenido real, no solo el MIME declarado.
- Existe al menos una suite automatizada de auth, permisos y subida.
- El frontend envía el JWT en todas las rutas protegidas y `ALLOW_LEGACY_UPLOAD` fue retirado.

## 🔗 Relacionado

- [[2026-11-07 Backend implementado]] — lo que ya está cerrado y verificado.
- [[00_Índice_Bitácoras]] — índice cronológico del proyecto.
- [[Modelo_Firestore]] — modelo de datos.
- `selerium-backend/docs/MIGRACION_P2.md` — detalles de la migración.
