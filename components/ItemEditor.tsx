"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { saveItem, type ItemDraftPage, type StoredItem } from "@/utils/saveItem";
import FormatGuide from "./FormateGuide";
import LoadingModal from "./LoadingModal";

const emptyPage: ItemDraftPage = { imageUrl: "", imageFile: null, detail: "" };

function PageImage({ page }: { page: ItemDraftPage }) {
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!page.imageFile || !imageRef.current) return;
    const preview = URL.createObjectURL(page.imageFile);
    imageRef.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [page.imageFile]);
  return <img ref={imageRef} src={page.imageUrl || undefined} alt="페이지 이미지" className="w-full h-[512px] object-contain border rounded-md" />;
}

export default function ItemEditor({ item }: { item?: StoredItem }) {
  const router = useRouter();
  const { userData } = useAuth();
  const [name, setName] = useState(item?.content.name ?? "");
  const [category, setCategory] = useState(item?.content.category ?? "");
  const [pages, setPages] = useState<ItemDraftPage[]>(() => item?.content.pages.length
    ? item.content.pages.map(page => ({ ...page, imageFile: null })) : [emptyPage]);
  const [index, setIndex] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const page = pages[index];

  const updatePage = (change: Partial<ItemDraftPage>) => {
    setPages(current => current.map((page, i) => i === index ? { ...page, ...change } : page));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    if (!userData) return alert("로그인이 필요합니다.");
    if (!category.trim() || !name.trim()) return alert("카테고리와 이름을 입력해주세요.");
    submitting.current = true;
    setSaving(true);
    try {
      await saveItem(item, { category, name }, pages, userData.uid);
      alert(item ? "사전이 수정되었습니다." : "아이템이 등록되었습니다.");
      if (window.history.length > 1) router.back();
      else router.replace("/board/item");
    } catch (error) {
      console.error("사전 저장 실패:", error);
      alert(error instanceof Error ? error.message : "저장 중 오류가 발생했습니다.");
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {saving && <LoadingModal />}
      <h1 className="text-2xl font-bold mb-4">{item ? "사전 편집" : "사전 추가"}</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="block font-medium">카테고리
          <input value={category} onChange={e => setCategory(e.target.value)} required
            className="w-full border px-3 py-2 text-black rounded-md" placeholder="카테고리 입력" />
        </label>
        <label className="block font-medium">이름
          <input value={name} onChange={e => setName(e.target.value)} required
            className="w-full border px-3 py-2 text-black rounded-md" placeholder="이름 입력" />
        </label>
        <div className="mt-4">
          <h2 className="text-lg font-bold">페이지 {index + 1}</h2>
          <div className="mt-2 relative">
            {page.imageUrl || page.imageFile ? (
              <div className="relative w-full">
                <PageImage page={page} />
                <button type="button" aria-label="이미지 제거" className="absolute top-2 right-2 bg-red-600 text-white px-2 py-1 rounded-full text-sm"
                  onClick={() => updatePage({ imageUrl: "", imageFile: null })}>✕</button>
              </div>
            ) : (
              <input type="file" accept="image/*" className="w-full border px-3 py-2 rounded-md"
                onChange={e => updatePage({ imageFile: e.target.files?.[0] ?? null })} />
            )}
          </div>
          <div className="mt-2">
            <div className="flex flex-col items-end gap-4">
              <div className="relative">
                <button type="button" onClick={() => setShowHelp(!showHelp)}
                  className="px-3 py-1 text-sm bg-gray-700 text-white rounded hover:bg-gray-600 transition">
                  {showHelp ? "도움말 닫기" : "도움말"}
                </button>
                {showHelp && <FormatGuide show={showHelp} onClose={() => setShowHelp(false)} />}
              </div>
            </div>
            <label className="block font-medium">설명
              <textarea value={page.detail} onChange={e => updatePage({ detail: e.target.value })}
                className={`w-full border px-3 py-2 text-black rounded-md resize-none ${item ? "h-32" : "h-80"}`}
                placeholder="설명 입력" />
            </label>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          {pages.map((_, i) => (
            <button key={i} type="button" onClick={() => setIndex(i)}
              className={`px-4 py-2 rounded-md ${index === i ? "bg-blue-900 text-white" : "bg-gray-800"}`}>
              {i + 1}
            </button>
          ))}
          <button type="button" aria-label="페이지 추가" className="px-4 py-2 bg-green-500 text-white rounded-md"
            onClick={() => { setPages([...pages, emptyPage]); setIndex(pages.length); }}>＋</button>
          {pages.length > 1 && (
            <button type="button" aria-label="페이지 삭제" className="px-4 py-2 bg-red-500 text-white rounded-md"
              onClick={() => { setPages(pages.filter((_, i) => i !== index)); setIndex(Math.max(0, index - 1)); }}>🗑</button>
          )}
        </div>
        <button type="submit" disabled={saving} className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-500 transition disabled:bg-gray-400">
          {saving ? "저장 중..." : item ? "수정하기" : "등록"}
        </button>
      </form>
    </div>
  );
}
