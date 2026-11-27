// API del portal de liquidaciones. Tres modos para el laboratorio:
//   vulnerable -> GET /api/liquidaciones/:id    sin control de propiedad
//   uuid       -> GET /api/liquidaciones/:uuid  sin control, con ID "no adivinable"
//   corregido  -> GET /api/liquidaciones/:id    con filtro de propiedad en la consulta
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { crearBaseDeDatos, verificarClave } from "./db.js";
import * as repo from "./repositorio.js";

export const MODOS = ["vulnerable", "uuid", "corregido"];
const SQL = { vulnerable: repo.SQL_VULNERABLE, uuid: repo.SQL_UUID, corregido: repo.SQL_CORREGIDO };
const html = readFileSync(new URL("./public/index.html", import.meta.url));

export function crearApp({ modo = "vulnerable", db = crearBaseDeDatos(), silencioso = false } = {}) {
  function json(res, status, cuerpo) {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(cuerpo));
  }

  async function leerJson(req) {
    let datos = "";
    for await (const trozo of req) datos += trozo;
    try { return JSON.parse(datos || "{}"); } catch { return {}; }
  }

  function usuarioDeSesion(req) {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    if (!token) return null;
    return db.prepare(`SELECT t.id, t.rut, t.nombre, t.rol FROM sesiones s
      JOIN trabajadores t ON t.id = s.trabajador_id WHERE s.token = ?`).get(token) ?? null;
  }

  async function atender(req, res) {
    const url = new URL(req.url, "http://localhost");
    const ruta = url.pathname;
    const log = (status) => silencioso || console.log(`[${modo}] ${req.method} ${ruta} -> ${status}`);

    if (req.method === "GET" && (ruta === "/" || ruta === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    // ---- Panel de laboratorio (solo para la demo) ------------------------
    if (ruta === "/lab/estado" && req.method === "GET") return json(res, 200, { modo, sql: SQL[modo] });
    if (ruta === "/lab/modo" && req.method === "POST") {
      const { modo: nuevo } = await leerJson(req);
      if (!MODOS.includes(nuevo)) return json(res, 400, { error: "Modo inválido" });
      modo = nuevo;
      silencioso || console.log(`\n=== Modo cambiado a: ${modo.toUpperCase()} ===`);
      return json(res, 200, { modo, sql: SQL[modo] });
    }

    // ---- Autenticación: ¿quién eres? -------------------------------------
    if (ruta === "/login" && req.method === "POST") {
      const { rut, clave } = await leerJson(req);
      const fila = db.prepare("SELECT id, nombre, rol, clave_hash FROM trabajadores WHERE rut = ?").get(rut ?? "");
      if (!fila || !verificarClave(String(clave ?? ""), fila.clave_hash)) {
        log(401);
        return json(res, 401, { error: "RUT o clave incorrectos" });
      }
      const token = randomUUID();
      db.prepare("INSERT INTO sesiones (token, trabajador_id) VALUES (?, ?)").run(token, fila.id);
      log(200);
      return json(res, 200, { token, nombre: fila.nombre, rol: fila.rol });
    }

    if (ruta.startsWith("/api/")) {
      const usuario = usuarioDeSesion(req);
      if (!usuario) { log(401); return json(res, 401, { error: "No autenticado" }); }

      if (ruta === "/api/yo") return json(res, 200, usuario);

      if (ruta === "/api/liquidaciones") {
        return json(res, 200, repo.listarPropias(db, usuario));
      }

      // ---- Autorización: ¿puedes ver ESTO? -------------------------------
      const m = ruta.match(/^\/api\/liquidaciones\/([^/]+)$/);
      if (m) {
        const ref = decodeURIComponent(m[1]);
        let fila;
        if (modo === "vulnerable") {
          fila = repo.buscarPorIdSinControl(db, Number(ref));
        } else if (modo === "uuid") {
          fila = repo.buscarPorUuidSinControl(db, ref);
        } else {
          const id = Number(ref);
          fila = Number.isInteger(id) ? repo.buscarLiquidacionAutorizada(db, id, usuario) : undefined;
          if (!fila) {
            // 404 y no 403: no se confirma que la liquidación de otra persona existe.
            repo.registrarEvento(db, usuario, "acceso_denegado", `liquidacion=${ref}`);
          }
        }
        if (!fila) { log(404); return json(res, 404, { error: "No encontrada" }); }
        log(200);
        return json(res, 200, fila);
      }

      // Vistas de RR.HH.: todas las liquidaciones y el registro de seguridad.
      if (ruta === "/api/rrhh/liquidaciones" || ruta === "/api/rrhh/registro") {
        if (usuario.rol !== "rrhh") return json(res, 404, { error: "No encontrada" });
        return json(res, 200, ruta.endsWith("registro") ? repo.leerRegistro(db) : repo.listarTodas(db));
      }
    }

    json(res, 404, { error: "No encontrada" });
  }

  const servidor = createServer((req, res) => {
    atender(req, res).catch((e) => {
      silencioso || console.error(e);
      if (!res.headersSent) json(res, 500, { error: "Error interno" });
    });
  });

  return { servidor, db, modo: () => modo };
}
