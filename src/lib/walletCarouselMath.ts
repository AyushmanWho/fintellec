export interface CardRolodexTransform {
  x: number;
  y: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  opacity: number;
  brightness: number;
  zIndex: number;
  frontness: number; // 0 (deepest in pocket) -> 1 (elevated front card)
}

export interface WalletCardModel {
  id: "pass" | "savings" | "budget" | "growth";
  eyebrow: string;
  shortLabel: string;
  title: string;
  lastFour: string;
  metricLabel: string;
  metricValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  footerNote: string;
  theme: "titanium" | "emerald" | "gold" | "pearl";
  chipFinish: "gold" | "silver";
  lightInk: boolean;
}

/**
 * Computes tight, physical 3D Rolodex / vertical-wheel kinematics so cards revolve
 * cleanly inside the sculpted leather wallet width instead of drifting sideways.
 * - angle = 0: Frontmost card elevated cleanly out of the leather pocket lip.
 * - angle = PI/2: Rising & arching gracefully back over the deck.
 * - angle = PI: Tucked deepest in the rear wallet slot.
 * - angle = 3*PI/2: Stepping smoothly upward toward the front slot.
 */
export function computeCardOrbitTransform(
  cardIndex: number,
  totalCards: number,
  phaseRad: number,
): CardRolodexTransform {
  const safeTotal = Math.max(1, totalCards);
  const angle = phaseRad + (cardIndex * Math.PI * 2) / safeTotal;

  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const frontness = (cosA + 1) / 2; // 0..1

  // Tight horizontal micro-fan (±34px) so cards stay authentically nested in the wallet
  const x = Math.round(sinA * 34 * 10) / 10 || 0;
  // Front card sits proudest at -48px; transitioning cards arc cleanly up (-74px on rise) and nest to +22px in back
  const arcLift = Math.max(0, sinA) * 26;
  const y = Math.round((24 - frontness * 72 - arcLift) * 10) / 10 || 0;
  const scale = Math.round((0.84 + frontness * 0.16) * 1000) / 1000;
  const rotateX = Math.round((-sinA * 10) * 10) / 10 || 0;
  const rotateY = Math.round((-sinA * 14) * 10) / 10 || 0;
  const rotateZ = Math.round((sinA * 4.5) * 10) / 10 || 0;
  // Keep cards solid opaque; subtle depth shading gives physical metallic thickness
  const opacity = Math.round((0.94 + frontness * 0.06) * 1000) / 1000;
  const brightness = Math.round((0.76 + frontness * 0.24) * 1000) / 1000;
  const zIndex = Math.round(12 + frontness * 28);

  return {
    x,
    y,
    scale,
    rotateX,
    rotateY,
    rotateZ,
    opacity,
    brightness,
    zIndex,
    frontness: Math.round(frontness * 1000) / 1000,
  };
}

export function getFrontCardIndex(totalCards: number, phaseRad: number): number {
  let bestIdx = 0;
  let bestFront = -1;
  for (let i = 0; i < totalCards; i++) {
    const t = computeCardOrbitTransform(i, totalCards, phaseRad);
    if (t.frontness > bestFront) {
      bestFront = t.frontness;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function buildWalletDeck(params: {
  name: string;
  campus: string;
  monthlyPool: number;
}): WalletCardModel[] {
  const cleanName = params.name.trim() || "Ayushman Gupta";
  const cleanCampus = params.campus.trim() || "Delhi · Semester 6";
  const pool = Math.max(1000, Math.round(Number.isFinite(params.monthlyPool) ? params.monthlyPool : 18000));
  const safeDaily = Math.round((pool * 0.68) / 30);
  const ringFenced = Math.round(pool * 0.32);
  const months = 36;
  const r = 0.12 / 12;
  const sip3Yr = Math.round(ringFenced * (((Math.pow(1 + r, months) - 1) / r) * (1 + r)));

  const inr = (v: number) => `₹${v.toLocaleString("en-IN")}`;

  return [
    {
      id: "pass",
      eyebrow: "Fintellec Titanium",
      shortLabel: "Titanium",
      title: cleanName,
      lastFour: "4821",
      metricLabel: "Monthly pool",
      metricValue: inr(pool),
      secondaryLabel: "Safe pace",
      secondaryValue: `${inr(safeDaily)}/d`,
      footerNote: cleanCampus,
      theme: "titanium",
      chipFinish: "gold",
      lightInk: true,
    },
    {
      id: "savings",
      eyebrow: "Savings Reserve",
      shortLabel: "Savings",
      title: "Protected Vault",
      lastFour: "9042",
      metricLabel: "Ring-fenced",
      metricValue: inr(ringFenced),
      secondaryLabel: "Saved ratio",
      secondaryValue: "32% kept",
      footerNote: "Auto-protected monthly",
      theme: "emerald",
      chipFinish: "silver",
      lightInk: true,
    },
    {
      id: "budget",
      eyebrow: "Campus Gold",
      shortLabel: "Budgets",
      title: "5 Monthly Caps",
      lastFour: "3170",
      metricLabel: "Budget status",
      metricValue: "Healthy",
      secondaryLabel: "5s check",
      secondaryValue: "Armed",
      footerNote: "Food · Travel · Study",
      theme: "gold",
      chipFinish: "gold",
      lightInk: false,
    },
    {
      id: "growth",
      eyebrow: "Pearl SIP",
      shortLabel: "Growth",
      title: "3-Year Compounding",
      lastFour: "7719",
      metricLabel: "Projected value",
      metricValue: inr(sip3Yr),
      secondaryLabel: "Index SIP",
      secondaryValue: "12% p.a.",
      footerNote: "Financial IQ active",
      theme: "pearl",
      chipFinish: "gold",
      lightInk: false,
    },
  ];
}
