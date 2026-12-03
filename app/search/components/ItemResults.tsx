"use client";

import { useRouter } from "next/navigation";
import { db } from "@/libs/firebaseConfig";
import { collection, getDocs, Timestamp } from "firebase/firestore";
import LoadingModal from "@/components/LoadingModal";
import { makeHighlighter, searchExcerpt } from "@/utils/searchText";
import { useSearchData } from "./useSearchData";

async function loadItems() {
  const snapshot = await getDocs(collection(db, "items"));
  return snapshot.docs.map(document => {
    const data = document.data();
    const name: string = data.name ?? "";
    const category: string = data.category ?? "";
    const details: string[] = Array.isArray(data.pages)
      ? data.pages.flatMap(page => typeof page?.detail === "string" ? [page.detail] : [])
      : [];
    const searchable = [name, category, ...details].join(" ").toLowerCase();
    const created = data.created instanceof Timestamp ? data.created.toDate().toLocaleDateString("ko-KR") : "날짜 없음";
    return { id: document.id, name, category, details, searchable, created };
  });
}

export default function ItemResults({ queryText }: { queryText: string }) {
  const router = useRouter();
  const { data, failed, retry } = useSearchData(loadItems);
  if (failed) return <button onClick={retry}>검색 결과를 불러오지 못했습니다. 다시 시도</button>;
  if (!data) return <LoadingModal />;

  const query = queryText.trim().toLowerCase();
  const terms = query.split(/\s+/);
  const results = data.filter(({ searchable }) => terms.every(term => searchable.includes(term)));
  const highlight = makeHighlighter(queryText);
  if (!query || !results.length) return <p>검색 결과가 없습니다.</p>;

  return (
    <ul className="text-white">
      {results.map(item => {
        const detail = item.details.find(text => text.toLowerCase().includes(query)) ?? "";
        return (
          <li key={item.id} className="p-6 border-t border-gray-500 border-opacity-80 shadow-md hover:bg-gray-900 hover:bg-opacity-70 transition cursor-pointer"
            onClick={() => router.push(`/board/item/detail/${encodeURIComponent(item.id)}`)}>
            <h3 className="text-2xl font-bold mb-4">{highlight(item.name)}</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <p><strong>카테고리:</strong> {highlight(item.category)}</p>
              <p><strong>등록일:</strong> {item.created}</p>
            </div>
            <p className="mt-4 text-md leading-relaxed">{highlight(searchExcerpt(detail, queryText))}</p>
          </li>
        );
      })}
    </ul>
  );
}
