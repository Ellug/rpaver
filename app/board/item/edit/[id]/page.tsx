"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";
import ItemEditor from "@/components/ItemEditor";
import LoadingModal from "@/components/LoadingModal";
import { readItemContent, type ItemContent } from "@/utils/saveItem";

type LoadResult = { id: string; content: ItemContent } | { id: string; error: string };

export default function EditItemPage() {
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<LoadResult | null>(null);

  useEffect(() => {
    let active = true;
    getDoc(doc(db, "items", id)).then(snapshot => {
      if (active) setResult(snapshot.exists()
        ? { id, content: readItemContent(snapshot.data()) } : { id, error: "문서를 찾을 수 없습니다." });
    }).catch(error => {
      console.error("사전을 불러오지 못했습니다.", error);
      if (active) setResult({ id, error: "사전을 불러오지 못했습니다. 다시 시도해 주세요." });
    });
    return () => { active = false; };
  }, [id]);

  if (result?.id !== id) return <LoadingModal />;
  if ("error" in result) return <p role="alert" className="p-6 text-center">{result.error}</p>;
  return <ItemEditor key={id} item={result} />;
}
