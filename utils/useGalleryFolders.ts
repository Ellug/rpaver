import { useEffect, useState } from "react";
import { fetchFoldersFromStorage } from "./Storage";

export function useGalleryFolders(path: string) {
  const [folders, setFolders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    fetchFoldersFromStorage(path)
      .then(names => { if (active) setFolders(names); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, attempt]);

  return { folders, setFolders, loading, failed, retry: () => setAttempt(value => value + 1) };
}
