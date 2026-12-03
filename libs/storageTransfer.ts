import { getBucket } from "@/libs/firebaseAdmin";
import { ApiError, apiErrorResponse, readJsonObject, requireAdmin, requireUser } from "@/libs/apiRequest";

export function validPath(path: string) {
  return !/[\\\u0000-\u001f]/u.test(path) && path.split("/").every(part => part && part !== "." && part !== "..");
}

function objectPath(value: unknown) {
  const path = typeof value === "string" ? value.replace(/^\/+/, "") : "";
  if (!validPath(path)) throw new ApiError(400, "올바른 파일 경로를 입력하세요.");
  return path;
}

type Bucket = ReturnType<typeof getBucket>;

async function copyStockImage(bucket: Bucket, oldPath: string, newPath: string) {
  const source = bucket.file(oldPath);
  const target = bucket.file(newPath);
  try {
    await source.copy(target, { preconditionOpts: { ifGenerationMatch: 0 } });
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && Number(error.code) === 412)) throw error;
    const [[original], [existing]] = await Promise.all([source.getMetadata(), target.getMetadata()]);
    if (!original.md5Hash || original.md5Hash !== existing.md5Hash || original.size !== existing.size) {
      throw error;
    }
  }
}

// Pin both operations to the source version we observed. A concurrent upload
// must survive even if it replaces the source between copying and deleting.
export async function moveObject(bucket: Bucket, oldPath: string, newPath: string, generation?: string | number) {
  const source = bucket.file(oldPath);
  const version = generation ?? (await source.getMetadata())[0].generation;
  if (version == null) throw new Error("Missing source generation");
  const copySource = bucket.file(oldPath, { generation: version });
  await copySource.copy(bucket.file(newPath), { preconditionOpts: { ifGenerationMatch: 0 } });
  await bucket.file(oldPath, { preconditionOpts: { ifGenerationMatch: version } }).delete();
}

function transferError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? Number(error.code) : undefined;
  if (code === 404) return new ApiError(404, "원본 파일을 찾을 수 없습니다.");
  if (code === 412) return new ApiError(409, "대상 파일이 이미 존재하거나 원본이 변경되었습니다.");
  return error;
}

export function storageErrorResponse(error: unknown, completed: number) {
  const reason = transferError(error);
  if (completed > 0) {
    const message = reason instanceof ApiError ? reason.message : "파일 처리 중 오류가 발생했습니다.";
    return apiErrorResponse(new ApiError(reason instanceof ApiError ? reason.status : 500,
      `${completed}개 파일 처리 후 중단되었습니다. ${message} 목록을 새로고침해주세요.`));
  }
  return apiErrorResponse(reason);
}

export async function transferFiles(req: Request, operation: "copy" | "move") {
  let completed = 0;
  try {
    const uid = await requireUser(req);
    const { files } = await readJsonObject(req);
    if (!Array.isArray(files) || !files.length) throw new ApiError(400, "파일을 선택하세요.");

    const paths = files.map(entry => {
      const oldPath = objectPath(entry?.oldPath);
      const newPath = objectPath(entry?.newPath);
      if (oldPath === newPath) throw new ApiError(400, "원본 경로와 대상 경로가 같습니다.");
      if (operation === "copy") {
        const source = oldPath.split("/");
        const target = newPath.split("/");
        if (source.length !== 3 || source[0] !== "imgStock" || target.length !== 3 ||
            target[0] !== "charactersIMG" || source[2] !== target[2]) {
          throw new ApiError(400, "스톡 이미지는 캐릭터 폴더로 복사할 수 있습니다.");
        }
      }
      return { oldPath, newPath };
    });
    const targets = new Set(paths.map(path => path.newPath));
    const sources = new Set(paths.map(path => path.oldPath));
    if (targets.size !== paths.length || (operation === "move" && sources.size !== paths.length) ||
        paths.some(path => targets.has(path.oldPath))) {
      throw new ApiError(400, "배치에 서로 겹치는 파일 경로가 있습니다.");
    }
    const sharedGallery = /^(imgStock|charactersIMG)\//;
    if (operation === "move" && paths.some(({ oldPath, newPath }) =>
      !sharedGallery.test(oldPath) || !sharedGallery.test(newPath))) {
      await requireAdmin(uid);
    }

    const bucket = getBucket();
    for (const { oldPath, newPath } of paths) {
      if (operation === "move") {
        await moveObject(bucket, oldPath, newPath);
      } else {
        await copyStockImage(bucket, oldPath, newPath);
      }
      completed++;
    }
    return Response.json({ success: true });
  } catch (error) {
    return storageErrorResponse(error, completed);
  }
}
