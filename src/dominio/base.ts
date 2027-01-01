import type { Campana, Escena, Ficha, PerfilVoz, Reglas, Tablero } from './tipos';
export const vozNueva = (): PerfilVoz => ({ tono: 0, velocidad: 1, caracter: 'limpio', eco: 0 });
export const escenaNueva = (id: string): Escena => ({ id, t: '', leer: '', secreto: '', img: null, aspectos: [], zonas: [], pnjs: [], voz: null, ambiente: null, tablero: null });
export const tableroNuevo = (id: string): Tablero => ({ id, t: '', w: 1600, h: 1000, img: null, publica: null, credito: '', fuente: null, estilo: '', lugares: [], fichas: {}, tapas: [], trazos: [], rejilla: 0, libre: true });
const H: [string, string, string][] = [
  ['academicismo', 'Academicismo', 'Saber de libros, historia y ciencia'], ['atletismo', 'Atletismo', 'Correr, saltar, trepar, esquivar'], ['averiguar', 'Averiguar', 'Buscar con método y atar cabos'], ['combatir', 'Combatir', 'Pelear cuerpo a cuerpo'],
  ['conducir', 'Conducir', 'Llevar cualquier vehículo'], ['contactos', 'Contactos', 'Conocer a la persona adecuada'], ['conocimiento', 'Saber oculto', 'Lo que no sale en los libros'], ['disparar', 'Disparar', 'Atacar a distancia'], ['empatia', 'Empatía', 'Leer a las personas'],
  ['enganar', 'Engañar', 'Mentir, fingir, distraer'], ['fisico', 'Físico', 'Fuerza y aguante'], ['oficio', 'Oficio', 'Fabricar, reparar, sabotear'], ['percepcion', 'Percepción', 'Darse cuenta a tiempo'], ['provocar', 'Provocar', 'Asustar o sacar de quicio'],
  ['recursos', 'Recursos', 'Dinero y medios'], ['robar', 'Robar', 'Cerraduras, bolsillos y alarmas'], ['sigilo', 'Sigilo', 'Que no te vean'], ['simpatia', 'Simpatía', 'Caer bien y convencer'], ['voluntad', 'Voluntad', 'Aguantar la presión'],
];
/** Reglas de partida, basadas en Fate Condensado. Los nombres en español son propios. */
export const reglasBase = (): Reglas => ({
  n: 'Fate Condensado', habilidades: H.map(([id, n, nota]) => ({ id, n, nota })), piramide: [[4, 1], [3, 2], [2, 3], [1, 4]],
  escala: { '8': 'Legendario', '7': 'Épico', '6': 'Fantástico', '5': 'Excelente', '4': 'Enorme', '3': 'Bueno', '2': 'Aceptable', '1': 'Normal', '0': 'Mediocre', '-1': 'Pobre', '-2': 'Terrible', '-3': 'Catastrófico', '-4': 'Espantoso' },
  recuperacion: 3, proezasGratis: 3,
  pistas: [{ id: 'fisico', n: 'Estrés físico', hab: 'fisico', base: 3 }, { id: 'mental', n: 'Estrés mental', hab: 'voluntad', base: 3 }],
  consecuencias: [{ id: 'leve', n: 'Leve', valor: 2 }, { id: 'moderada', n: 'Moderada', valor: 4 }, { id: 'grave', n: 'Grave', valor: 6 }], pistasEsenciales: true,
});
export const fichaNueva = (id: string, clase: 'pj' | 'pnj', n: string, r: Reglas): Ficha => ({
  id, clase, n, desc: '', img: null, dueno: null, aspectos: clase === 'pj' ? ['Concepto principal', 'Complicación', 'Relación', 'Libre', 'Libre'].map((c, i) => ({ id: `${id}-a${i}`, t: '', clase: c, gratis: 0 })) : [],
  habs: {}, proezas: [], destino: clase === 'pj' ? r.recuperacion : 0, recuperacion: r.recuperacion, marcas: {}, consecuencias: [], zona: null, fuera: false, notas: '', alias: '', revelado: clase === 'pj', enEscena: false, secreto: '', voz: vozNueva(), frases: [],
});
export const campanaNueva = (id: string, n: string, codigo: string, master: { id: string; n: string }): Campana => ({
  id, n, codigo, v: 0, miembros: [{ ...master, rol: 'master' }], reglas: reglasBase(), fichas: [], escenas: [], escena: null, papeles: [], relojes: [], conflicto: null, accion: null, historial: [], forzar: [],
  destinoMaster: 0, pantalla: { k: 'portada' }, mensajes: [], masterLee: true, sesion: 0, pausa: false, hora: '', medios: [], tableros: [], tablero: null, ambiente: null, sonido: null, tutorial: null, peticiones: [], ia: null,
});
/** Completa campañas guardadas con versiones anteriores. */
export const alDia = (c: Campana): Campana => ({ ...c, medios: c.medios ?? [], tableros: c.tableros ?? [], tablero: c.tablero ?? null, ambiente: c.ambiente ?? null, sonido: c.sonido ?? null, tutorial: c.tutorial ?? null, peticiones: c.peticiones ?? [], ia: c.ia ?? null, fichas: c.fichas.map(f => ({ ...f, voz: f.voz ?? vozNueva(), frases: f.frases ?? [] })), escenas: c.escenas.map(e => ({ ...escenaNueva(e.id), ...e })) });
