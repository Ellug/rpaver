"use client";

import React, { useMemo, useState } from "react";
import { useCharacters } from "@/utils/useCharacters";
import { useRouter } from "next/navigation";
import { makeHighlighter } from "@/utils/searchText";
import LoadingModal from "@/components/LoadingModal";
import { useYearContext } from "@/contexts/YearContext";

type SortKey = "birth" | "height" | "weight" | "chest";

// 테이블 컬럼 타입 정의
type Column =
  | { key: keyof Character; label: string; mobile?: boolean }
  | { key: "age"; label: string; value: (char: Character, currentYear: number) => string | number; mobile?: boolean };

// 테이블 컬럼 정의
const columns: Column[] = [
  { key: "birth", label: "출생", mobile: true },
  { key: "name", label: "이름", mobile: true },
  { key: "family", label: "성(가문)", mobile: true },
  { key: "title", label: "칭호" },
  {
    key: "age",
    label: "나이",
    value: (char: Character, currentYear: number) =>
      Number.isFinite(currentYear) && char.birth ? currentYear - parseInt(char.birth, 10) : "-",
  },
  { key: "gender", label: "성별" },
  { key: "unit", label: "유닛" },
  { key: "party", label: "소속" },
  { key: "skill", label: "스킬" },
  { key: "body", label: "신체" },
];

function sortValue(character: Character, key: SortKey) {
  if (key === "birth") {
    const year = Number.parseInt(character.birth, 10);
    return Number.isFinite(year) ? year : null;
  }
  const body = character.body || "";
  if (key === "chest") return body.match(/\b([A-Z])\b/)?.[1] ?? null;
  const match = body.match(key === "height" ? /(\d+)\s?cm/ : /(\d+)\s?kg/);
  return Number(match?.[1] ?? 0);
}

