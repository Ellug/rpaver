import type { User } from "firebase/auth";
import { doc, runTransaction, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "./firebaseConfig";

export interface UserData {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  created: Timestamp;
  lastLogin: Timestamp;
  admin: boolean;
}

export function loadProfile(user: User) {
  const userRef = doc(db, "users", user.uid);
  const signInMillis = Date.parse(user.metadata.lastSignInTime ?? "");
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(userRef);
    const signIn = Number.isFinite(signInMillis) ? Timestamp.fromMillis(signInMillis) : null;
    if (snapshot.exists()) {
      const { previousLogin, ...stored } = snapshot.data();
      const profile = { ...stored, uid: user.uid } as UserData;
      const lastLogin = profile.lastLogin instanceof Timestamp ? profile.lastLogin : null;
      if (previousLogin !== undefined && lastLogin && (!signIn || signIn.toMillis() <= lastLogin.toMillis())) {
        // A restored (or older device) session must not advance the login history.
        return { profile, prevLogin: previousLogin instanceof Timestamp ? previousLogin : null };
      }

      // Older profiles recorded visits as lastLogin and have no previousLogin field.
      const currentLogin = lastLogin && signIn && lastLogin.toMillis() > signIn.toMillis()
        ? lastLogin : signIn ?? Timestamp.now();
      transaction.update(userRef, { lastLogin: currentLogin, previousLogin: lastLogin });
      return {
        profile: { ...profile, lastLogin: currentLogin },
        prevLogin: lastLogin,
      };
    }

    const now = Timestamp.now();
    const profile: UserData = {
      uid: user.uid, email: user.email ?? "",
      name: user.email?.split("@")[0] || "New User",
      picture: "", created: now, lastLogin: signIn ?? now, admin: false,
    };
    transaction.set(userRef, { ...profile, created: serverTimestamp(), previousLogin: null });
    return { profile, prevLogin: null };
  });
}
