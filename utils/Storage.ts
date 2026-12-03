import { getDownloadURL, listAll, ref } from "firebase/storage";
import { storage } from "@/libs/firebaseConfig";

export async function fetchImagesFromStorage(folderPath: string): Promise<string[]> {
  const { items } = await listAll(ref(storage, folderPath));
  const urls: string[] = [];
  const batchSize = 12;
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    urls.push(...await Promise.all(batch.map(item => getDownloadURL(item))));
  }
  return urls;
}

export async function fetchFoldersFromStorage(basePath: string): Promise<string[]> {
  const { prefixes } = await listAll(ref(storage, basePath));
  return prefixes.map(folder => folder.name);
}
