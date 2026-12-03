import JSZip from "jszip";
import type { Readable } from "node:stream";
import { ApiError, apiErrorResponse, readJsonObject, requireUser } from "@/libs/apiRequest";
import { getBucket } from "@/libs/firebaseAdmin";
import { validPath } from "@/libs/storageTransfer";

export async function POST(req: Request) {
  try {
    await requireUser(req);
    const { folderPath, folder } = await readJsonObject(req);
    if (typeof folder !== "string" || folder.includes("/") || !validPath(folder) ||
        typeof folderPath !== "string" || folderPath.replace(/\/$/, "") !== `charactersIMG/${folder}`) {
      throw new ApiError(400, "유효한 캐릭터 앨범을 선택하세요.");
    }

    const prefix = `charactersIMG/${folder}/`;
    const [files] = await getBucket().getFiles({ prefix });
    const zip = new JSZip();
    const inputs: Readable[] = [];
    for (const file of files) {
      const name = file.name.slice(prefix.length);
      if (!validPath(name) || /^[A-Za-z]:/.test(name)) continue;
      const input = file.createReadStream();
      inputs.push(input);
      zip.file(name, input, { createFolders: false });
    }
    if (!inputs.length) throw new ApiError(404, "앨범 파일이 존재하지 않습니다.");

    const output = zip.generateInternalStream({ type: "uint8array", streamFiles: true });
    let stopped = false;
    const stop = () => {
      stopped = true;
      output.pause();
      for (const input of inputs) input.destroy();
    };
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        output.on("data", chunk => {
          if (stopped) return;
          controller.enqueue(chunk);
          if ((controller.desiredSize ?? 0) <= 0) output.pause();
        });
        output.on("end", () => { if (!stopped) controller.close(); });
        output.on("error", error => {
          if (stopped) return;
          stop();
          controller.error(error);
        });
      },
      pull() { output.resume(); },
      cancel: stop,
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(folder).replace(/['()*]/g, char => "%" + char.charCodeAt(0).toString(16))}.zip`,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
