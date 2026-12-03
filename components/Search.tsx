"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search as SearchIcon, ChevronDown } from "lucide-react";
import { searchCategories } from "@/utils/searchCategories";

export default function Search({ onNavigate }: { onNavigate: () => void }) {
  const [category, setCategory] = useState<string>(searchCategories[0].value);
  const [searchTerm, setSearchTerm] = useState("");
  const router = useRouter();

  return (
    <form
      role="search"
      className="relative flex items-center border border-gray-300 bg-white rounded-full shadow-md px-3 py-1 text-black w-full max-w-[600px]"
      onSubmit={event => {
        event.preventDefault();
        if (!searchTerm.trim()) return;
        router.push(`/search/${encodeURIComponent(searchTerm)}?category=${encodeURIComponent(category)}`);
        onNavigate();
      }}
    >
      <div className="relative">
        <select
          aria-label="검색 범위"
          className="appearance-none py-2 pl-2 pr-7 text-gray-700 bg-white rounded-l-full hover:bg-gray-100"
          value={category}
          onChange={event => setCategory(event.target.value)}
        >
          {searchCategories.map(item => <option key={item.value} value={item.value}>{item.name}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" />
      </div>
      <input
        type="search"
        aria-label="검색어"
        placeholder="검색어를 입력하세요..."
        className="min-w-0 flex-grow px-2 py-1"
        value={searchTerm}
        onChange={event => setSearchTerm(event.target.value)}
      />
      <button type="submit" aria-label="검색" className="p-2 text-gray-500 hover:text-gray-700">
        <SearchIcon aria-hidden="true" className="w-5 h-5" />
      </button>
    </form>
  );
}
