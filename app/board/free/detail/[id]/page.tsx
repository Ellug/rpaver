"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { db, storage } from "@/libs/firebaseConfig";
import { collection, doc, getDoc, getDocsFromServer, query, where, updateDoc, increment, arrayUnion, runTransaction } from "firebase/firestore";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfiles } from "@/utils/useUserProfiles";
import { Check, Edit, ThumbsDown, ThumbsUp, Trash, X } from "lucide-react";
import { readPostContent } from "@/utils/postContent";
import { isOwnedPostImage } from "@/utils/usePostImages";
import LoadingModal from "@/components/LoadingModal";
import { deleteObject, ref } from "firebase/storage";

type Comment = {
  id: string;
  authorUid: string;
  content: string;
  createdAt: number;
};

type Post = {
  id: string;
  title: string;
  content: string;
  authorUid: string;
  views: number;
  likes: string[];
  dislikes: string[];
  comments: Comment[];
  createdAt: number;
};

export default function PostDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { userData } = useAuth();

  const [post, setPost] = useState<Post | null>(null);
  const authorIds = React.useMemo(() => post ? [post.authorUid, ...post.comments.map(comment => comment.authorUid)] : [], [post]);
  const users = useUserProfiles(authorIds);
  const [newComment, setNewComment] = useState("");
  const [editCommentId, setEditCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    let active = true;
    setLoading(true);
    setPost(null);
    const fetchPost = async () => {
      try {
        const docRef = doc(db, "free_board", id as string);
        const docSnap = await getDoc(docRef);

        if (!active) return;
        if (!docSnap.exists()) {
          alert("게시글을 찾을 수 없습니다.");
          router.back();
          return;
        }

        const postData = docSnap.data();
        const commentsArray = Array.isArray(postData.comments) ? postData.comments : [];
        const likesArray = Array.isArray(postData.likes) ? postData.likes : [];
        const dislikesArray = Array.isArray(postData.dislikes) ? postData.dislikes : [];

        setPost({
          id: docSnap.id,
          title: postData.title,
          content: readPostContent(postData.content ?? "", Array.isArray(postData.images) ? postData.images : []),
          authorUid: postData.author,
          views: postData.views || 0,
          likes: likesArray,
          dislikes: dislikesArray,
          comments: commentsArray.sort((a, b) => a.createdAt - b.createdAt),
          createdAt: postData.createdAt?.toMillis?.() ?? 0,
        });

        // Firestore 트랜잭션으로 조회수 증가
        await updateDoc(docRef, { views: increment(1) });
      } catch (error) {
        console.error("🔥 게시글 가져오기 실패:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPost();
    return () => { active = false; };
  }, [id, router]);

  const toggleReaction = async (field: "likes" | "dislikes") => {
    if (!post || !userData || loading) return;
    const uid = userData.uid;
    const postRef = doc(db, "free_board", post.id);
    setLoading(true);
    try {
      const reactions = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(postRef);
        if (!snapshot.exists()) throw new Error("게시글이 없습니다.");
        const data = snapshot.data();
        const likes: string[] = Array.isArray(data.likes) ? data.likes : [];
        const dislikes: string[] = Array.isArray(data.dislikes) ? data.dislikes : [];
        const selected = field === "likes" ? likes : dislikes;
        const updated = { likes: likes.filter(id => id !== uid), dislikes: dislikes.filter(id => id !== uid) };
        if (!selected.includes(uid)) updated[field].push(uid);
        transaction.update(postRef, updated);
        return updated;
      });
      setPost(prev => prev?.id === post.id ? { ...prev, ...reactions } : prev);
    } catch (error) {
      console.error("게시글 반응 저장 실패:", error);
      alert("반응을 저장하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 좋아요/싫어요 여부 확인
  const isLiked = post?.likes.includes(userData?.uid || "");
  const isDisliked = post?.dislikes.includes(userData?.uid || "");

  // 게시글 삭제 (본인만 가능)
  const handleDelete = async () => {
    if (!post || !userData || loading) return;
    if (!(post.authorUid === userData?.uid || userData?.admin === true)) return alert("삭제 권한이 없습니다.");
    if (!confirm("정말 삭제하시겠습니까?")) return;
  
    setLoading(true);
  
    try {
      const postRef = doc(db, "free_board", post.id);
      const owned = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(postRef);
        if (!snapshot.exists()) return [];
        if (snapshot.get("author") !== userData.uid && !userData.admin) throw new Error("삭제 권한이 없습니다.");
        const paths: unknown = snapshot.get("ownedImagePaths");
        transaction.delete(postRef);
        return Array.isArray(paths) ? [...new Set(paths.filter(path => isOwnedPostImage(path, post.id)))] : [];
      });

      let cleanupFailed = false;
      try {
        for (let index = 0; index < owned.length; index += 30) {
          const paths = owned.slice(index, index + 30);
          const unused = new Set(paths);
          const references = await getDocsFromServer(query(collection(db, "free_board"),
            where("imagePaths", "array-contains-any", paths)));
          for (const other of references.docs) {
            for (const path of other.get("imagePaths")) unused.delete(path);
          }
          const results = await Promise.allSettled([...unused].map(path => deleteObject(ref(storage, path))));
          cleanupFailed ||= results.some(result => result.status === "rejected" && result.reason?.code !== "storage/object-not-found");
        }
      } catch {
        cleanupFailed = true;
      }
      alert(cleanupFailed ? "게시글을 삭제했습니다. 일부 첨부 파일은 저장소에 남아 있습니다." : "게시글이 삭제되었습니다.");
      router.push("/board/free");
    } catch (error) {
      console.error("🔥 게시글 삭제 실패:", error);
      alert("게시글을 삭제하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 댓글 작성
  const handleAddComment = async () => {
    if (!userData || !post) return alert("로그인이 필요합니다.");
    if (!newComment.trim() || loading) return;
    setLoading(true);
  
    try {
      const postRef = doc(db, "free_board", id as string);
      const newCommentData: Comment = {
        id: crypto.randomUUID(),
        authorUid: userData.uid,
        content: newComment,
        createdAt: Date.now(),
      };
  
      await updateDoc(postRef, {
        comments: arrayUnion(newCommentData),
      });
  
      setPost((prev) =>
        prev
          ? {
              ...prev,
              comments: [...prev.comments, newCommentData],
            }
          : null
      );
  
      setNewComment("");
    } catch (error) {
      console.error("댓글 추가 실패:", error);
      alert("댓글을 등록하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const changeComment = async (commentId: string, content?: string) => {
    if (!post || !userData || loading || (content !== undefined && !content.trim())) return;
    const postRef = doc(db, "free_board", post.id);
    setLoading(true);
    try {
      const comments = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(postRef);
        const current: Comment[] = snapshot.get("comments") ?? [];
        const target = current.find(comment => comment.id === commentId);
        if (!target || (target.authorUid !== userData.uid && !userData.admin)) {
          throw new Error("댓글을 변경할 수 없습니다.");
        }
        const updated = content === undefined ? current.filter(comment => comment.id !== commentId)
          : current.map(comment => comment.id === commentId ? { ...comment, content } : comment);
        transaction.update(postRef, { comments: updated });
        return updated;
      });
      setPost(prev => prev?.id === post.id ? { ...prev, comments } : prev);
      setEditCommentId(null);
      setEditCommentText("");
    } catch (error) {
      console.error("댓글 변경 실패:", error);
      alert("댓글을 변경하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 수정 취소
  const handleCancelEdit = () => {
    setEditCommentId(null);
    setEditCommentText("");
  };
  
  if (loading && !post) return <LoadingModal />;
  if (!post) return <p>게시글이 없습니다.</p>;

  // 유저 정보 가져오기
  const author = users[post.authorUid] || { name: "알 수 없음", picture: "/default-profile.png" };
  const isAdmin = userData?.admin === true;
  const canEdit = post.authorUid === userData?.uid || isAdmin;

  return (
    <div className="max-w-6xl mx-auto p-6 bg-gray-900 text-white rounded-lg shadow-lg">
      {loading && <LoadingModal />}

      {/* 제목 */}
      <h1 className="text-3xl font-bold">{post.title}</h1>

      <hr className="my-6 opacity-30" />

      {/* 작성자 & 조회수 */}
      <div className="flex items-center gap-3 text-gray-400 mt-8">
        <img src={author.picture || "/default-profile.png"} alt="user picture" className="w-36 h-36 rounded-xl" />
        <div className="ml-4">
          <div className="mb-4">
            <span className="text-xl text-white">{author.name}</span>
            <p className="mt-6 text-sm">조회수: {post.views}</p>
            <p className="text-sm">{new Date(post.createdAt).toLocaleString()}</p>
          </div>
        </div>

        {canEdit && (
          <div className="ml-auto mr-8 flex flex-col gap-4">
            <button onClick={() => router.push(`/board/free/edit/${id}`)} className="px-4 py-2 bg-blue-600 text-white rounded-md">
              글 수정
            </button>
            <button onClick={handleDelete} className="px-4 py-2 bg-red-600 text-white rounded-md">
              글 삭제
            </button>
          </div>
        )}
      </div>

      <hr className="my-6 opacity-30" />

      {/* 게시글 본문 */}
      <div
        className="post-content mt-12 text-lg whitespace-pre-wrap"
        dangerouslySetInnerHTML={{
          __html: post.content
            .replace(/<p>\s*<\/p>/g, "<br>") // 🔥 빈 <p></p> 태그를 <br><br>로 변환
        }}
      />

      {/* 댓글 목록 */}
      <div className="mt-8">
        <div className="flex items-center">
          <h2 className="py-4 text-xl font-bold">댓글 ({post.comments.length})</h2>

          {/* 좋아요, 싫어요 버튼 */}
          <div className="flex items-center space-x-4">
            <button onClick={() => toggleReaction("likes")} className="flex items-center px-3 py-2">
              <ThumbsUp className={`w-6 h-6 ${isLiked ? "fill-blue-500 stroke-blue-500" : "stroke-white"}`} />
              <span className="ml-2">{post.likes.length}</span>
            </button>
            
            <button onClick={() => toggleReaction("dislikes")} className="flex items-center px-3 py-2">
              <ThumbsDown className={`w-6 h-6 ${isDisliked ? "fill-red-500 stroke-red-500" : "stroke-white"}`} />
              <span className="ml-2">{post.dislikes.length}</span>
            </button>
          </div>
        </div>

        {post.comments.map((comment) => {
          const commentAuthor = users[comment.authorUid] || { name: "알 수 없음", picture: "/default-profile.png" };
          const canEditComment = comment.authorUid === userData?.uid || isAdmin;

          return (
            <div key={comment.id} className="border-t border-gray-700 py-6">
              <div className="flex items-start gap-2">
                <img src={commentAuthor.picture || "/default-profile.png"} alt="user picture" className="w-28 h-28 rounded-lg mr-4" />
                <div className="flex-1">
                  <p className="font-bold">
                    {commentAuthor.name} 
                    <span className="ml-4 text-gray-600 text-sm">
                      {new Date(comment.createdAt).toLocaleString("ko-KR")}
                    </span>
                  </p>
                  {editCommentId === comment.id ? (
                    <textarea
                      value={editCommentText}
                      onChange={(e) => setEditCommentText(e.target.value)}
                      className="w-full p-2 text-black border rounded-md mt-2"
                    />
                  ) : (
                    <p className="mt-2 text-white whitespace-pre-line">{comment.content}</p>
                  )}
                </div>
                {canEditComment && (
                  <div className="ml-auto flex gap-2">
                    {editCommentId === comment.id ? (
                      <>
                        <Check onClick={() => changeComment(comment.id, editCommentText)} className="cursor-pointer text-green-500 w-5 h-5" />
                        <X onClick={handleCancelEdit} className="cursor-pointer text-gray-500 w-5 h-5" />
                      </>
                    ) : (
                      <>
                        <Edit onClick={() => {
                          setEditCommentId(comment.id);
                          setEditCommentText(comment.content);
                        }} className="cursor-pointer text-white w-5 h-5" />
                        <Trash onClick={() => changeComment(comment.id)} className="cursor-pointer text-red-500 w-5 h-5" />
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 댓글 입력 */}
      <textarea
        value={newComment}
        onChange={(e) => setNewComment(e.target.value)}
        className="w-full p-2 mt-12 text-black border rounded-md"
        placeholder="댓글 입력..."
      />
      <div className="flex justify-end">
        <button disabled={loading} onClick={handleAddComment} className="px-4 py-2 my-4 bg-blue-600 text-white rounded-md">
          댓글 등록
        </button>
      </div>
    </div>
  );
}
