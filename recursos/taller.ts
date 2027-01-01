import { deArchivo, dibujaMapa, ESTILOS, situa } from '../src/web/mapa'; import { dibujaPlano } from '../src/web/planos'; import { genera } from '../src/dominio/generador'; import { transforma } from '../src/web/voz'; import { cambia, aWav } from '../src/web/onda';
Object.assign(window, { deArchivo, dibujaMapa, ESTILOS, situa, dibujaPlano, genera, transforma, cambia, aWav });
