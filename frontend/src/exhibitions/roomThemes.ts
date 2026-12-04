/**
 * Identité architecturale des six salles. Chaque salle a son volume, ses matériaux,
 * sa lumière et son œuvre centrale : on change réellement de lieu en passant d'une salle à l'autre.
 */
export type Ceiling = 'flat' | 'vault' | 'glass' | 'ribs' | 'open' | 'coffered'

export interface RoomTheme {
  key: string
  label: string
  /** Ambiance décrite au visiteur (affichée à l'entrée). */
  ambience: string
  background: string
  fog: string
  floor: string
  floorRoughness: number
  floorMetalness: number
  wall: string
  wallEmissive: string
  ceiling: Ceiling
  height: number
  ambient: number
  keyLight: string
  plinth: string
  /** Couleur de l'œuvre centrale et des liserés si différente de la salle. */
  accent?: string
}

const THEMES: Record<string, RoomTheme> = {
  tower: {
    key: 'tower', label: 'Data Center', ambience: 'Une salle des machines : grilles lumineuses, baies de calcul et flux de données.',
    background: '#03060f', fog: '#03060f', floor: '#060b18', floorRoughness: 0.25, floorMetalness: 0.7,
    wall: '#0a1226', wallEmissive: '#0b2a3d', ceiling: 'flat', height: 7, ambient: 0.35, keyLight: '#67e8f9', plinth: '#1e293b',
  },
  dome: {
    key: 'dome', label: 'Laboratoire du vivant', ambience: 'Un laboratoire clair sous une voûte blanche, autour d\'une double hélice d\'ADN.',
    background: '#dfe8f3', fog: '#dfe8f3', floor: '#e8eef6', floorRoughness: 0.15, floorMetalness: 0.1,
    wall: '#f4f7fb', wallEmissive: '#000000', ceiling: 'vault', height: 8, ambient: 0.9, keyLight: '#ffffff', plinth: '#f8fafc',
  },
  eco: {
    key: 'eco', label: 'Serre bioclimatique', ambience: 'Une serre de verre plantée d\'arbres, traversée par un canal d\'eau, autour d\'une éolienne.',
    background: '#b9dcc6', fog: '#cfe7d6', floor: '#5b6b4a', floorRoughness: 0.9, floorMetalness: 0,
    wall: '#e7f2ea', wallEmissive: '#000000', ceiling: 'glass', height: 9, ambient: 0.85, keyLight: '#fff7d6', plinth: '#d6e4d2',
  },
  hangar: {
    key: 'hangar', label: 'Hangar d\'essais', ambience: 'Un hangar industriel aux arches d\'acier, survolé par une navette à sustentation magnétique.',
    background: '#0c111b', fog: '#0c111b', floor: '#2a2f38', floorRoughness: 0.6, floorMetalness: 0.4,
    wall: '#1c2330', wallEmissive: '#000000', ceiling: 'ribs', height: 10, ambient: 0.45, keyLight: '#bfdbfe', plinth: '#334155',
  },
  observatory: {
    key: 'observatory', label: 'Observatoire', ambience: 'Une plateforme ouverte sur les étoiles, autour d\'un planétarium mécanique.',
    background: '#01020a', fog: '#01020a', floor: '#0b0d1f', floorRoughness: 0.35, floorMetalness: 0.6,
    wall: '#11132b', wallEmissive: '#1e1b4b', ceiling: 'open', height: 3.4, ambient: 0.3, keyLight: '#c4b5fd', plinth: '#1e1b4b',
  },
  agora: {
    key: 'agora', label: 'Agora', ambience: 'Une agora baignée de lumière chaude, colonnes et globe des solidarités.',
    background: '#1d140a', fog: '#2a1d0e', floor: '#5a4128', floorRoughness: 0.55, floorMetalness: 0.15,
    wall: '#e9d8b8', wallEmissive: '#000000', ceiling: 'coffered', height: 8, ambient: 0.6, keyLight: '#fcd34d', plinth: '#f5e6c8',
  },
}

export function themeFor(architecture: string): RoomTheme {
  return THEMES[architecture] ?? THEMES.tower
}

/** Les salles claires utilisent un texte sombre pour les panneaux in situ. */
export function isBright(theme: RoomTheme) {
  return ['dome', 'eco'].includes(theme.key)
}
