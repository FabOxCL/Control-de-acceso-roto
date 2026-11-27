// Portal de liquidaciones (laboratorio T07 · IDOR). Sin dependencias: solo Node 22.13+.
//   npm start                         -> abre http://localhost:3000
//   MODO=corregido npm start          -> parte en otro modo (también se cambia desde la página)
import { crearApp, MODOS } from "./app.js";

const modo = MODOS.includes(process.env.MODO) ? process.env.MODO : "vulnerable";
const { servidor } = crearApp({ modo });
const port = Number(process.env.PORT ?? 3000);
servidor.listen(port, () => {
  console.log(`Portal de liquidaciones (laboratorio) en http://localhost:${port}`);
  console.log(`Modo inicial: ${modo}. Se cambia desde la barra superior de la página.\n`);
});
