"use client";

import { useRouter } from "next/navigation";
import { db } from "@/libs/firebaseConfig";
import { collection, getDocs } from "firebase/firestore";
import LoadingModal from "@/components/LoadingModal";
import { makeHighlighter, searchExcerpt } from "@/utils/searchText";
import { useSearchData } from "./useSearchData";

const infoFields = [
  { label: "칭호", key: "title" },
  { label: "국적", key: "country" },
  { label: "소속", key: "party" },
  { label: "취미", key: "hobby" },
  { label: "무기", key: "weapon" },
  { label: "특기", key: "talent" },
  { label: "능력", key: "skill" },
] as const;

async function loadCharacters() {
  const snapshot = await getDocs(collection(db, "character_detail"));
  return snapshot.docs.map(document => {
    const item = document.data() as CharacterDetail;
    const searchable = [item.name, item.family, ...infoFields.map(({ key }) => item[key]), item.detail].join(" ").toLowerCase();
    return { item, id: document.id, searchable };
  });
}

export default function CharacterResults({ queryText }: { queryText: string }) {
  const { data, failed, retry } = useSearchData(loadCharacters);
  const router = useRouter();
  if (failed) return <button onClick={retry}>검색 결과를 불러오지 못했습니다. 다시 시도</button>;
  if (!data) return <LoadingModal />;

  const terms = queryText.trim().toLowerCase().split(/\s+/);
  const results = data.filter(({ searchable }) => terms.every(term => searchable.includes(term)));
  const highlight = makeHighlighter(queryText);
  if (!queryText.trim() || !results.length) return <p>검색 결과가 없습니다.</p>;

  return (
    <ul className="text-white">
      {results.map(({ id, item }) => (
        <li key={id} className="p-6 border-t border-gray-500 border-opacity-80 shadow-md hover:bg-gray-900 hover:bg-opacity-70 transition cursor-pointer"
          onClick={() => router.push(`/board/character/detail/${encodeURIComponent(id)}`)}>
          <h3 className="text-2xl font-bold mb-4">{highlight(`${item.name ?? ""} ${item.family ?? ""}`)}</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {infoFields.map(({ label, key }) => item[key] && (
              <p key={key}><strong>{label}:</strong> {highlight(item[key])}</p>
            ))}
          </div>
          <p className="mt-4 text-md leading-relaxed">{highlight(searchExcerpt(item.detail ?? "", queryText))}</p>
        </li>
      ))}
    </ul>
  );
}