export default function CharacterPage() {
  const router = useRouter();
  const { characters, loading, failed } = useCharacters();
  const { currentYear, setCurrentYear } = useYearContext();
  const [yearCleared, setYearCleared] = useState(false);
  const yearInput = yearCleared ? "" : currentYear;

  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("birth");
  const [selectedSeries, setSelectedSeries] = useState<string>("전체");

  // 시리즈 목록 생성
  const seriesList = React.useMemo(() => {
    const seriesSet = new Set<string>();
  
    characters.forEach((char) => {
      if (char.series) {
        char.series.split(",").map((s) => seriesSet.add(s.trim()));
      } else {
        seriesSet.add("없음");
      }
    });
  
    // "전체"와 "없음"을 맨 위로, 나머지는 ㄱㄴㄷ 순으로 정렬
    const sortedSeries = Array.from(seriesSet).filter(s => s !== "전체" && s !== "없음").sort((a, b) => a.localeCompare(b, "ko-KR"));
    
    return ["전체", "없음", ...sortedSeries];
  }, [characters]);
    

  const sortedCharacters = useMemo(() => {
    const keyed = characters.map(character => ({ character, value: sortValue(character, sortKey) }));
    keyed.sort((a, b) => {
      if (a.value === null) return b.value === null ? 0 : 1;
      if (b.value === null) return -1;
      const comparison = typeof a.value === "number" && typeof b.value === "number"
        ? a.value - b.value : String(a.value).localeCompare(String(b.value));
      return sortOrder === "asc" ? comparison : -comparison;
    });
    return keyed.map(entry => entry.character);
  }, [characters, sortKey, sortOrder]);

  const toggleSortOrder = (key: SortKey) => {
    const newOrder = sortKey === key && sortOrder === "desc" ? "asc" : "desc";
    setSortKey(key);
    setSortOrder(newOrder);
  };
  

  // 현재 연도 변경 핸들러
  const handleYearChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = event.target.value;
    if (/^\d*$/.test(inputValue)) {
      setYearCleared(inputValue === "");
      if (inputValue) setCurrentYear(inputValue);
    }
  };

  // 시리즈 변경 핸들러
  const handleSeriesChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedSeries(event.target.value);
  };

  // 검색어 변경 핸들러
  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value.toLowerCase());
  };

  // 캐릭터 클릭 시 상세 페이지 이동
  const handleCharacterClick = (id: string) => {
    router.push(`/board/character/detail/${encodeURIComponent(id)}`);
  };

  // 등록 버튼 클릭 시 등록 페이지 이동
  const handleRegisterClick = () => {
    router.push("/board/character/add");
  };

  const highlightText = useMemo(() => makeHighlighter(searchTerm, "text-gold font-bold"), [searchTerm]);

  // 검색 & 시리즈 필터링
  const filteredCharacters = sortedCharacters.filter((char) => {
    const matchesSearch = Object.values(char).some((value) =>
      typeof value === "string" && value.toLowerCase().includes(searchTerm)
    );

    const matchesSeries =
      selectedSeries === "전체"
        ? true
        : selectedSeries === "없음"
        ? !char.series || char.series.trim() === ""
        : char.series?.split(",").map((s) => s.trim()).includes(selectedSeries);

    return matchesSearch && matchesSeries;
  });

  return (
    <div className="my-10 md:my-12 p-6">
      {loading && <LoadingModal />}
      {failed && <p role="alert">캐릭터 목록을 불러오지 못했습니다.</p>}

      {/* 정렬 & 연도 & 검색 UI */}
      <div className="flex flex-col md:flex-row md:w-[90%] max-w-[1920px] mx-auto justify-between items-center gap-4 mb-4 text-sm">
        <div className="flex flex-row gap-4">
          <div className="flex items-center">
            <label htmlFor="yearInput" className="text-gray-200 font-medium mr-2">연도:</label>
            <input
              id="yearInput"
              type="text"
              value={yearInput}
              onChange={handleYearChange}
              onBlur={() => setYearCleared(false)}
              inputMode="numeric"
              className="w-20 px-2 py-1 border border-gray-300 rounded-md text-black text-center focus:ring focus:ring-blue-200"
              placeholder="연도 입력"
            />
          </div>

          {/* 시리즈 메뉴 */}
          <div className="flex items-center">
            <label htmlFor="seriesSelect" className="text-gray-200 font-medium ml-4 mr-2">시리즈:</label>
            <select
              id="seriesSelect"
              value={selectedSeries}
              onChange={handleSeriesChange}
              className="px-2 py-1 border border-gray-300 rounded-md text-black focus:ring focus:ring-blue-200"
            >
              {seriesList.map((series) => (
                <option key={series} value={series}>{series}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <label htmlFor="searchInput" className="text-gray-200 font-medium">검색:</label>
          <input
            id="searchInput"
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-60 px-4 py-1 border border-gray-300 rounded-md text-black focus:ring focus:ring-blue-200"
            placeholder="이름, 유닛, 소속 등 검색"
            autoComplete="off"
          />
        </div>

        <div className="flex gap-2">
          <button onClick={() => toggleSortOrder("height")} className="px-4 py-2 bg-purple-900 text-white rounded-md hover:bg-purple-700 transition">
            신장 {sortKey === "height" && (sortOrder === "desc" ? "↓" : "↑")}
          </button>
          <button onClick={() => toggleSortOrder("weight")} className="px-4 py-2 bg-red-900 text-white rounded-md hover:bg-red-700 transition">
            체중 {sortKey === "weight" && (sortOrder === "desc" ? "↓" : "↑")}
          </button>
          <button onClick={() => toggleSortOrder("chest")} className="px-4 py-2 bg-yellow-900 text-white rounded-md hover:bg-yellow-700 transition">
            흉부 {sortKey === "chest" && (sortOrder === "desc" ? "↓" : "↑")}
          </button>
        </div>

        {/* 등록 버튼 (테이블 우측 상단) */}
        <button
          onClick={handleRegisterClick}
          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-500 transition"
        >
          등록
        </button>
      </div>

      <div className="overflow-x-auto text-sm">
        <table className="mx-auto w-[90%] max-w-[1920px] border border-gray-300">
          <thead>
            <tr className="bg-gray-700 text-left">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`border px-4 py-3 ${col.mobile ? "" : "hidden md:table-cell"} ${
                    col.key === "birth" ? "cursor-pointer hover:bg-gray-600" : ""
                  }`}
                  onClick={col.key === "birth" ? () => toggleSortOrder("birth") : undefined}
                >
                  {col.label}
                  {col.key === "birth" && (
                    <span className="ml-1">{sortKey === "birth" ? (sortOrder === "desc" ? "↓" : "↑") : ""}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {filteredCharacters.map((char) => (
              <tr
                key={char.id}
                className="hover:bg-gray-800 hover:text-gold cursor-pointer"
                onClick={() => handleCharacterClick(char.id)}
              >
                {columns.map((col) => (
                  <td key={col.key} className={`border px-4 py-3 ${col.mobile ? "" : "hidden md:table-cell"}`}>
                    {"value" in col
                      ? col.value(char, parseInt(yearInput, 10))
                      : highlightText(char[col.key as keyof Character] || "-")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
