import { useEffect, useState } from "react";

export function useSearchData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    load().then(result => {
      if (active) setData(result);
    }).catch(error => {
      console.error("검색 데이터를 불러오지 못했습니다.", error);
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [load, attempt]);

  return { data, failed, retry: () => setAttempt(value => value + 1) };
}
