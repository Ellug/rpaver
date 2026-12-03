import {
  collection, doc, documentId, getDocFromServer, getDocs, limit, orderBy, query,
  runTransaction, serverTimestamp, where, type DocumentData,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytes, type StorageReference } from "firebase/storage";
import { db, storage } from "@/libs/firebaseConfig";

export type ItemPage = { imageUrl: string; detail: string };
export type ItemContent = { name: string; category: string; pages: ItemPage[] };
export type ItemDraftPage = ItemPage & { imageFile: File | null };
export type StoredItem = { id: string; content: ItemContent };

export function readItemContent(data: DocumentData): ItemContent {
  return {
    name: data.name ?? "",
    category: data.category ?? "",
    pages: Array.isArray(data.pages) ? data.pages.map(page => ({
      imageUrl: page?.imageUrl ?? "", detail: page?.detail ?? "",
    })) : [],
  };
}

function sameContent(a: ItemContent, b: ItemContent) {
  return a.name === b.name && a.category === b.category && a.pages.length === b.pages.length
    && a.pages.every((page, i) => page.imageUrl === b.pages[i].imageUrl && page.detail === b.pages[i].detail);
}

function ownedImages(itemId: string, pages: ItemPage[]) {
  const objects = new Map<string, StorageReference>();
  for (const { imageUrl } of pages) {
    if (!imageUrl) continue;
    try {
      const image = ref(storage, imageUrl);
      if (image.bucket === ref(storage).bucket && image.fullPath.startsWith(`items/${itemId}/`)) {
        objects.set(image.fullPath, image);
      }
    } catch {
      // An older page can contain an external URL.
    }
  }
  return objects;
}

async function removeImages(images: Iterable<StorageReference>) {
  await Promise.all(Array.from(images, async image => {
    try {
      await deleteObject(image);
    } catch (error) {
      console.error("사전 이미지 정리 실패:", image.fullPath, error);
    }
  }));
}

async function nextItemNumber() {
  const ids = documentId();
  const latest = await getDocs(query(collection(db, "items"),
    where(ids, ">=", "i0"), where(ids, "<", "i:"), orderBy(ids, "desc"), limit(1)));
  const match = latest.docs[0]?.id.match(/^i(\d+)$/);
  return BigInt(match?.[1] ?? 0) + BigInt(1);
}

class ItemIdTaken extends Error {}
class ItemChanged extends Error {}

export async function saveItem(
  original: StoredItem | undefined,
  fields: Pick<ItemContent, "category" | "name">,
  pages: ItemDraftPage[],
  author: string,
) {
  let number = original ? BigInt(0) : await nextItemNumber();
  for (;;) {
    const id = original?.id ?? `i${String(number).padStart(6, "0")}`;
    const target = doc(db, "items", id);
    const uploads: StorageReference[] = [];
    const content: ItemContent = { ...fields, pages: [] };
    const uploadId = doc(collection(db, "items")).id;
    try {
      for (const [i, page] of pages.entries()) {
        let imageUrl = page.imageUrl;
        if (page.imageFile) {
          const image = ref(storage, `items/${id}/page${i + 1}_${uploadId}_${page.imageFile.name}`);
          uploads.push(image);
          await uploadBytes(image, page.imageFile);
          imageUrl = await getDownloadURL(image);
        }
        content.pages.push({ imageUrl, detail: page.detail });
      }
    } catch (error) {
      await removeImages(uploads);
      throw error;
    }

    try {
      await runTransaction(db, async transaction => {
        const current = await transaction.get(target);
        if (original) {
          if (!current.exists() || !sameContent(readItemContent(current.data()), original.content)) {
            throw new ItemChanged("다른 사용자가 사전을 수정하거나 삭제했습니다. 새로고침 후 다시 시도해 주세요.");
          }
          transaction.update(target, { ...content, updatedAt: serverTimestamp() });
        } else {
          if (current.exists()) throw new ItemIdTaken();
          transaction.set(target, { ...content, id, author, created: serverTimestamp(), updatedAt: serverTimestamp() });
        }
      });
    } catch (error) {
      if (error instanceof ItemIdTaken || error instanceof ItemChanged) {
        await removeImages(uploads);
        if (error instanceof ItemChanged) throw error;
        number++;
        const latest = await nextItemNumber();
        if (latest > number) number = latest;
        continue;
      }
      // A lost commit acknowledgement can leave a complete item on the server.
      // Preserve its files when the server is still unreachable.
      const current = await getDocFromServer(target).catch(() => null);
      const saved = current?.exists() ? readItemContent(current.data()) : null;
      if (!saved || !sameContent(saved, content) || (!original && current?.data()?.author !== author)) {
        if (current) {
          const retained = ownedImages(id, saved?.pages ?? []);
          await removeImages(uploads.filter(image => !retained.has(image.fullPath)));
        }
        throw error;
      }
    }

    if (original) {
      const previous = ownedImages(id, original.content.pages);
      for (const path of ownedImages(id, content.pages).keys()) previous.delete(path);
      await removeImages(previous.values());
    }
    return;
  }
}

export async function deleteItem(id: string) {
  const target = doc(db, "items", id);
  const pages = await runTransaction(db, async transaction => {
    const current = await transaction.get(target);
    if (!current.exists()) return [];
    const { pages } = readItemContent(current.data());
    transaction.delete(target);
    return pages;
  });
  await removeImages(ownedImages(id, pages).values());
}
