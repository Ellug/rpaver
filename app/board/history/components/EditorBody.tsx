"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";
import FormatText from "@/utils/FormatText";
import { deleteHistoryDocument, saveHistoryContent } from "../historyStore";

export default function EditorBody({ documentId }: { documentId: number }) {
  const [content, setContent] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ original: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => onSnapshot(doc(db, "history_content", `content_${documentId}`), snapshot => {
    setContent(snapshot.data()?.content ?? "");
  }, () => setError("문서 내용을 불러오지 못했습니다.")), [documentId]);

  async function save() {
    if (!draft || content === null) return;
    if (content !== draft.original && content !== draft.text &&
        !window.confirm("편집 중에 다른 사용자가 본문을 변경했습니다. 내 편집 내용으로 저장하시겠습니까?")) return;

    setBusy(true);
    setError("");
    try {
      if (await saveHistoryContent(documentId, content, draft.text)) setDraft(null);
      else setError("본문이 변경되었습니다. 최신 내용이 반영된 뒤 다시 저장해주세요.");
    } catch {
      setError("문서를 저장하지 못했습니다. 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("정말 삭제하시겠습니까?")) return;
    setBusy(true);
    try {
      await deleteHistoryDocument(documentId);
    } catch {
      window.alert("문서를 삭제하지 못했습니다. 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border h-[80%] border-gray-700 p-4 rounded-md relative">
      {error && <p role="alert" className="text-red-400">{error}</p>}
      {draft ? (
        <textarea
          className="w-full h-full p-2 bg-black border-none focus:outline-none resize-none"
          value={draft.text}
          onChange={event => setDraft({ ...draft, text: event.target.value })}
          disabled={busy}
          placeholder="내용을 입력하세요..."
        />
      ) : (
        <div className="p-2 h-full overflow-y-auto">
          {content === null ? (!error && "불러오는 중...") : <FormatText text={content} />}
        </div>
      )}
      <div className="mt-6 flex gap-2 justify-center">
        {draft ? (
          <>
            <button disabled={busy} className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-500" onClick={save}>저장</button>
            <button disabled={busy} className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-500" onClick={() => { setDraft(null); setError(""); }}>취소</button>
          </>
        ) : (
          <>
            <button disabled={content === null || busy} className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-500"
              onClick={() => { if (content !== null) setDraft({ original: content, text: content }); }}>수정</button>
            <button disabled={busy} className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-500" onClick={remove}>삭제</button>
          </>
        )}
      </div>
    </div>
  );
}
