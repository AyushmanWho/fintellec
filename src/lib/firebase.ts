import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  createInitialDashboardState,
  toISODate,
  type CategoryBudget,
  type DashboardState,
  type ExpenseRecord,
  type GoalRecord,
  type NotificationRecord,
  type WalletMovementRecord,
} from "./dashboardEngine";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || `id_${Date.now()}`;
}

export async function loadUserDashboardFromCloud(user: User): Promise<DashboardState> {
  const uid = sanitizeId(user.uid);
  const userRef = doc(db, "users", uid);
  const base = createInitialDashboardState();
  base.profile.displayName = (user.displayName || base.profile.displayName).slice(0, 80);
  base.profile.email = (user.email || base.profile.email).slice(0, 160);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  if (!userSnap.exists()) {
    // Seed initial profile & default starter records once for new account
    try {
      await setDoc(userRef, {
        uid,
        displayName: base.profile.displayName,
        email: base.profile.email,
        campus: base.profile.campus,
        profession: base.profile.profession,
        avatarStyle: base.profile.avatarStyle,
        monthlyPool: base.profile.monthlyPool,
        extraIncome: base.profile.extraIncome,
        resetDay: base.profile.resetDay,
        walletAvailable: base.wallet.available,
        walletSavings: base.wallet.savings,
        walletInvestment: base.wallet.investment,
        walletGoalsReserve: base.wallet.goalsReserve,
        walletPinHash: "",
        appLockEnabled: false,
        hideBalance: false,
        currentStreak: 1,
        bestStreak: 1,
        activeDays: 1,
        lastActiveDate: toISODate(),
        onboardingComplete: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      for (const b of base.budgets) {
        batch.set(doc(db, "users", uid, "budgets", sanitizeId(b.id)), {
          ownerId: uid,
          name: b.name.slice(0, 40),
          icon: b.icon.slice(0, 12),
          limit: b.limit,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const g of base.goals) {
        batch.set(doc(db, "users", uid, "goals", sanitizeId(g.id)), {
          ownerId: uid,
          title: g.title.slice(0, 80),
          subtitle: g.subtitle.slice(0, 120),
          saved: g.saved,
          target: g.target,
          targetDate: g.targetDate.slice(0, 16),
          custom: g.custom,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return {
        ...base,
        profile: {
          ...base.profile,
          onboardingComplete: false,
        },
        expenses: [],
        movements: [],
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    }
  }

  const d = userSnap.data();
  const loadCol = async <T,>(
    sub: string,
    mapFn: (id: string, data: Record<string, unknown>) => T,
  ): Promise<T[]> => {
    const colPath = `users/${uid}/${sub}`;
    try {
      const q = query(
        collection(db, "users", uid, sub),
        where("ownerId", "==", uid),
        orderBy("createdAt", "desc"),
        limit(100),
      );
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => mapFn(docSnap.id, docSnap.data() as Record<string, unknown>));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  };

  const [budgets, expenses, goals, movements, notifications] = await Promise.all([
    loadCol<CategoryBudget>("budgets", (id, r) => ({
      id,
      name: String(r.name ?? "Other"),
      icon: String(r.icon ?? "layers"),
      limit: Number(r.limit ?? 1500),
    })),
    loadCol<ExpenseRecord>("expenses", (id, r) => ({
      id,
      title: String(r.title ?? "Expense"),
      categoryId: String(r.categoryId ?? "other"),
      amount: Number(r.amount ?? 0),
      paymentMode: (r.paymentMode as ExpenseRecord["paymentMode"]) ?? "UPI",
      date: String(r.date ?? toISODate()),
      notes: String(r.notes ?? ""),
    })),
    loadCol<GoalRecord>("goals", (id, r) => ({
      id,
      title: String(r.title ?? "Goal"),
      subtitle: String(r.subtitle ?? ""),
      saved: Number(r.saved ?? 0),
      target: Number(r.target ?? 5000),
      targetDate: String(r.targetDate ?? ""),
      custom: Boolean(r.custom),
    })),
    loadCol<WalletMovementRecord>("walletMovements", (id, r) => ({
      id,
      type: (r.type as WalletMovementRecord["type"]) ?? "add",
      fromBucket: (r.fromBucket as WalletMovementRecord["fromBucket"]) ?? "external",
      toBucket: (r.toBucket as WalletMovementRecord["toBucket"]) ?? "available",
      amount: Number(r.amount ?? 0),
      note: String(r.note ?? ""),
      date: String(r.date ?? toISODate()),
    })),
    loadCol<NotificationRecord>("notifications", (id, r) => ({
      id,
      title: String(r.title ?? "Alert"),
      body: String(r.body ?? ""),
      read: Boolean(r.read),
      timestamp: "Synced",
    })),
  ]);

  return {
    profile: {
      displayName: String(d.displayName ?? base.profile.displayName),
      email: String(d.email ?? base.profile.email),
      campus: String(d.campus ?? base.profile.campus),
      profession: (d.profession as DashboardState["profile"]["profession"]) ?? "Student",
      avatarStyle: (d.avatarStyle as DashboardState["profile"]["avatarStyle"]) ?? "notionists",
      monthlyPool: Number(d.monthlyPool ?? 18000),
      extraIncome: Number(d.extraIncome ?? 0),
      resetDay: Number(d.resetDay ?? 1),
      hideBalance: Boolean(d.hideBalance),
      currentStreak: Number(d.currentStreak ?? 1),
      bestStreak: Number(d.bestStreak ?? 1),
      activeDays: Number(d.activeDays ?? 1),
      lastActiveDate: String(d.lastActiveDate ?? toISODate()),
      onboardingComplete: Boolean(d.onboardingComplete),
    },
    budgets: budgets.length > 0 ? budgets : base.budgets,
    expenses,
    goals,
    wallet: {
      available: Number(d.walletAvailable ?? 0),
      savings: Number(d.walletSavings ?? 0),
      investment: Number(d.walletInvestment ?? 0),
      goalsReserve: Number(d.walletGoalsReserve ?? 0),
      pinHash: String(d.walletPinHash ?? ""),
      appLockEnabled: Boolean(d.appLockEnabled),
    },
    movements,
    notifications: notifications.length > 0 ? notifications : base.notifications,
  };
}

export async function cloudUpdateProfileAction(
  uid: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, "users", safeUid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudAddExpense(uid: string, exp: ExpenseRecord): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(exp.id);
  const path = `users/${safeUid}/expenses/${safeId}`;
  try {
    await setDoc(doc(db, "users", safeUid, "expenses", safeId), {
      ownerId: safeUid,
      title: exp.title.slice(0, 120),
      categoryId: sanitizeId(exp.categoryId).slice(0, 64),
      amount: exp.amount,
      paymentMode: exp.paymentMode,
      date: exp.date.slice(0, 10),
      notes: exp.notes.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudDeleteExpense(uid: string, expenseId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(expenseId);
  const path = `users/${safeUid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", safeUid, "expenses", safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudSaveBudget(uid: string, budget: CategoryBudget): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(budget.id);
  const path = `users/${safeUid}/budgets/${safeId}`;
  try {
    await setDoc(doc(db, "users", safeUid, "budgets", safeId), {
      ownerId: safeUid,
      name: budget.name.slice(0, 40),
      icon: budget.icon.slice(0, 12),
      limit: budget.limit,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudCreateGoal(uid: string, goal: GoalRecord): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(goal.id);
  const path = `users/${safeUid}/goals/${safeId}`;
  try {
    await setDoc(doc(db, "users", safeUid, "goals", safeId), {
      ownerId: safeUid,
      title: goal.title.slice(0, 80),
      subtitle: goal.subtitle.slice(0, 120),
      saved: goal.saved,
      target: goal.target,
      targetDate: goal.targetDate.slice(0, 16),
      custom: goal.custom,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudUpdateGoalSaved(
  uid: string,
  goalId: string,
  saved: number,
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(goalId);
  const path = `users/${safeUid}/goals/${safeId}`;
  try {
    await updateDoc(doc(db, "users", safeUid, "goals", safeId), {
      saved,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteGoal(uid: string, goalId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(goalId);
  const path = `users/${safeUid}/goals/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", safeUid, "goals", safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudAddWalletMovement(
  uid: string,
  mov: WalletMovementRecord,
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(mov.id);
  const path = `users/${safeUid}/walletMovements/${safeId}`;
  try {
    await setDoc(doc(db, "users", safeUid, "walletMovements", safeId), {
      ownerId: safeUid,
      type: mov.type,
      fromBucket: mov.fromBucket,
      toBucket: mov.toBucket,
      amount: mov.amount,
      note: mov.note.slice(0, 140),
      date: mov.date.slice(0, 10),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
