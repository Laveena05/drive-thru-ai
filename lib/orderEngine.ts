import {
  CartItem,
  MenuItem,
  MenuSize,
  MENU,
  PendingItem,
  getMenuItem,
  getMenuItemPrice,
} from "./menu";

export interface ParseResult {
  reply: string;
  updatedCart: CartItem[];
  pendingItem: PendingItem | null;
  confirmed: boolean;
  cancelled: boolean;
}

interface ParsedItem {
  itemId: string;
  name: string;
  size: MenuSize | null;
  quantity: number;
  hasSizes: boolean;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  couple: 2,
  pair: 2,
};

const SIZE_SYNONYMS: Record<string, MenuSize> = {
  small: "small",
  little: "small",
  tiny: "small",
  mini: "small",
  s: "small",
  medium: "medium",
  regular: "medium",
  standard: "medium",
  normal: "medium",
  mid: "medium",
  m: "medium",
  large: "large",
  big: "large",
  jumbo: "large",
  xl: "large",
  l: "large",
};

const CONFIRM_PHRASES = [
  "confirm",
  "confirmed",
  "thats all",
  "that is all",
  "that's all",
  "thats it",
  "that is it",
  "that's it",
  "done",
  "im done",
  "i am done",
  "i'm done",
  "checkout",
  "check out",
  "place order",
  "place my order",
  "submit",
  "no thanks",
  "no thank you",
  "nope",
  "nothing else",
  "that will be all",
  "that'll be all",
  "thatll be all",
  "complete order",
  "finish",
  "finish order",
  "yes thats all",
  "yes that's all",
];

const CANCEL_PHRASES = [
  "cancel",
  "cancel order",
  "cancel my order",
  "clear",
  "clear cart",
  "clear order",
  "start over",
  "start again",
  "reset",
  "restart",
  "remove all",
  "empty cart",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesAnyPhrase(text: string, phrases: string[]): boolean {
  const norm = normalize(text);
  return phrases.some((p) => {
    const phrase = normalize(p);
    return norm === phrase || norm.includes(` ${phrase} `) || norm.startsWith(`${phrase} `) || norm.endsWith(` ${phrase}`) || norm === phrase;
  });
}

function parseQuantityToken(token: string): number | null {
  if (/^\d+$/.test(token)) {
    const n = parseInt(token, 10);
    if (n > 0 && n <= 99) return n;
  }
  if (NUMBER_WORDS[token] !== undefined) return NUMBER_WORDS[token];
  return null;
}

function findItemAtPosition(tokens: string[], startIdx: number): { item: MenuItem; consumed: number } | null {
  for (const item of MENU) {
    for (const alias of item.aliases) {
      const aliasTokens = alias.split(/\s+/);
      if (aliasTokens.length === 0) continue;
      let match = true;
      for (let i = 0; i < aliasTokens.length; i++) {
        const target = tokens[startIdx + i];
        if (!target) {
          match = false;
          break;
        }
        if (target !== aliasTokens[i]) {
          const stripped = target.replace(/s$/, "");
          if (stripped !== aliasTokens[i] && target !== aliasTokens[i] + "s") {
            match = false;
            break;
          }
        }
      }
      if (match) {
        return { item, consumed: aliasTokens.length };
      }
    }
  }
  return null;
}

function extractItems(text: string): ParsedItem[] {
  const norm = normalize(text);
  const tokens = norm.split(" ").filter(Boolean);
  const results: ParsedItem[] = [];

  let i = 0;
  let pendingQuantity: number | null = null;
  let pendingSize: MenuSize | null = null;

  while (i < tokens.length) {
    const token = tokens[i];

    const qty = parseQuantityToken(token);
    if (qty !== null) {
      pendingQuantity = qty;
      i++;
      continue;
    }

    if (SIZE_SYNONYMS[token]) {
      pendingSize = SIZE_SYNONYMS[token];
      i++;
      continue;
    }

    const found = findItemAtPosition(tokens, i);
    if (found) {
      const { item, consumed } = found;
      const quantity = pendingQuantity ?? 1;
      const size = item.hasSizes ? pendingSize : null;
      results.push({
        itemId: item.id,
        name: item.name,
        size,
        quantity,
        hasSizes: item.hasSizes,
      });
      pendingQuantity = null;
      pendingSize = null;
      i += consumed;
      continue;
    }

    if (token === "and" || token === "with" || token === "plus" || token === "also" || token === "the" || token === "please" || token === "get" || token === "have" || token === "want" || token === "like" || token === "id" || token === "i'd" || token === "ill" || token === "i'll" || token === "give" || token === "me") {
      i++;
      continue;
    }

    i++;
  }

  return results;
}

function extractStandaloneSize(text: string): MenuSize | null {
  const norm = normalize(text);
  const tokens = norm.split(" ").filter(Boolean);
  for (const t of tokens) {
    if (SIZE_SYNONYMS[t]) return SIZE_SYNONYMS[t];
  }
  return null;
}

function pluralize(word: string, count: number): string {
  if (count === 1) return word;
  const lower = word.toLowerCase();
  if (lower.endsWith("s") || lower.endsWith("y")) return word;
  return word + "s";
}

function quantityWord(n: number): string {
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  return words[n] ?? n.toString();
}

function describeAddition(items: ParsedItem[]): string {
  if (items.length === 0) return "";
  const parts = items.map((it) => {
    const qWord = quantityWord(it.quantity);
    const sizePart = it.size ? `${it.size} ` : "";
    const namePart = pluralize(it.name.toLowerCase(), it.quantity);
    return `${qWord} ${sizePart}${namePart}`;
  });
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1];
}

