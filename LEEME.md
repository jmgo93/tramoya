# Tramoya

Mesa para jugar aventuras con reglas basadas en Fate Condensado. «Tramoya» es un nombre provisional. Antes de publicar hay que comprobar que esté libre.

## Probarla en casa

1. Instala Node.js LTS (22.13 o posterior) desde nodejs.org.
2. Descomprime la carpeta. En Windows abre `INICIAR.bat`. En Mac o Linux ejecuta `./iniciar.sh`.
3. Abre `http://localhost:8090` y crea tu cuenta. Al crear la campaña, elige *La campana muda*: es un tutorial que recorre toda la mesa.
4. Los móviles de la misma wifi entran con la dirección que aparece en la ventana negra. En la tele, añade `/pantalla` a esa dirección.

No hay que instalar nada más: el programa ya va compilado en `dist`. El ordenador tiene que seguir encendido mientras jugáis.

## Jugar a distancia

GitHub Pages no sirve, porque aquí hay un servidor. Hace falta un alojamiento que admita Node o Docker, WebSocket y un disco que no se borre.

| Variable | Para qué |
|---|---|
| `PUERTO` | Puerto. Por defecto, 8090 |
| `DATOS` | Carpeta de la base de datos y las imágenes. Haz copia de seguridad de ella |
| `ORIGEN` | Dirección pública exacta, por ejemplo `https://mesa.ejemplo.es`. Obligatoria con https |
| `PROXY=1` | Solo si hay un proxy de confianza delante |
| `MAPAS=no` | Apaga la búsqueda de sitios en OpenStreetMap |
| `MAXIMO_MB` | Tamaño máximo por archivo. Por defecto, 60 |
| `ALTA=cerrada` | Impide crear cuentas nuevas. Las invitaciones siguen funcionando |

**No la abras a internet sin https:** las contraseñas viajarían sin cifrar.

Copia de seguridad: para el programa y copia la carpeta `DATOS` entera.

## Partidas dirigidas por una IA

1. Entra con la **primera cuenta** que se creó: es la que administra el servidor.
2. En la página de inicio, abre **Inteligencia artificial** y guarda tu clave de OpenAI, Anthropic, Google o DeepSeek.
3. Elige los dos modelos y los topes de gasto. Con dos claves, o con dos modelos de la misma, puedes hacer la prueba a ciegas.
4. Crea una campaña con «La campana muda» y elige **Dirige una IA y yo juego**.

- **Las claves** se guardan cifradas. El secreto para abrirlas está en `datos/secreto.clave`: no lo subas a ningún sitio ni lo mandes con una copia de la base de datos. También se leen de `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` y `DEEPSEEK_API_KEY`.
- **Topes:** antes de cada consulta se calcula por lo alto lo que puede costar. Si pasa del tope de la sesión o del mes, no se hace. Pon además un límite en la cuenta de tu proveedor.
- **Precios:** están en `src/servidor/proveedores.ts`, con fecha. Si cambian, corrígelos ahí para que el contador sea fiel.
- **Qué recibe el proveedor:** la escena en juego, las fichas, lo escrito en Escena y los privados con la IA. No recibe el chat de Mesa, los privados entre jugadores ni los secretos de escenas que no han llegado.

## Tableros, mapas y sonido

- **Mapas de sitios reales:** al buscar un sitio, el servidor consulta Nominatim y Overpass, servicios públicos y gratuitos de OpenStreetMap. Sirven para uso moderado. Si abres la plataforma a mucha gente, monta los tuyos y cambia `MAPAS_BUSCADOR` y `MAPAS_DATOS`. También puedes importar un archivo `.osm`.
- **Atribución:** no quites el texto de OpenStreetMap de los mapas. Lo exige su licencia.
- **Zonas tapadas:** se pintan en una copia de la imagen. Los jugadores solo reciben esa copia.
- **Grabar voz:** los navegadores solo dejan usar el micrófono con https o en `localhost`. Desde un móvil en la wifi de casa, sin https, no se puede grabar, pero sí subir un audio.
- **Sonido:** suena en la pantalla. Si no hay ninguna que pueda, suena en el aparato de quien dirige. Cada jugador puede activarlo en el suyo.

## Desarrollo

`npm install`, `npm run construir`, `npm run probar`. Prueba completa con navegador: `node pruebas/partida.mjs`. Necesita Chrome en `/usr/bin/google-chrome`.

| Carpeta | Contenido |
|---|---|
| `src/dominio` | Reglas, órdenes y lo que ve cada papel. Sin red ni pantalla |
| `src/servidor` | Cuentas, base de datos y tiempo real |
| `src/web` | Aplicación y pantalla para la tele |

## Licencias

This work is based on Fate Condensed (found at https://www.faterpg.com/), a product of Evil Hat Productions, LLC, developed, authored, and edited by PK Sullivan, Lara Turner, Fred Hicks, Richard Bellingham, Robert Hanz, and Sophie Lagacé, and licensed for our use under the Creative Commons Attribution 3.0 Unported license.

Fate™ is a trademark of Evil Hat Productions, LLC. Este proyecto es independiente.

Mapas: datos © colaboradores de OpenStreetMap, licencia ODbL. El mapa del tutorial sale de un extracto antiguo y no sirve para orientarse.

Voces del tutorial: Piper, modelos es_ES davefx (datos CC0) y sharvard (datos CC BY 3.0, Universidad de Edimburgo). Los dos se entrenaron a partir de la voz inglesa lessac, cuyos datos tienen condiciones propias. **Sustitúyelas antes de vender nada con ellas.**

Ilustraciones, vídeo, planos y ambientes del tutorial: hechos con código para este proyecto (`recursos/`). La historia es ficción: usa lugares reales de Encamp, pero las personas y los hechos son inventados.

Tipografías Bricolage Grotesque y Atkinson Hyperlegible: SIL Open Font License 1.1. Biblioteca `ws`: MIT.
