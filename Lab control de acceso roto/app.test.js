// Pruebas de regresión de autorización. Uso: npm test
// Las pruebas 3 y 4 documentan la falla; las 5 a 8 fallan si alguien quita el filtro de propiedad.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { crearApp } from "./app.js";

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(modo) {
  const { servidor, db } = crearApp({ modo, silencioso: true });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  servidores.push(servidor);
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const login = async (rut, clave) => {
    const r = await fetch(`${base}/login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rut, clave }),
    });
    return { status: r.status, token: (await r.json()).token };
  };
  const get = async (token, ruta) => {
    const r = await fetch(base + ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: r.status, body: await r.json() };
  };
  return { db, login, get };
}

const IDS_AJENOS_DE_ANA = [2, 3, 5, 6, 8, 9];

test("1. login con clave incorrecta responde 401", async () => {
  const app = await levantar("corregido");
  assert.equal((await app.login("11.111.111-1", "otra")).status, 401);
});

test("2. sin token de sesión la API responde 401", async () => {
  const app = await levantar("corregido");
  assert.equal((await app.get(null, "/api/liquidaciones/1")).status, 401);
});

test("3. [falla] modo vulnerable: Ana lee la liquidación de Pedro cambiando el ID", async () => {
  const app = await levantar("vulnerable");
  const { token } = await app.login("11.111.111-1", "ana2026");
  const r = await app.get(token, "/api/liquidaciones/2");
  assert.equal(r.status, 200);
  assert.equal(r.body.nombre, "Pedro Díaz Rojas");
});

test("4. [falla] modo uuid: Ana lee la liquidación de Pedro con un enlace filtrado", async () => {
  const app = await levantar("uuid");
  const { token } = await app.login("11.111.111-1", "ana2026");
  const { uuid } = app.db.prepare("SELECT uuid FROM liquidaciones WHERE trabajador_id = 2 LIMIT 1").get();
  const r = await app.get(token, `/api/liquidaciones/${uuid}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.nombre, "Pedro Díaz Rojas");
});

test("5. modo corregido: Ana sigue leyendo sus propias liquidaciones", async () => {
  const app = await levantar("corregido");
  const { token } = await app.login("11.111.111-1", "ana2026");
  for (const id of [1, 4, 7]) assert.equal((await app.get(token, `/api/liquidaciones/${id}`)).status, 200);
});

test("6. modo corregido: Ana no puede leer ninguna liquidación ajena (404)", async () => {
  const app = await levantar("corregido");
  const { token } = await app.login("11.111.111-1", "ana2026");
  for (const id of IDS_AJENOS_DE_ANA) {
    const r = await app.get(token, `/api/liquidaciones/${id}`);
    assert.equal(r.status, 404, `la liquidación ${id} no debería ser visible para Ana`);
    assert.deepEqual(r.body, { error: "No encontrada" });
  }
});

test("7. modo corregido: RR.HH. conserva el acceso a la liquidación de Pedro", async () => {
  const app = await levantar("corregido");
  const { token } = await app.login("44.444.444-4", "rrhh2026");
  const r = await app.get(token, "/api/liquidaciones/2");
  assert.equal(r.status, 200);
  assert.equal(r.body.nombre, "Pedro Díaz Rojas");
});

test("8. modo corregido: cada intento denegado queda en el registro de seguridad", async () => {
  const app = await levantar("corregido");
  const { token } = await app.login("11.111.111-1", "ana2026");
  for (const id of IDS_AJENOS_DE_ANA) await app.get(token, `/api/liquidaciones/${id}`);
  const { n } = app.db.prepare("SELECT COUNT(*) AS n FROM registro_seguridad WHERE evento = 'acceso_denegado'").get();
  assert.equal(n, IDS_AJENOS_DE_ANA.length);
});
