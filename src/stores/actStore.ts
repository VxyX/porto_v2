import { writable } from 'svelte/store';

/** Currently visible Act stage: 1 = Hero, 2 = About/Experience/Skills, 3 = Projects, 4 = Contact/Footer */
export const activeAct = writable<number>(1);

export const SECTION_TO_ACT: Record<string, number> = {
  beranda: 1,
  tentang: 2,
  pengalaman: 2,
  keterampilan: 2,
  proyek: 3,
  kontak: 4,
};

export function getStageElement(act: number): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.getElementById(`act-${act}`);
}
