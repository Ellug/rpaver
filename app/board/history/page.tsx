"use client";

import React, { useState, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import Editor from "./components/Editor";
import SideMenu from "./components/SideMenu";
import { db } from "@/libs/firebaseConfig";

const Page: React.FC = () => {
  const [documents, setDocuments] = useState<HistoryDocType[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Firestore 실시간 업데이트 감지 (history 컬렉션)
  useEffect(() => {
    return onSnapshot(collection(db, "history"), { includeMetadataChanges: true }, snapshot => {
      setReady(!snapshot.metadata.fromCache);
      if (!snapshot.docChanges().length) return;
      const docs = snapshot.docs.map(item => {
        const data = item.data();
        return { ...data, id: Number(data.id ?? item.id), date: data.date ?? "", title: data.title ?? "" };
      }) as HistoryDocType[];
      setDocuments(docs.filter(item => Number.isSafeInteger(item.id)));
    }, () => { setReady(false); setLoadError(true); });
  }, []);

  useEffect(() => {
    const storedData = sessionStorage.getItem("selectedData");
    if (!storedData) return;
    sessionStorage.removeItem("selectedData");
    try {
      const selection = JSON.parse(storedData);
      const id = Number(selection?.id);
      if (Number.isSafeInteger(id)) setSelectedId(id);
      if (typeof selection?.date === "string") setSelectedCategory(selection.date);
    } catch {
      // Ignore stale navigation state from older sessions.
    }
  }, []);

  return (
    <div className="flex h-[calc(100vh-130px)]">
      {loadError && <p role="alert">문서 목록을 불러오지 못했습니다. 페이지를 새로고침해주세요.</p>}
      <SideMenu ready={ready} documents={documents} onSelect={setSelectedId} selectedCategory={selectedCategory} setSelectedCategory={setSelectedCategory} selectedId={selectedId} />
      <Editor document={documents.find((doc) => doc.id === selectedId) || null} />
    </div>
  );
};

export default Page;
