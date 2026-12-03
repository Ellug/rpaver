"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";
import { formatCreatedAt } from "@/utils/FormatKoreaTime";
import FormatGuide from "@/components/FormateGuide";

interface EditorHeaderProps {
  documentId: number;
  initialTitle: string;
  initialDate: string;
  createdAt: string;
  updatedAt: string;
}

function HeaderField({ documentId, field, value, className }: {
  documentId: number; field: "title" | "date"; value: string; className: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revision = useRef(0);
  const label = field === "title" ? "제목" : "날짜";

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    const submitted = revision.current;
    setFailed(false);
    void updateDoc(doc(db, "history", String(documentId)), { [field]: text, updatedAt: serverTimestamp() })
      .then(() => {
        if (submitted === revision.current) setDraft(null);
      }).catch(() => {
        if (submitted === revision.current) {
          pending.current = text;
          setFailed(true);
        }
      });
  }, [documentId, field]);

  useEffect(() => () => flush(), [flush]);

  return (
    <>
      <input
        type="text" aria-label={label} value={draft ?? value} className={className}
        onChange={event => {
          const text = event.target.value;
          revision.current++;
          pending.current = text;
          setDraft(text);
          setFailed(false);
          clearTimeout(timer.current);
          timer.current = setTimeout(flush, 1500);
        }}
        onBlur={flush}
      />
      {failed && <button onClick={flush} className="text-sm text-red-400">{label} 저장 실패 · 다시 시도</button>}
    </>
  );
}

const EditorHeader: React.FC<EditorHeaderProps> = ({
  documentId,
  initialTitle,
  initialDate,
  createdAt,
  updatedAt,
}) => {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="flex justify-between items-center p-4">
      {/* 좌측: 제목 및 날짜 */}
      <div className="flex flex-col gap-2">
        {/* 날짜 입력 필드 */}
        <HeaderField
          documentId={documentId}
          field="date"
          value={initialDate}
          className="w-[60%] text-sm text-gray-300 bg-transparent border-none outline-none focus:ring-2 focus:ring-gray-500 px-2 rounded-md"
        />

        {/* 제목 입력 필드 */}
        <HeaderField
          documentId={documentId}
          field="title"
          value={initialTitle}
          className="md:w-[800px] text-2xl font-bold bg-transparent border-none outline-none focus:ring-2 focus:ring-gray-500 px-2 rounded-md"
        />

        <div className="flex gap-12 text-xs text-gray-500">
          <span>게시: {formatCreatedAt(createdAt)}</span>
          <span>수정: {formatCreatedAt(updatedAt)}</span>
        </div>
      </div>

      {/* 우측: 버튼 그룹 */}
      <div className="flex flex-col items-end gap-4">
        <p className="text-xs text-gray-300">※제목과 날짜를 클릭하면 수정할 수 있습니다. 수정은 실시간 반영됩니다.</p>
        {/* 도움말 버튼 */}
        <div className="relative">
          <button
            className="px-3 py-1 text-sm bg-gray-700 text-white rounded hover:bg-gray-600"
            onClick={() => setShowHelp(!showHelp)}
          >
            {showHelp ? "도움말 닫기" : "도움말"}
          </button>
          {showHelp && <FormatGuide show={showHelp} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    </div>
  );
};

export default EditorHeader;
