/**
 * The shop: wardrobe items for the pet and upgrades for the tank (the water orb).
 * Items unlock at a level, then cost coins. Coins are *earned* from the drink log
 * (see achievements.ts) and never stored; the only stored shop state is what was
 * spent and what you own / wear / have switched on. This module has no runtime
 * imports so store.ts can use parseShop without a cycle.
 */

export type Slot = 'head' | 'face' | 'neck';

export const SLOTS: { id: Slot; label: string }[] = [
  { id: 'head', label: 'Head' },
  { id: 'face', label: 'Face' },
  { id: 'neck', label: 'Neck' },
];

export const WARDROBE = [
  { id: 'bowtie', name: 'Bow tie', slot: 'neck', level: 2, cost: 60, icon: '🎀', blurb: 'Dapper for every splash' },
  { id: 'cap', name: 'Sailor cap', slot: 'head', level: 3, cost: 120, icon: '⚓', blurb: 'Ready to set sail' },
  { id: 'scarf', name: 'Cozy scarf', slot: 'neck', level: 5, cost: 180, icon: '🧣', blurb: 'Warm stripes for cold water' },
  { id: 'bow', name: 'Big ribbon', slot: 'head', level: 6, cost: 200, icon: '🎀', blurb: 'A bow as big as a fin' },
  { id: 'specs', name: 'Round specs', slot: 'face', level: 8, cost: 280, icon: '👓', blurb: 'For reading the tide charts' },
  { id: 'shades', name: 'Sunglasses', slot: 'face', level: 10, cost: 350, icon: '🕶️', blurb: 'Too cool for dry land' },
  { id: 'flower', name: 'Flower crown', slot: 'head', level: 14, cost: 450, icon: '🌸', blurb: 'Fresh blooms from the reef' },
  { id: 'crown', name: 'Royal crown', slot: 'head', level: 20, cost: 800, icon: '👑', blurb: 'Ruler of the seven puddles' },
] as const satisfies readonly { id: string; name: string; slot: Slot; level: number; cost: number; icon: string; blurb: string }[];

export const TANK = [
  { id: 'seaweed', name: 'Seaweed', level: 3, cost: 100, icon: '🌿', blurb: 'Swaying green strands' },
  { id: 'coral', name: 'Coral', level: 5, cost: 200, icon: '🪸', blurb: 'A bright pink reef' },
  { id: 'castle', name: 'Sandcastle', level: 9, cost: 320, icon: '🏰', blurb: 'A tiny home on the sand' },
  { id: 'chest', name: 'Treasure chest', level: 12, cost: 450, icon: '💰', blurb: 'Sparkly gold inside' },
  { id: 'glow', name: 'Glowing water', level: 16, cost: 600, icon: '✨', blurb: 'Shimmering sparkles everywhere' },
  { id: 'gold', name: 'Golden rim', level: 25, cost: 1000, icon: '🥇', blurb: 'A gleaming gold tank' },
] as const satisfies readonly { id: string; name: string; level: number; cost: number; icon: string; blurb: string }[];

export type WearId = (typeof WARDROBE)[number]['id'];
export type TankId = (typeof TANK)[number]['id'];
export type ItemId = WearId | TankId;
export type ShopItem = (typeof WARDROBE)[number] | (typeof TANK)[number];

/** What the pet has on: at most one item per slot. */
export type Wear = Partial<Record<Slot, WearId>>;

export type Shop = {
  spent: number;      // coins spent so far (balance = earned − spent, shown never below 0)
  owned: ItemId[];    // everything bought
  wear: Wear;         // equipped wardrobe items
  tank: TankId[];     // owned tank upgrades that are switched on
};

/** Coins it costs to revive a pet that fainted from overdrinking. */
export const REVIVE_COST = 20;

export const emptyShop: Shop = { spent: 0, owned: [], wear: {}, tank: [] };

export const isWearId = (v: unknown): v is WearId => WARDROBE.some((w) => w.id === v);
export const isTankId = (v: unknown): v is TankId => TANK.some((t) => t.id === v);
const isItemId = (v: unknown): v is ItemId => isWearId(v) || isTankId(v);

export function itemInfo(id: ItemId): ShopItem {
  return (WARDROBE as readonly ShopItem[]).concat(TANK).find((i) => i.id === id)!;
}

export function wearInfo(id: WearId) {
  return WARDROBE.find((w) => w.id === id)!;
}

/**
 * Validate stored / imported shop state. Lenient like the pet id: unknown items
 * (e.g. from a newer app version) are dropped instead of rejecting the backup, and
 * you can only wear or switch on what you own.
 */
export function parseShop(raw: unknown): Shop {
  if (!raw || typeof raw !== 'object') return { ...emptyShop, wear: {} };
  const r = raw as Partial<Record<keyof Shop, unknown>>;
  const spent = typeof r.spent === 'number' && Number.isFinite(r.spent) ? Math.max(0, Math.min(1e7, Math.round(r.spent))) : 0;
  const owned = Array.isArray(r.owned) ? [...new Set(r.owned.filter(isItemId))] : [];
  const wear: Wear = {};
  if (r.wear && typeof r.wear === 'object') {
    for (const { id: slot } of SLOTS) {
      const w = (r.wear as Record<string, unknown>)[slot];
      if (isWearId(w) && owned.includes(w) && wearInfo(w).slot === slot) wear[slot] = w;
    }
  }
  const tank = Array.isArray(r.tank) ? [...new Set(r.tank.filter(isTankId))].filter((t) => owned.includes(t)) : [];
  return { spent, owned, wear, tank };
}

/** Coins you can spend. Never negative, even if the log shrank after buying (removed drinks, restored backup). */
export function balance(earned: number, shop: Shop): number {
  return Math.max(0, earned - shop.spent);
}

export type BuyCheck = { ok: true } | { ok: false; reason: 'owned' | 'locked' | 'coins' };

export function canBuy(item: ShopItem, shop: Shop, earned: number, level: number): BuyCheck {
  if (shop.owned.includes(item.id)) return { ok: false, reason: 'owned' };
  if (level < item.level) return { ok: false, reason: 'locked' };
  if (balance(earned, shop) < item.cost) return { ok: false, reason: 'coins' };
  return { ok: true };
}

/**
 * Buy an item and put it on / switch it on. Returns the new shop state, or null if
 * it can't be bought. The result is an absolute value (not "+cost"), so a double tap
 * that replays the same patch can't charge twice.
 */
export function buy(item: ShopItem, shop: Shop, earned: number, level: number): Shop | null {
  if (!canBuy(item, shop, earned, level).ok) return null;
  const next: Shop = { ...shop, spent: shop.spent + item.cost, owned: [...shop.owned, item.id] };
  return isWearId(item.id) ? equip(next, item.id) : { ...next, tank: [...next.tank, item.id as TankId] };
}

/** Wear an owned item (replacing whatever was in its slot), or take it off if it's already on. */
export function equip(shop: Shop, id: WearId): Shop {
  if (!shop.owned.includes(id)) return shop;
  const slot = wearInfo(id).slot;
  const wear = { ...shop.wear };
  if (wear[slot] === id) delete wear[slot];
  else wear[slot] = id;
  return { ...shop, wear };
}

/** Switch an owned tank upgrade on or off. */
export function toggleTank(shop: Shop, id: TankId): Shop {
  if (!shop.owned.includes(id)) return shop;
  return { ...shop, tank: shop.tank.includes(id) ? shop.tank.filter((t) => t !== id) : [...shop.tank, id] };
}
