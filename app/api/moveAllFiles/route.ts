import { ApiError, readJsonObject, requireAdmin, requireUser } from "@/libs/apiRequest";
import { getBucket } from "@/libs/firebaseAdmin";
import { moveObject, storageErrorResponse, validPath } from "@/libs/storageTransfer";

function folderPrefix(value: unknown) {
  const path = typeof value === "string" ? value.replace(/^\/+|\/+$/g, "") : "";
  if (!validPath(path)) throw new ApiError(400, "올바른 폴더 경로를 입력하세요.");
  return path + "/";
}

export async function POST(req: Request) {
  let moved = 0;
  try {
    const uid = await requireUser(req);
    await requireAdmin(uid);
    const body = await readJsonObject(req);
    const source = folderPrefix(body.folderPath);
    const target = folderPrefix(body.targetFolder);
    if (target.startsWith(source) || source.startsWith(target)) {
      throw new ApiError(400, "원본과 대상 폴더의 경로가 겹칩니다.");
    }

    const bucket = getBucket();
    let pageToken: string | undefined;
    do {
      const [files, next] = await bucket.getFiles({ prefix: source, autoPaginate: false, pageToken });
      for (const file of files) {
        await moveObject(bucket, file.name, target + file.name.slice(source.length), file.metadata.generation);
        moved++;
      }
      pageToken = next?.pageToken;
    } while (pageToken);

    if (!moved) throw new ApiError(404, "이동할 파일이 없습니다.");
    return Response.json({ success: true, moved });
  } catch (error) {
    return storageErrorResponse(error, moved);
  }
}