function makeCartItemId(): string {
  return `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function addItemsToCart(cart: CartItem[], items: ParsedItem[]): CartItem[] {
  const updated = [...cart];
  for (const it of items) {
    const existing = updated.find(
      (c) => c.itemId === it.itemId && c.size === it.size
    );
    const unitPrice = getMenuItemPrice(it.itemId, it.size);
    if (existing) {
      existing.quantity += it.quantity;
    } else {
      updated.push({
        id: makeCartItemId(),
        itemId: it.itemId,
        name: it.name,
        size: it.size,
        quantity: it.quantity,
        unitPrice,
      });
    }
  }
  return updated;
}

export function parseInput(
  text: string,
  cart: CartItem[],
  pending: PendingItem | null
): ParseResult {
  const trimmed = text.trim();

  if (!trimmed) {
    return {
      reply: "I didn't catch that. Could you please repeat your order?",
      updatedCart: cart,
      pendingItem: pending,
      confirmed: false,
      cancelled: false,
    };
  }

  const norm = normalize(trimmed);

  if (CANCEL_PHRASES.some((p) => norm === p || norm.includes(p))) {
    return {
      reply: "Order cancelled. Your cart is now empty. What would you like to order?",
      updatedCart: [],
      pendingItem: null,
      confirmed: false,
      cancelled: true,
    };
  }

  if (pending) {
    const size = extractStandaloneSize(trimmed);
    const moreItems = extractItems(trimmed);
    const onlySize =
      size !== null &&
      moreItems.length === 0 &&
      norm.split(" ").length <= 3;

    if (onlySize) {
      const pendingItem: ParsedItem = {
        itemId: pending.itemId,
        name: pending.name,
        size,
        quantity: pending.quantity,
        hasSizes: true,
      };
      const updated = addItemsToCart(cart, [pendingItem]);
      return {
        reply: `Got it. ${describeAddition([pendingItem])} added. Anything else?`,
        updatedCart: updated,
        pendingItem: null,
        confirmed: false,
        cancelled: false,
      };
    }
  }

  if (CONFIRM_PHRASES.some((p) => norm === p || norm.endsWith(` ${p}`) || norm.startsWith(`${p} `) || norm.includes(` ${p} `))) {
    if (cart.length === 0) {
      return {
        reply: "Your cart is empty. Please add items first before confirming.",
        updatedCart: cart,
        pendingItem: pending,
        confirmed: false,
        cancelled: false,
      };
    }
    return {
      reply: "Confirming your order now.",
      updatedCart: cart,
      pendingItem: null,
      confirmed: true,
      cancelled: false,
    };
  }

  const items = extractItems(trimmed);

  if (items.length === 0) {
    const mentionsUnknownItem = /\b(pizza|sandwich|salad|wings|nuggets|shake|milkshake|tea|water|juice|hotdog|hot dog|wrap|taco|donut|doughnut)\b/i.test(
      trimmed
    );
    if (mentionsUnknownItem) {
      return {
        reply:
          "Sorry, we currently serve burger, fries, coke, coffee and apple pie.",
        updatedCart: cart,
        pendingItem: pending,
        confirmed: false,
        cancelled: false,
      };
    }
    return {
      reply:
        "Sorry, I didn't catch that. We serve burger, fries, coke, coffee and apple pie. What would you like?",
      updatedCart: cart,
      pendingItem: pending,
      confirmed: false,
      cancelled: false,
    };
  }

  const missingSize = items.find((it) => it.hasSizes && it.size === null);
  if (missingSize) {
    const otherItems = items.filter((it) => it !== missingSize);
    let updated = cart;
    let prefix = "";
    if (otherItems.length > 0) {
      const resolved = otherItems.filter((it) => !it.hasSizes || it.size !== null);
      if (resolved.length > 0) {
        updated = addItemsToCart(cart, resolved);
        prefix = `Added ${describeAddition(resolved)}. `;
      }
    }
    const newPending: PendingItem = {
      itemId: missingSize.itemId,
      name: missingSize.name,
      quantity: missingSize.quantity,
    };
    return {
      reply: `${prefix}What size ${missingSize.name.toLowerCase()} would you like? Small, medium, or large?`,
      updatedCart: updated,
      pendingItem: newPending,
      confirmed: false,
      cancelled: false,
    };
  }

  const updated = addItemsToCart(cart, items);
  return {
    reply: `Got it. ${describeAddition(items)} added. Anything else?`,
    updatedCart: updated,
    pendingItem: null,
    confirmed: false,
    cancelled: false,
  };
}

export function generateOrderNumber(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const letter = letters[Math.floor(Math.random() * letters.length)];
  const digits = Math.floor(100 + Math.random() * 900);
  return `${letter}${digits}`;
}
