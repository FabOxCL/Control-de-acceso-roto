# T07 · Portal de liquidaciones (versión Node)

App web mínima para mostrar el IDOR en vivo: inicias sesión, abres tu liquidación y
cambias el número en la URL. Sin dependencias, solo **Node 22.13 o superior**.

## Correr
```
cd app-node
npm start
```
Abre http://localhost:3000

## Guion para el video
1. Barra superior en **Vulnerable**. Entra como Ana (`11.111.111-1` / `ana2026`).
2. Abre una liquidación: la URL queda en `#/liquidacion/1`.
3. Cambia el 1 por un 2 en la barra de direcciones: aparece la liquidación de Bruno con un aviso rojo.
4. Cambia a **UUID**: los enlaces ahora son UUID, imposibles de adivinar. En otra pestaña entra como Bruno, copia la URL de su liquidación (simula un enlace reenviado por correo) y pégala en la pestaña de Ana: igual se ve.
5. Cambia a **Corregido** y repite el paso 3: `404 No encontrada`.
6. Entra como RR.HH. (`44.444.444-4` / `rrhh2026`): ve todas las liquidaciones y, en
   *Registro de seguridad*, los intentos denegados de Ana.

En "Ver la consulta SQL" de la barra superior se ve la consulta exacta que usa el servidor en cada modo.
La falla y la corrección están en `repositorio.js`.
