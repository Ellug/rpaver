"use client";

import React, { useMemo, useState } from "react";
import { createHistoryDocument } from "../historyStore";

interface SideMenuProps {
  documents: HistoryDocType[];
  onSelect: (id: number) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  selectedId: number | null;
  ready: boolean;
}

const SideMenu: React.FC<SideMenuProps> = ({ documents, onSelect, selectedCategory, setSelectedCategory, selectedId, ready }) => {
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [viewMode, setViewMode] = useState<"date" | "title">("date"); 
  const [innerSortOrder, setInnerSortOrder] = useState<"asc" | "desc">("desc"); 

  const [creating, setCreating] = useState(false);

  const handleAddDocument = async () => {
    setCreating(true);
    try {
      const maxId = documents.reduce((max, item) => Math.max(max, item.id), 10000);
      const id = await createHistoryDocument(maxId + 1);
      setSelectedCategory("새문서");
      onSelect(id);
    } catch {
      alert("새 문서를 만들지 못했습니다. 다시 시도해주세요.");
    } finally {
      setCreating(false);
    }
  };

  const groups = useMemo(() => {
    const result = new Map<string, HistoryDocType[]>();
    for (const item of documents) {
      const category = item[viewMode];
      const group = result.get(category);
      if (group) group.push(item);
      else result.set(category, [item]);
    }
    return result;
  }, [documents, viewMode]);
  const sortField = viewMode === "date" ? "title" : "date";
  const selectedItems = [...(groups.get(selectedCategory) ?? [])].sort((a, b) =>
    innerSortOrder === "asc" ? a[sortField].localeCompare(b[sortField]) : b[sortField].localeCompare(a[sortField])
  );
  const sortedCategories = Array.from(groups.keys()).sort((a, b) => {
    if (a === "새문서") return -1;
    if (b === "새문서") return 1;
    return sortOrder === "asc" ? a.localeCompare(b) : b.localeCompare(a);
  });

  return (
    <div className="h-[calc(100vh-190px)] bg-black text-white">
      <div className="flex justify-center py-2 border border-gray-600">
        <button
          onClick={() => setViewMode(viewMode === "date" ? "title" : "date")}
          className="text-white px-2 py-1 rounded bg-gray-900 hover:bg-gray-800 text-xl"
        >
          {viewMode === "date" ? "📖 제목 기준으로 정렬" : "📅 날짜 기준으로 정렬"}
        </button>
      </div>

      <div className="flex h-full">
        <div className={`${viewMode === "date" ? "w-36" : "w-64"} p-4 border-r border-gray-700 overflow-y-auto`}>
          <div className="flex justify-between items-center mb-4">
            <div className="ml-2 flex">
              <h2 className="text-xl font-bold">{viewMode === "date" ? "날짜" : "제목"}</h2>

              <button
                onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                className="text-white px-1 py-1 rounded hover:bg-gray-900 w-8 text-sm"
              >
                {sortOrder === "asc" ? "🔽" : "🔼"}
              </button>
            </div>

            <button
              onClick={handleAddDocument}
              disabled={creating || !ready}
              className="bg-gray-900 text-white px-2 py-1 rounded hover:bg-gray-800"
            >
              ＋
            </button>
          </div>

          <ul>
            {sortedCategories.map((category) => (
              <li
                key={category}
                className={`p-2 cursor-pointer rounded text-sm ${
                  selectedCategory === category ? "bg-gray-800" : "hover:bg-gray-900"
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </li>
            ))}
          </ul>
        </div>

        <div className={`${viewMode === "date" ? "w-64" : "w-36"} p-4 border-r border-gray-700 overflow-y-auto`}>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">{viewMode === "date" ? "제목" : "날짜"}</h2>

            <button
              onClick={() => setInnerSortOrder(innerSortOrder === "asc" ? "desc" : "asc")}
              className="text-white px-1 py-1 rounded hover:bg-gray-900 w-8 text-sm"
            >
              {innerSortOrder === "asc" ? "🔽" : "🔼"}
            </button>
          </div>

          {selectedCategory ? (
            <ul>
              {selectedItems.map((doc) => (
                  <li
                    key={doc.id}
                    className={`p-2 cursor-pointer hover:bg-gray-900 rounded text-sm overflow-hidden whitespace-nowrap text-ellipsis ${
                      selectedId === doc.id ? "text-gold" : ""
                    }`}
                    onClick={() => onSelect(doc.id)}
                    style={{ maxWidth: "100%" }}
                  >
                    {viewMode === "date" ? doc.title : doc.date}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-gray-500">{viewMode === "date" ? "날짜를 선택하세요." : "제목을 선택하세요."}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default SideMenu;
