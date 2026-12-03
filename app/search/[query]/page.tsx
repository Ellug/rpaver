"use client";

import { useParams, useSearchParams } from "next/navigation";
import CategorySelector from "../components/CategorySelector";
import CharacterResults from "../components/CharacterResults";
import GalleryResults from "../components/GalleryResults";
import HistoryResults from "../components/HistoryResults";
import ItemResults from "../components/ItemResults";
import { searchCategories } from "@/utils/searchCategories";


export default function SearchResults() {
  const params = useParams<{ query: string }>();
  const searchParams = useSearchParams();
  const categoryValue = searchCategories.find(category => category.value === searchParams.get("category"))?.value ?? "character";
  let queryText = params.query;
  try {
    queryText = decodeURIComponent(queryText);
  } catch {
    // Keep literal percent signs readable if the segment is already decoded.
  }

  return (
    <div className="max-w-7xl mx-auto mt-12">
      <CategorySelector currentCategory={categoryValue} />

      <h2 className="mt-6 text-xl font-semibold mb-4">🔍 <span className="font-bold text-2xl mx-2">{queryText}</span> 검색 결과</h2>

      {/* 선택된 카테고리에 따라 다른 결과 컴포넌트 렌더링 */}
      {categoryValue === "gallery" && <GalleryResults queryText={queryText} />}
      {categoryValue === "character" && <CharacterResults queryText={queryText} />}
      {categoryValue === "history" && <HistoryResults queryText={queryText} />}
      {categoryValue === "items" && <ItemResults queryText={queryText} />}
    </div>
  );
}
