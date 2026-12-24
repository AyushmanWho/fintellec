import {
  Award,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  Clapperboard,
  Flame,
  Gem,
  Gift,
  HeartPulse,
  Home,
  Layers,
  Leaf,
  Lightbulb,
  Megaphone,
  Package,
  Plane,
  Receipt,
  Shield,
  Shirt,
  ShoppingCart,
  Smartphone,
  Target,
  Trophy,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type DashboardIconOption = {
  id: string;
  label: string;
  Icon: LucideIcon;
};

export const BUDGET_ICON_OPTIONS: readonly DashboardIconOption[] = [
  { id: "utensils", label: "Food & dining", Icon: Utensils },
  { id: "plane", label: "Travel", Icon: Plane },
  { id: "book", label: "Studying", Icon: BookOpen },
  { id: "shirt", label: "Clothing", Icon: Shirt },
  { id: "film", label: "Entertainment", Icon: Clapperboard },
  { id: "home", label: "Housing", Icon: Home },
  { id: "health", label: "Health", Icon: HeartPulse },
  { id: "gift", label: "Gifts", Icon: Gift },
  { id: "bulb", label: "Utilities", Icon: Lightbulb },
  { id: "cart", label: "Groceries", Icon: ShoppingCart },
  { id: "briefcase", label: "Work", Icon: Briefcase },
  { id: "package", label: "Deliveries", Icon: Package },
  { id: "megaphone", label: "Events", Icon: Megaphone },
  { id: "receipt", label: "Bills", Icon: Receipt },
  { id: "building", label: "Campus", Icon: Building2 },
  { id: "layers", label: "Other", Icon: Layers },
  { id: "banknote", label: "Cash", Icon: Banknote },
  { id: "car", label: "Commute", Icon: Car },
  { id: "smartphone", label: "Tech & phone", Icon: Smartphone },
] as const;

const ACHIEVEMENT_ICON_MAP: Record<string, LucideIcon> = {
  gem: Gem,
  trophy: Trophy,
  target: Target,
  leaf: Leaf,
  "check-circle": CheckCircle2,
  flame: Flame,
  zap: Zap,
  shield: Shield,
  award: Award,
};

const BUDGET_ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  BUDGET_ICON_OPTIONS.map((o) => [o.id, o.Icon]),
);

/**
 * Maps legacy emoji strings (from prior localStorage/Firestore records) to clean Lucide icon IDs
 * so zero emojis ever appear in the rendered UI.
 */
const LEGACY_EMOJI_TO_ID: Record<string, string> = {
  "\u{1F354}": "utensils",
  "\u2708\uFE0F": "plane",
  "\u2708": "plane",
  "\u{1F4DA}": "book",
  "\u{1F455}": "shirt",
  "\u{1F3AC}": "film",
  "\u{1F3E0}": "home",
  "\u{1F48A}": "health",
  "\u{1F381}": "gift",
  "\u{1F4A1}": "bulb",
  "\u{1F6D2}": "cart",
  "\u{1F4BC}": "briefcase",
  "\u{1F4E6}": "package",
  "\u{1F4E3}": "megaphone",
  "\u{1F9FE}": "receipt",
  "\u{1F3E2}": "building",
  "\u2728": "layers",
  "\u{1F4B8}": "banknote",
  "\u{1F697}": "car",
  "\u{1F4F1}": "smartphone",
  "\u{1F48E}": "gem",
  "\u{1F3C6}": "trophy",
  "\u{1F3AF}": "target",
  "\u{1F33F}": "leaf",
  "\u{1F525}": "flame",
  "\u26A1": "zap",
  "\u{1F6E1}\uFE0F": "shield",
  "\u{1F6E1}": "shield",
  "\u{1F3C5}": "award",
};

export function normalizeIconKey(raw: string | undefined | null): string {
  if (!raw) return "layers";
  const trimmed = raw.trim();
  if (BUDGET_ICON_MAP[trimmed] || ACHIEVEMENT_ICON_MAP[trimmed]) return trimmed;
  if (LEGACY_EMOJI_TO_ID[trimmed]) return LEGACY_EMOJI_TO_ID[trimmed];
  return "layers";
}

export function DashboardGlyph({
  name,
  size = 15,
  className = "",
}: {
  name?: string | null;
  size?: number;
  className?: string;
}) {
  const key = normalizeIconKey(name);
  const IconComp = BUDGET_ICON_MAP[key] ?? ACHIEVEMENT_ICON_MAP[key] ?? Layers;
  return <IconComp size={size} strokeWidth={1.8} className={className} aria-hidden="true" />;
}
