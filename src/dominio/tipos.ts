export type Id = string;
export type Rol = 'master' | 'jugador' | 'espectador';

// ---------- reglas (editables por campaña)
export interface Habilidad { id: Id; n: string; nota?: string }
export interface PistaEstado { id: Id; n: string; /** habilidad que añade casillas */ hab: Id | null; base: number }
export interface TipoConsecuencia { id: Id; n: string; valor: number }
export interface Reglas {
  n: string;
  habilidades: Habilidad[];
  /** cuántas habilidades por nivel, de mayor a menor: [[4,1],[3,2],[2,3],[1,4]]. Vacía: libre */
  piramide: [number, number][];
  escala: Record<string, string>;
  recuperacion: number;
  proezasGratis: number;
  pistas: PistaEstado[];
  consecuencias: TipoConsecuencia[];
  pistasEsenciales: boolean;
}

// ---------- personajes
export interface Aspecto { id: Id; t: string; clase?: string; gratis: number; /** solo lo ve el máster */ oculto?: boolean; efimero?: boolean }
export interface Proeza { id: Id; n: string; t: string; hab?: Id; accion?: TipoAccion | 'defender'; bono?: number }
export interface Consecuencia { id: Id; tipo: Id; t: string; tratada: boolean; /** conflicto en que se sufrió */ conflicto?: Id }
export interface Ficha {
  id: Id; clase: 'pj' | 'pnj'; n: string; desc: string; img: string | null; dueno: Id | null;
  aspectos: Aspecto[]; habs: Record<Id, number>; proezas: Proeza[];
  destino: number; recuperacion: number; marcas: Record<Id, number>; consecuencias: Consecuencia[];
  zona: Id | null; fuera: boolean; notas: string;
  // solo PNJ
  alias: string; revelado: boolean; enEscena: boolean; secreto: string;
  voz: PerfilVoz; frases: Frase[];
}
/** Cómo suena un personaje. Tono en semitonos; velocidad y tono son independientes. */
export interface PerfilVoz { tono: number; velocidad: number; caracter: Caracter; eco: number }
export type Caracter = 'limpio' | 'telefono' | 'radio' | 'fantasma' | 'monstruo' | 'cueva';
export interface Frase { id: Id; t: string; voz: string | null }

// ---------- escena
export interface Zona { id: Id; n: string; aspectos: Aspecto[] }
export interface Escena { id: Id; t: string; leer: string; secreto: string; img: string | null; aspectos: Aspecto[]; zonas: Zona[]; pnjs: Id[]; voz: string | null; ambiente: string | null; tablero: Id | null }

// ---------- medios y tableros
export interface Medio { id: Id; t: string; clase: 'imagen' | 'audio' | 'video'; url: string; credito: string }
export interface Lugar { id: Id; n: string; x: number; y: number; desc: string; img: string | null; visible: boolean; secreto: string; escena: Id | null; tablero: Id | null }
export interface Trazo { id: Id; k: 'linea' | 'area' | 'texto'; p: [number, number][]; c: string; g: number; t: string }
export interface Tapa { id: Id; x: number; y: number; w: number; h: number }
export interface Tablero {
  id: Id; t: string; w: number; h: number; img: string | null; /** la misma imagen con las zonas tapadas ya pintadas: es la única que reciben los jugadores */ publica: string | null; credito: string; /** datos del mapa real, para poder cambiarle el estilo */ fuente: string | null; estilo: string;
  lugares: Lugar[]; fichas: Record<Id, [number, number]>; tapas: Tapa[]; trazos: Trazo[]; rejilla: number; libre: boolean;
}
export interface Papel { id: Id; t: string; txt: string; para: 'nadie' | 'todos' | Id[]; /** dónde se encuentra: la IA solo lo conoce en esa escena */ escena?: Id | null }
export interface RelojFate { id: Id; n: string; total: number; val: number; publico: boolean }
export interface Conflicto { id: Id; ronda: number; turno: Id | null; hechos: Id[]; participan: Id[]; /** puntos que cobra cada uno al acabar por invocaciones en su contra */ deuda: Record<Id, number> }

