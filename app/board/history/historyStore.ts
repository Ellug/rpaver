import { doc, runTransaction, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";

export function createHistoryDocument(firstCandidate: number) {
  return runTransaction(db, async transaction => {
    for (let id = firstCandidate; Number.isSafeInteger(id); id++) {
      const header = doc(db, "history", String(id));
      const content = doc(db, "history_content", `content_${id}`);
      const [headerSnapshot, contentSnapshot] = await Promise.all([
        transaction.get(header), transaction.get(content),
      ]);
      if (headerSnapshot.exists() || contentSnapshot.exists()) continue;
      transaction.set(header, {
        id, date: "새문서", title: "새문서", contentId: content.id,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      transaction.set(content, { docId: id, content: "새문서" });
      return id;
    }
    throw new Error("문서 번호를 할당할 수 없습니다.");
  });
}

export function saveHistoryContent(id: number, original: string, text: string) {
  const header = doc(db, "history", String(id));
  const content = doc(db, "history_content", `content_${id}`);
  return runTransaction(db, async transaction => {
    const current = await transaction.get(content);
    const savedText = current.data()?.content ?? "";
    if (savedText !== original && savedText !== text) return false;
    transaction.set(content, { docId: id, content: text }, { merge: true });
    transaction.update(header, { updatedAt: serverTimestamp() });
    return true;
  });
}

export function deleteHistoryDocument(id: number) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "history", String(id)));
  batch.delete(doc(db, "history_content", `content_${id}`));
  return batch.commit();
}
