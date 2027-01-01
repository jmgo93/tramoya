# 0001. Arquitectura inicial

29 de diciembre de 2026. Cambia tres elecciones del prompt maestro.

| Prompt | Hecho | Motivo | Cuándo revisarlo |
|---|---|---|---|
| PostgreSQL | SQLite de Node | Se prueba en casa sin instalar nada. Todo el acceso está en `servidor/datos.ts` | Al necesitar más de un servidor o antes de cobrar |
| Fastify | `node:http` y `ws` | Una sola dependencia en marcha | Si crece la API |
| React | TypeScript sin marco | La pantalla de la tele y la aplicación comparten piezas | Al empezar el editor de tableros |

- El estado de cada campaña se guarda entero, con registro de sucesos y 50 instantáneas para deshacer. Una campaña muy larga hará crecer cada guardado.
- Un solo proceso atiende cada campaña. No se puede repartir entre servidores todavía.
- Los dados salen de `crypto.randomInt` en el servidor.
- Lo secreto no se marca: se quita en `dominio/vista.ts` antes de enviar.
- Contraste de reglas: SRD de Fate Condensado en fate-srd.com, consultado el 29 de diciembre de 2026.
- Atribución: tomada de una copia citada en GitHub, porque la página oficial remite al propio SRD. **Contrástala con el documento oficial antes de publicar.**
