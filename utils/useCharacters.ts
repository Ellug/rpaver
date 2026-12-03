"use client";

import { useSyncExternalStore } from "react";
import { collection, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";

type CharacterSnapshot = {
  characters: Character[];
  idsByName: ReadonlyMap<string, string>;
  loading: boolean;
  failed: boolean;
};

const initial: CharacterSnapshot = { characters: [], idsByName: new Map(), loading: true, failed: false };
const listeners = new Set<() => void>();
let snapshot = initial;
let stop: Unsubscribe | undefined;

function publish(next: CharacterSnapshot) {
  snapshot = next;
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!stop) {
    stop = onSnapshot(collection(db, "character"), result => {
      const characters = result.docs.map(doc => ({ ...doc.data() as Character, id: doc.id }));
      const idsByName = new Map<string, string>();
      for (const character of characters) {
        const name = character.family ? `${character.name} ${character.family}` : character.name;
        if (!idsByName.has(name)) idsByName.set(name, character.id);
      }
      publish({ characters, idsByName, loading: false, failed: false });
    }, error => {
      console.error("캐릭터 목록을 불러오지 못했습니다.", error);
      publish({ ...initial, loading: false, failed: true });
    });
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      stop?.();
      stop = undefined;
      snapshot = initial;
    }
  };
}

const getSnapshot = () => snapshot;
const getInitial = () => initial;
const skipSubscription = () => () => {};

export function useCharacters(enabled = true) {
  return useSyncExternalStore(enabled ? subscribe : skipSubscription, enabled ? getSnapshot : getInitial, getInitial);
}
