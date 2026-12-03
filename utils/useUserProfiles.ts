"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, documentId, onSnapshot, query, where, type Unsubscribe } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";

type UserProfile = { name: string; picture?: string };
type Profiles = Record<string, UserProfile>;

// Firestore accepts up to 30 document IDs in one "in" query.
const batchSize = 30;

export function useUserProfiles(uids: (string | undefined)[]): Profiles {
  const idsKey = useMemo(
    () => JSON.stringify([...new Set(uids.filter(uid => typeof uid === "string" && uid && !uid.includes("/")))].sort()),
    [uids],
  );
  const [users, setUsers] = useState<Profiles>({});

  useEffect(() => {
    const ids: string[] = JSON.parse(idsKey);
    let active = true;
    const subscriptions: Unsubscribe[] = [];
    setUsers({});
    for (let offset = 0; offset < ids.length; offset += batchSize) {
      const batch = ids.slice(offset, offset + batchSize);
      const authors = query(collection(db, "users"), where(documentId(), "in", batch));
      subscriptions.push(onSnapshot(authors, result => {
        if (!active) return;
        setUsers(previous => {
          const next = { ...previous };
          for (const uid of batch) delete next[uid];
          result.forEach(doc => {
            const { name, picture } = doc.data();
            next[doc.id] = { name, picture };
          });
          return next;
        });
      }, error => console.error("작성자 정보를 불러오지 못했습니다.", error)));
    }
    return () => {
      active = false;
      subscriptions.forEach(stop => stop());
    };
  }, [idsKey]);
  return users;
}
