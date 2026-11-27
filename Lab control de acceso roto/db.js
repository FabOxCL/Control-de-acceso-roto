// Base de datos de laboratorio: SQLite en memoria (node:sqlite, incluido en Node 22.13+).
// Datos 100% ficticios: "Ferretería Los Aromos SpA".
import { DatabaseSync } from "node:sqlite";
import { randomUUID, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

const TRABAJADORES = [
  { rut: "11.111.111-1", nombre: "Ana Pérez Soto", rol: "trabajador", clave: "ana2026" },
  { rut: "22.222.222-2", nombre: "Pedro Díaz Rojas", rol: "trabajador", clave: "pedro2026" },
  { rut: "33.333.333-3", nombre: "Carla Muñoz Vera", rol: "trabajador", clave: "carla2026" },
  { rut: "44.444.444-4", nombre: "Diego Torres (RR.HH.)", rol: "rrhh", clave: "rrhh2026" },
];

const DATOS_SUELDO = {
  "11.111.111-1": { bruto: 950_000, afp: "Modelo", salud: "Fonasa" },
  "22.222.222-2": { bruto: 1_480_000, afp: "Habitat", salud: "Isapre Colmena" },
  "33.333.333-3": { bruto: 2_150_000, afp: "Capital", salud: "Isapre Banmédica" },
};

const PERIODOS = ["2026-09", "2026-10", "2026-11"];

export function hashClave(clave) {
  const sal = randomBytes(16);
  return sal.toString("hex") + ":" + scryptSync(clave, sal, 32).toString("hex");
}

export function verificarClave(clave, guardado) {
  const [sal, hash] = guardado.split(":");
  const calculado = scryptSync(clave, Buffer.from(sal, "hex"), 32);
  return timingSafeEqual(calculado, Buffer.from(hash, "hex"));
}

export function crearBaseDeDatos() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE trabajadores (
      id INTEGER PRIMARY KEY,
      rut TEXT UNIQUE NOT NULL,
      nombre TEXT NOT NULL,
      rol TEXT NOT NULL CHECK (rol IN ('trabajador','rrhh')),
      clave_hash TEXT NOT NULL
    );
    CREATE TABLE liquidaciones (
      id INTEGER PRIMARY KEY,            -- identificador secuencial (adivinable)
      uuid TEXT UNIQUE NOT NULL,         -- identificador aleatorio (no adivinable)
      trabajador_id INTEGER NOT NULL REFERENCES trabajadores(id),
      periodo TEXT NOT NULL,
      sueldo_bruto INTEGER NOT NULL,
      afp TEXT NOT NULL,
      salud TEXT NOT NULL,
      liquido INTEGER NOT NULL
    );
    CREATE TABLE sesiones (
      token TEXT PRIMARY KEY,
      trabajador_id INTEGER NOT NULL REFERENCES trabajadores(id)
    );
    CREATE TABLE registro_seguridad (
      id INTEGER PRIMARY KEY,
      fecha TEXT NOT NULL,
      trabajador_id INTEGER NOT NULL,
      evento TEXT NOT NULL,
      detalle TEXT NOT NULL
    );
  `);

  const insT = db.prepare("INSERT INTO trabajadores (rut, nombre, rol, clave_hash) VALUES (?,?,?,?)");
  for (const t of TRABAJADORES) insT.run(t.rut, t.nombre, t.rol, hashClave(t.clave));

  // Intercaladas por período: los ID de distintos trabajadores quedan contiguos,
  // como en un sistema real que genera las liquidaciones en lote cada mes.
  const insL = db.prepare(
    "INSERT INTO liquidaciones (uuid, trabajador_id, periodo, sueldo_bruto, afp, salud, liquido) VALUES (?,?,?,?,?,?,?)",
  );
  const idPorRut = db.prepare("SELECT id FROM trabajadores WHERE rut = ?");
  for (const periodo of PERIODOS) {
    for (const [rut, d] of Object.entries(DATOS_SUELDO)) {
      const { id } = idPorRut.get(rut);
      insL.run(randomUUID(), id, periodo, d.bruto, d.afp, d.salud, Math.round(d.bruto * 0.8));
    }
  }
  return db;
}
