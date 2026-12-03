import { transferFiles } from "@/libs/storageTransfer";

export function POST(req: Request) {
  return transferFiles(req, "move");
}
