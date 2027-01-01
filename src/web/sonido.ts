import type { Vista } from '../dominio/tipos';
/** Voz y ambiente en ordenadores y móviles. El ambiente baja mientras alguien habla. */
export const crearSonido = () => {
  const voz = new Audio(), amb = new Audio(); amb.loop = true; let id = '', vol = .4, suena = '', iniciado = false, bloqueado = false, al: () => void = () => undefined; const ajusta = (): void => { amb.volume = Math.max(0, Math.min(1, vol * (voz.paused ? 1 : .3))); }; for (const e of ['play', 'pause', 'ended']) voz.addEventListener(e, ajusta);
  const toca = (a: HTMLAudioElement): void => { a.play().then(() => { if (bloqueado) { bloqueado = false; al(); } }, (e: Error) => { if (e.name === 'NotAllowedError' && !bloqueado) { bloqueado = true; al(); } }); };
  return {
    /** Lo que ya sonaba al entrar o al encender el sonido no se repite. */
    pon: (v: Vista, si: boolean): void => { const s = v.sonido, u = si ? v.ambiente?.url ?? '' : ''; vol = v.ambiente?.vol ?? .4; ajusta(); if (u !== suena) { suena = u; if (u) { amb.src = u; toca(amb); } else amb.pause(); } const nuevo = !!s && s.id !== id && iniciado; id = s?.id ?? ''; iniciado = true; if (!s || !si) { voz.pause(); return; } if (nuevo) { voz.src = s.url; toca(voz); } },
    reintenta: (): void => { if (suena) toca(amb); if (voz.src && id) toca(voz); }, get bloqueado(): boolean { return bloqueado; }, avisa: (f: () => void): void => { al = f; }, cierra: (): void => { voz.pause(); amb.pause(); },
  };
};
