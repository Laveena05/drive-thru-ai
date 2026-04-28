export type MenuSize = "small" | "medium" | "large";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  emoji: string;
  prices: Partial<Record<MenuSize, number>> & { default?: number };
  hasSizes: boolean;
  aliases: string[];
}

export interface CartItem {
  id: string;
  itemId: string;
  name: string;
  size: MenuSize | null;
  quantity: number;
  unitPrice: number;
}

export interface PendingItem {
  itemId: string;
  name: string;
  quantity: number;
}

export const MENU: MenuItem[] = [
  {
    id: "burger",
    name: "Burger",
    description: "Classic juicy beef burger",
    emoji: "🍔",
    prices: { default: 120 },
    hasSizes: false,
    aliases: ["burger", "burgers", "hamburger", "hamburgers", "cheeseburger"],
  },
  {
    id: "apple-pie",
    name: "Apple Pie",
    description: "Warm cinnamon apple pie",
    emoji: "🥧",
    prices: { default: 90 },
    hasSizes: false,
    aliases: ["apple pie", "apple pies", "pie", "pies"],
  },
  {
    id: "fries",
    name: "Fries",
    description: "Golden crispy french fries",
    emoji: "🍟",
    prices: { small: 80, medium: 110, large: 140 },
    hasSizes: true,
    aliases: ["fries", "fry", "french fries", "chips"],
  },
  {
    id: "coke",
    name: "Coke",
    description: "Ice cold Coca-Cola",
    emoji: "🥤",
    prices: { small: 70, medium: 95, large: 120 },
    hasSizes: true,
    aliases: ["coke", "cola", "coca cola", "coca-cola", "pepsi", "soda", "soft drink"],
  },
  {
    id: "coffee",
    name: "Coffee",
    description: "Freshly brewed hot coffee",
    emoji: "☕",
    prices: { small: 90, medium: 120, large: 150 },
    hasSizes: true,
    aliases: ["coffee", "coffees", "cappuccino", "latte", "espresso"],
  },
];

export function getMenuItem(itemId: string): MenuItem | undefined {
  return MENU.find((m) => m.id === itemId);
}

export function getMenuItemPrice(itemId: string, size: MenuSize | null): number {
  const item = getMenuItem(itemId);
  if (!item) return 0;
  if (!item.hasSizes) return item.prices.default ?? 0;
  if (!size) return item.prices.medium ?? item.prices.default ?? 0;
  return item.prices[size] ?? item.prices.default ?? 0;
}

export function formatPrice(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}

export function getCartTotal(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function getCartItemCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function getPriceRange(item: MenuItem): string {
  if (!item.hasSizes) return formatPrice(item.prices.default ?? 0);
  const small = item.prices.small ?? 0;
  const large = item.prices.large ?? 0;
  return `${formatPrice(small)} - ${formatPrice(large)}`;
}
