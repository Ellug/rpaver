"use client";

import { useEffect, useRef } from "react";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/libs/firebaseConfig";

function postImagePrefix(postId: string) {
  return `postImages/${encodeURIComponent(postId).replace(/_/g, "%5F")}_`;
}

export function isOwnedPostImage(path: unknown, postId: string): path is string {
  const prefix = postImagePrefix(postId);
  return typeof path === "string" && path.startsWith(prefix) &&
    /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}_[^/]+$/i.test(path.slice(prefix.length));
}

function sharedImagePath(url: string) {
  if (!/^(?:https?|gs):\/\//i.test(url)) return null;
  try {
    const image = ref(storage, url);
    return image.bucket === ref(storage).bucket && image.fullPath.startsWith("postImages/") ? image.fullPath : null;
  } catch {
    return null;
  }
}

export function usePostImages() {
  const pending = useRef(new Map<string, { file: File; path: string; sent?: boolean; uploadedUrl?: string }>());

  useEffect(() => {
    const images = pending.current;
    return () => {
      for (const url of images.keys()) URL.revokeObjectURL(url);
      images.clear();
    };
  }, []);

  function insertImages(postId: string, files: FileList | null, insert: (url: string) => void) {
    for (const file of Array.from(files ?? [])) {
      const preview = URL.createObjectURL(file);
      const filename = file.name.replace(/[\\/]/g, "_") || "image";
      pending.current.set(preview, { file, path: `${postImagePrefix(postId)}${crypto.randomUUID()}_${filename}` });
      insert(preview);
    }
  }

  async function preparePost(content: string) {
    const template = document.createElement("template");
    template.innerHTML = content;
    const images = new Set<string>();
    const imagePaths = new Set<string>();
    for (const image of template.content.querySelectorAll("img[src]")) {
      let url = image.getAttribute("src")!;
      if (url.startsWith("blob:")) {
        const upload = pending.current.get(url);
        if (!upload) throw new Error("이미지를 다시 선택해 주세요.");
        if (!upload.uploadedUrl) {
          const target = ref(storage, upload.path);
          if (!upload.sent) {
            await uploadBytes(target, upload.file);
            upload.sent = true;
          }
          upload.uploadedUrl = await getDownloadURL(target);
        }
        url = upload.uploadedUrl;
        imagePaths.add(upload.path);
        image.setAttribute("src", url);
      } else {
        const path = sharedImagePath(url);
        if (path) imagePaths.add(path);
      }
      images.add(url);
    }
    const ownedImagePaths = [...pending.current.values()].filter(image => image.sent).map(image => image.path);
    return { content: template.innerHTML, images: [...images], imagePaths: [...imagePaths], ownedImagePaths };
  }

  return { insertImages, preparePost };
}