// ---------- acciones con dados
export type TipoAccion = 'superar' | 'ventaja' | 'atacar';
export type Lado = 'a' | 'd';
export interface Tirada { quien: Id; hab: Id | null; nivel: number; dados: number[]; bonos: { n: string; v: number }[]; repetidas: number }
export type Desenlace = 'fallo' | 'empate' | 'exito' | 'estilo';
export interface Accion {
  id: Id; tipo: TipoAccion; que: string; a: Tirada; objetivo: Id | null; dif: number; d: Tirada | null;
  fase: 'defensa' | 'ajuste' | 'dano' | 'hecha';
  pista: Id; usados: string[]; desenlace: Desenlace | null; margen: number; golpe: number; secreta: boolean;
}
export interface Forzar { id: Id; para: Id; aspecto: string; t: string; ofrece: number }

/** Tirada que quien dirige pide a un personaje. */
export interface Peticion { id: Id; para: Id; hab: Id | null; accion: 'superar' | 'ventaja'; dif: number; que: string }
/** La campaña la dirige una IA. Quien la puso en marcha juega como los demás, sin ver secretos. */
export interface DireccionIA { anfitrion: Id; marcha: boolean; acabada: boolean; memoria: string[] }
export interface EstadoIA { piensa: boolean; aviso: string; /** dólares, solo para quien la puso en marcha */ gasto: number | null; tope: number | null; turnos: number }

export type Pantalla = { k: 'portada' } | { k: 'negro' } | { k: 'escena' } | { k: 'texto'; t: string; txt: string } | { k: 'retrato'; id: Id } | { k: 'papel'; id: Id } | { k: 'tablero' } | { k: 'video'; url: string } | { k: 'imagen'; url: string };

// ---------- conversación
export type Como = { k: 'yo' } | { k: 'pj'; id: Id } | { k: 'pnj'; id: Id } | { k: 'narrador' };
export interface Mensaje { id: Id; canal: string; autor: Id; como: Como; /** nombre e imagen tal como se vieron al enviarlo */ n: string; img: string | null; txt: string; ts: number; borrado?: boolean; /** en privados entre jugadores: si el máster podía leerlo cuando se envió */ vm: boolean; audio?: { url: string; s: number } }

export interface Miembro { id: Id; n: string; rol: Rol }
export interface Campana {
  id: Id; n: string; codigo: string; v: number; miembros: Miembro[]; reglas: Reglas; fichas: Ficha[]; escenas: Escena[]; escena: Id | null;
  papeles: Papel[]; relojes: RelojFate[]; conflicto: Conflicto | null; accion: Accion | null; historial: Accion[]; forzar: Forzar[];
  destinoMaster: number; pantalla: Pantalla; mensajes: Mensaje[]; masterLee: boolean; sesion: number; pausa: boolean; hora: string;
  medios: Medio[]; tableros: Tablero[]; tablero: Id | null; ambiente: { url: string; vol: number } | null; /** voz que suena ahora */ sonido: { id: Id; url: string; t: string } | null; /** órdenes ya probadas en el tutorial; null si no es un tutorial */ tutorial: string[] | null;
  peticiones: Peticion[]; ia: DireccionIA | null;
}

/** Lo que recibe un dispositivo: la misma forma, sin lo que no puede ver. */
export interface Vista extends Omit<Campana, 'codigo'> { codigo: string | null; yo: { id: Id; rol: Rol | 'pantalla'; pj: Id | null }; conectados: Id[]; pantallas: number; /** alguna pantalla reproduce el sonido */ audio: boolean; deshacer: string | null; estadoIA: EstadoIA | null }
export class ErrorRegla extends Error {}
