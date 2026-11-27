// Capa de datos. Aquí vive la falla y aquí vive la corrección.

const COLUMNAS = `l.id, l.uuid, l.periodo, l.sueldo_bruto, l.afp, l.salud, l.liquido,
  t.rut, t.nombre`;

/* ------------------------------------------------------------------ *
 * VERSIÓN VULNERABLE (CWE-639: autorización mediante clave controlada
 * por el usuario). Solo filtra por el ID que llega en la URL.
 * ------------------------------------------------------------------ */
export const SQL_VULNERABLE = `SELECT ${COLUMNAS} FROM liquidaciones l
    JOIN trabajadores t ON t.id = l.trabajador_id
    WHERE l.id = ?`;
export function buscarPorIdSinControl(db, id) {
  return db.prepare(SQL_VULNERABLE).get(id);
}

/* Variante "con UUID": cambia el identificador, pero la consulta sigue
 * sin preguntar de quién es la fila. Misma falla, más difícil de enumerar. */
export const SQL_UUID = `SELECT ${COLUMNAS} FROM liquidaciones l
    JOIN trabajadores t ON t.id = l.trabajador_id
    WHERE l.uuid = ?`;
export function buscarPorUuidSinControl(db, uuid) {
  return db.prepare(SQL_UUID).get(uuid);
}

/* ------------------------------------------------------------------ *
 * VERSIÓN CORREGIDA. El filtro de propiedad va dentro de la consulta:
 * la fila solo existe para su dueño o para el rol RR.HH.
 * ------------------------------------------------------------------ */
export const SQL_CORREGIDO = `SELECT ${COLUMNAS} FROM liquidaciones l
    JOIN trabajadores t ON t.id = l.trabajador_id
    WHERE l.id = ?1
      AND (l.trabajador_id = ?2 OR ?3 = 'rrhh')`;
export function buscarLiquidacionAutorizada(db, id, usuario) {
  return db.prepare(SQL_CORREGIDO).get(id, usuario.id, usuario.rol);
}

export function listarPropias(db, usuario) {
  return db.prepare(`SELECT ${COLUMNAS} FROM liquidaciones l
    JOIN trabajadores t ON t.id = l.trabajador_id
    WHERE l.trabajador_id = ? ORDER BY l.periodo DESC`).all(usuario.id);
}

export function listarTodas(db) {
  return db.prepare(`SELECT ${COLUMNAS} FROM liquidaciones l
    JOIN trabajadores t ON t.id = l.trabajador_id ORDER BY l.id`).all();
}

export function registrarEvento(db, usuario, evento, detalle) {
  db.prepare("INSERT INTO registro_seguridad (fecha, trabajador_id, evento, detalle) VALUES (?,?,?,?)")
    .run(new Date().toISOString(), usuario.id, evento, detalle);
}

export function leerRegistro(db) {
  return db.prepare(`SELECT r.fecha, t.nombre, r.evento, r.detalle FROM registro_seguridad r
    JOIN trabajadores t ON t.id = r.trabajador_id ORDER BY r.id DESC LIMIT 50`).all();
}
