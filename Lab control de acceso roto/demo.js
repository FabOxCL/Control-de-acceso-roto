// Demostración reproducible del ataque y de la corrección.
// Levanta la app en cada modo (localhost, puerto libre), ejecuta el mismo ataque por HTTP
// y guarda la salida en evidencia/. Uso: npm run demo
import { mkdirSync, writeFileSync } from "node:fs";
import { crearApp } from "./app.js";

mkdirSync("evidencia", { recursive: true });
const clp = (n) => "$" + n.toLocaleString("es-CL");

async function levantar(modo) {
  const { servidor, db } = crearApp({ modo, silencioso: true });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  return { base: `http://127.0.0.1:${servidor.address().port}`, servidor, db };
}

async function login(base, rut, clave) {
  const r = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rut, clave }),
  });
  return (await r.json()).token;
}

async function get(base, token, ruta) {
  const r = await fetch(base + ruta, { headers: { Authorization: `Bearer ${token}` } });
  return { status: r.status, body: await r.json() };
}

async function escenario(modo) {
  const { base, servidor, db } = await levantar(modo);
  const lineas = [];
  const log = (s = "") => { lineas.push(s); console.log(s); };

  log(`=== MODO: ${modo.toUpperCase()} ===`);
  const tokenAna = await login(base, "11.111.111-1", "ana2026");
  log(`[1] Ana Pérez inicia sesión con su propia cuenta (autenticación correcta).`);

  const propias = await get(base, tokenAna, "/api/liquidaciones");
  const refPropia = modo === "uuid" ? propias.body.at(-1).uuid : propias.body.at(-1).id;
  const propia = await get(base, tokenAna, `/api/liquidaciones/${refPropia}`);
  log(`[2] Ana consulta su liquidación: GET /api/liquidaciones/${refPropia} -> ${propia.status}`);
  log(`    Sus liquidaciones tienen ID: ${propias.body.map((l) => l.id).sort().join(", ")}`);

  if (modo === "uuid") {
    // El UUID no se puede adivinar, pero se filtra: Pedro reenvió el enlace de su
    // liquidación al contador por correo y el hilo terminó en manos de Ana.
    const uuidPedro = db.prepare("SELECT uuid FROM liquidaciones WHERE trabajador_id = 2 LIMIT 1").get().uuid;
    log(`[3] Ana obtiene un enlace filtrado (correo reenviado): /api/liquidaciones/${uuidPedro}`);
    const r = await get(base, tokenAna, `/api/liquidaciones/${uuidPedro}`);
    log(`    -> HTTP ${r.status} ${r.status === 200 ? `· ${r.body.nombre} · ${r.body.periodo} · bruto ${clp(r.body.sueldo_bruto)} · ${r.body.salud}` : ""}`);
    log(`[4] Resultado: el UUID dificulta enumerar, pero NO impide el acceso. La falla sigue ahí.`);
  } else {
    log(`[3] Ana cambia el identificador en la URL y recorre los ID 1 a 9:`);
    let ajenas = 0;
    for (let id = 1; id <= 9; id++) {
      const r = await get(base, tokenAna, `/api/liquidaciones/${id}`);
      const ajena = r.status === 200 && r.body.rut !== "11.111.111-1";
      if (ajena) ajenas++;
      const detalle = r.status === 200
        ? `${r.body.nombre.padEnd(18)} ${r.body.periodo}  bruto ${clp(r.body.sueldo_bruto).padStart(11)}  ${r.body.salud}`
        : r.body.error;
      log(`    GET /api/liquidaciones/${id}  -> HTTP ${r.status}  ${detalle}${ajena ? "   <-- DATO AJENO" : ""}`);
    }
    log(`[4] Liquidaciones ajenas expuestas: ${ajenas} de 6.`);
  }

  if (modo === "corregido") {
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM registro_seguridad WHERE evento = 'acceso_denegado'").get();
    log(`[5] Intentos denegados registrados para el SOC: ${n}`);
    const tokenRrhh = await login(base, "44.444.444-4", "rrhh2026");
    const r = await get(base, tokenRrhh, "/api/liquidaciones/2");
    log(`[6] RR.HH. (rol autorizado) consulta el ID 2 -> HTTP ${r.status} · ${r.body.nombre}`);
  }
  log();
  writeFileSync(`evidencia/${modo}.txt`, lineas.join("\n") + "\n");
  servidor.close();
}

for (const m of ["vulnerable", "uuid", "corregido"]) await escenario(m);
console.log("Evidencia guardada en evidencia/vulnerable.txt, evidencia/uuid.txt, evidencia/corregido.txt");
