export type Item = 'driftwood' | 'compass' | 'tablet' | 'crystal' | 'emeraldRelic' | 'crystalRelic' | 'skyRelic' | 'tideRelic' | 'journal' | 'gem';
export type Settings = { music: number; sfx: number; sensitivity: number; distance: number; graphics: 'Low' | 'Medium' | 'High'; reducedMotion: boolean };
export type SaveData = {
  version: 1; island: number; position: [number, number, number]; stages: number[];
  collected: string[]; inventory: Record<string, number>; beacons: boolean[];
  abilities: string[]; xp: number; coins: number; health: number; stamina: number;
  seconds: number; discoveries: string[]; side: string[]; puzzles: Record<string,number>; scarf: string; completed: boolean;
  settings: Settings;
};
export const ISLANDS = ['Driftwood Bay', 'Emerald Wilds', 'Crystal Hollow', 'Skyreach Peaks', 'Forgotten Sanctuary'];
export const STAGES = [
  ['Speak with Captain Finn in the village', 'Gather 10 pieces of driftwood', 'Recover 3 compass fragments', 'Explore the old lighthouse', 'Restore the Tide Beacon', 'Repair the boat and sail onward'],
  ['Meet Elder Rowan', 'Find 3 ancient tablets', 'Turn the 3 guardian statues', 'Open the forest temple', 'Recover the Emerald Relic', 'Restore the Forest Beacon'],
  ['Meet Nova at the cavern entrance', 'Gather 5 energy crystals', 'Activate 3 crystal switches', 'Align 3 light mirrors', 'Recover the Crystal Relic', 'Restore the Hollow Beacon'],
  ['Meet Kael at the mountain camp', 'Repair 3 wind mechanisms', 'Reach the wind shrine', 'Recover the Sky Relic', 'Restore the Peak Beacon'],
  ['Offer the four island relics at the temple', 'Complete the Leap Trial', 'Complete the Light Trial', 'Complete the Wind Trial', 'Speak with the Ancient Keeper', 'Restore the Great Beacon']
];
export const defaultSettings = (): Settings => ({ music: .38, sfx: .65, sensitivity: .75, distance: 9, graphics: 'Medium', reducedMotion: false });
export function fresh(): SaveData {
  return { version: 1, island: 0, position: [0, 0, 17], stages: [0,0,0,0,0],
    collected: [], inventory: {}, beacons: [false,false,false,false,false],
    abilities: [], xp: 0, coins: 0, health: 100, stamina: 100, seconds: 0,
    discoveries: [], side: [], puzzles: {}, scarf: 'coral', completed: false, settings: defaultSettings() };
}
const KEY = 'echoes-lost-isles-v1';
export function load(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1 || !Array.isArray(data.stages) || !Array.isArray(data.collected) ||
        !Array.isArray(data.position) || !Array.isArray(data.beacons)) return null;
    return { ...fresh(), ...data, puzzles:data.puzzles||{}, settings: { ...defaultSettings(), ...data.settings } };
  } catch { return null; }
}
export function save(data: SaveData): void {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private browsing or quota */ }
}
export function count(data: SaveData, item: string): number { return data.inventory[item] || 0; }
export function rank(xp: number): string {
  return xp >= 750 ? 'Master Explorer' : xp >= 480 ? 'Island Guardian' : xp >= 260 ? 'Pathfinder' : xp >= 90 ? 'Wanderer' : 'Castaway';
}
