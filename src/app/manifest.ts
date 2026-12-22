import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tebak Nada — Game Tebak Lagu',
    short_name: 'Tebak Nada',
    description:
      'Game tebak lagu acak dengan bar durasi bertahap (0,5 dtk, 1 dtk, 2 dtk, 5 dtk, 10 dtk, 16 dtk) yang nyaman di HP.',
    start_url: '/',
    display: 'standalone',
    background_color: '#131210',
    theme_color: '#131210',
    orientation: 'portrait',
    lang: 'id',
  };
}
