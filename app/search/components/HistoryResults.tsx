"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";
import { formatCreatedAt } from "@/utils/FormatKoreaTime";
import LoadingModal from "@/components/LoadingModal";
import { makeHighlighter, searchExcerpt } from "@/utils/searchText";
import { useSearchData } from "./useSearchData";

async function loadHistory() {
  const snapshot = await getDocs(collection(db, "history"));
  return snapshot.docs.map(document => {
    const data = document.data();
    return {
      id: document.id,
      title: String(data.title ?? ""),
      date: String(data.date || "날짜 없음"),
      updatedAt: formatCreatedAt(data.updatedAt),
    };
  });
}

function HistoryPreview({ id, query }: { id: string; query: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [content, setContent] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const snapshot = await getDoc(doc(db, "history_content", `content_${id}`));
        if (active) setContent(snapshot.data()?.content ?? "");
      } catch {
        if (active) setFailed(true);
      }
    }
    let observer: IntersectionObserver | undefined;
    if (paragraph.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          observer?.disconnect();
          load();
        }
      }, { rootMargin: "400px" });
      observer.observe(paragraph.current);
    } else {
      load();
    }
    return () => { active = false; observer?.disconnect(); };
  }, [id, attempt]);

  return (
    <p ref={paragraph} className="mt-4 text-md leading-relaxed">
      {failed ? <button onClick={event => {
        event.stopPropagation();
        setFailed(false);
        setAttempt(value => value + 1);
      }}>본문을 불러오지 못했습니다. 다시 시도</button> : makeHighlighter(query)(searchExcerpt(content, query))}
    </p>
  );
}

export default function HistoryResults({ queryText }: { queryText: string }) {
  const { data, failed, retry } = useSearchData(loadHistory);
  const router = useRouter();
  if (failed) return <button onClick={retry}>검색 결과를 불러오지 못했습니다. 다시 시도</button>;
  if (!data) return <LoadingModal />;

  const query = queryText.toLowerCase();
  const results = data.filter(item => item.title.toLowerCase().includes(query));
  const highlight = makeHighlighter(queryText);
  if (!query.trim() || !results.length) return <p>검색 결과가 없습니다.</p>;

  return (
    <ul className="text-white">
      {results.map(item => (
        <li key={item.id} className="p-6 border-t border-gray-500 border-opacity-80 shadow-md hover:bg-gray-900 hover:bg-opacity-70 transition cursor-pointer"
          onClick={() => {
            sessionStorage.setItem("selectedData", JSON.stringify({ id: Number(item.id), date: item.date }));
            router.push("/board/history");
          }}>
          <h3 className="text-2xl font-bold mb-2 flex justify-start gap-8 items-center">
            <span>{highlight(item.title)}</span>
            <span className="text-gray-300 text-sm">{item.date}</span>
          </h3>
          <HistoryPreview id={item.id} query={queryText} />
          <p className="text-xs text-gray-500">마지막 수정 날짜: {item.updatedAt}</p>
        </li>
      ))}
    </ul>
  );
}
