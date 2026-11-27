# Control de acceso roto: demostración y corrección

Laboratorio propio para la Evaluación Unidad 3 de Ciberseguridad (UTEM). Portal mínimo de
liquidaciones de sueldo de una empresa **ficticia** (Ferretería Los Aromos SpA). Todos los
datos son inventados y la app corre solo en `localhost`.

El código está en la carpeta **`Lab control de acceso roto`**.

## Requisitos
- Node.js **22.13 o superior** (`node --version`). No hay dependencias que instalar:
  usa solo módulos incluidos en Node (`node:http`, `node:sqlite`, `node:crypto`, `node:test`).

## Reproducir todo
```
cd "Lab control de acceso roto"
npm test        # 8 pruebas: demuestran la falla y verifican la corrección
npm run demo    # ejecuta el ataque contra los 3 modos y guarda evidencia/*.txt
```

## Demo en el navegador
```
cd "Lab control de acceso roto"
npm start
```
Abre http://localhost:3000

1. Barra superior en **Vulnerable**. Entra como Ana (`11.111.111-1` / `ana2026`).
2. Abre una liquidación: la URL queda en `#/liquidacion/1`.
3. Cambia el 1 por un 2 en la barra de direcciones: aparece la liquidación de Pedro con un aviso rojo.
4. Cambia a **UUID**: los enlaces ahora son UUID, imposibles de adivinar. En otra pestaña entra
   como Pedro, copia la URL de su liquidación (simula un enlace reenviado por correo) y pégala
   en la pestaña de Ana: igual se ve.
5. Cambia a **Corregido** y repite el paso 3: `404 No encontrada`.
6. Entra como RR.HH. (`44.444.444-4` / `rrhh2026`): ve todas las liquidaciones y, en
   *Registro de seguridad*, los intentos denegados de Ana.

En "Ver la consulta SQL" de la barra superior se ve la consulta exacta que usa el servidor en cada modo.

## Usuarios de prueba
| RUT | Clave | Rol |
|---|---|---|
| 11.111.111-1 | ana2026 | trabajadora |
| 22.222.222-2 | pedro2026 | trabajador |
| 33.333.333-3 | carla2026 | trabajadora |
| 44.444.444-4 | rrhh2026 | rrhh |

## Archivos
| Archivo | Contenido |
|---|---|
| `db.js` | Esquema SQLite en memoria y datos ficticios |
| `repositorio.js` | Consultas vulnerable, con UUID y corregida |
| `app.js` | Servidor HTTP con autenticación, autorización y los tres modos |
| `server.js` | Arranca la app en http://localhost:3000 |
| `public/index.html` | Interfaz web: login, mis liquidaciones, vista RR.HH. |
| `demo.js` | Ataque reproducible que genera `evidencia/*.txt` |
| `app.test.js` | 8 pruebas de regresión de autorización |

## Dónde está la falla y dónde la corrección
`repositorio.js`:
- `buscarPorIdSinControl` → `WHERE l.id = ?` (vulnerable)
- `buscarPorUuidSinControl` → `WHERE l.uuid = ?` (sigue vulnerable)
- `buscarLiquidacionAutorizada` → `WHERE l.id = ?1 AND (l.trabajador_id = ?2 OR ?3 = 'rrhh')` (corregida)

## Integrantes
Gabriela González Lagos · Benjamín Monardez Maldonado · Jeremías Meneses Gatica ·
Bruno Miranda Escobar · Cristopher Gómez Romero

Ciberseguridad (CIBER) · Universidad Tecnológica Metropolitana · Noviembre 2026
