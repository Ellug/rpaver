import { getDownloadURL, list, listAll, ref, type StorageReference } from "firebase/storage";
import { storage } from "@/libs/firebaseConfig";

const urlBatchSize = 12;

async function getAlbumImageURL(item: StorageReference) {
  try {
    return await getDownloadURL(item);
  } catch (error) {
    // An image can be deleted between listing its folder and resolving its URL.
    if (error && typeof error === "object" && "code" in error && error.code === "storage/object-not-found") return null;
    throw error;
  }
}

export async function* fetchAlbumImageBatches(folderPath: string, signal: AbortSignal): AsyncGenerator<string[]> {
  const folder = ref(storage, folderPath);
  let pageToken: string | undefined;
  let hasFirstPhoto = false;
  do {
    if (signal.aborted) return;
    const page = await list(folder, { maxResults: pageToken ? 120 : urlBatchSize, pageToken });
    pageToken = page.nextPageToken;
    for (let start = 0; start < page.items.length;) {
      if (signal.aborted) return;
      const batch = page.items.slice(start, start + (hasFirstPhoto ? urlBatchSize : 1));
      start += batch.length;
      const results = await Promise.all(batch.map(getAlbumImageURL));
      if (signal.aborted) return;
      const urls = results.filter((url): url is string => url !== null);
      if (urls.length) {
        hasFirstPhoto = true;
        yield urls;
      }
    }
  } while (pageToken);
}

export async function fetchImagesFromStorage(folderPath: string): Promise<string[]> {
  const { items } = await listAll(ref(storage, folderPath));
  const urls: string[] = [];
  for (let i = 0; i < items.length; i += urlBatchSize) {
    const batch = items.slice(i, i + urlBatchSize);
    urls.push(...await Promise.all(batch.map(item => getDownloadURL(item))));
  }
  return urls;
}

export async function fetchFoldersFromStorage(basePath: string): Promise<string[]> {
  const { prefixes } = await listAll(ref(storage, basePath));
  return prefixes.map(folder => folder.name);
}
