// Maps portfolio section IDs <-> clean URL paths (e.g. /about, /projects, /contact)

export const SECTION_TO_PATH: Record<string, string> = {
  beranda: '/',
  tentang: '/about',
  pengalaman: '/experience',
  keterampilan: '/skills',
  proyek: '/projects',
  kontak: '/contact',
};

const PATH_TO_SECTION: Record<string, string> = {
  '/': 'beranda',
  '/home': 'beranda',
  '/about': 'tentang',
  '/experience': 'pengalaman',
  '/skills': 'keterampilan',
  '/projects': 'proyek',
  '/contact': 'kontak',
};

export function getPathForSection(sectionId: string): string {
  return SECTION_TO_PATH[sectionId] ?? '/';
}

export function getSectionFromPath(pathname: string): string | null {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return PATH_TO_SECTION[normalized] ?? null;
}

export function syncUrlForSection(sectionId: string, mode: 'replace' | 'push' = 'replace') {
  if (typeof window === 'undefined') return;
  const targetPath = getPathForSection(sectionId);
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (currentPath === targetPath) return;

  try {
    if (mode === 'push') {
      window.history.pushState({ sectionId }, '', targetPath);
    } else {
      window.history.replaceState({ sectionId }, '', targetPath);
    }
  } catch {
    // Ignore History API restrictions (e.g. file:// previews)
  }
}
