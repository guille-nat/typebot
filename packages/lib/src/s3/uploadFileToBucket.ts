import type { Readable } from "node:stream";
import { env } from "@typebot.io/env";
import { getObjectStorage } from "./getObjectStorage";
import { parseS3PublicBaseUrl } from "./parseS3PublicBaseUrl";
import { resolveUploadContentHeaders } from "./resolveUploadContentHeaders";

type Props = {
  key: string;
  file: Buffer | Readable;
  mimeType: string;
  visibility?: "public" | "private";
};

export const uploadFileToBucket = async ({
  key,
  file,
  mimeType,
  visibility = "public",
}: Props): Promise<string> => {
  const contentHeaders = resolveUploadContentHeaders(mimeType);

  await getObjectStorage().putObject({
    key: `${visibility}/${key}`,
    body: file,
    headers: {
      contentType: contentHeaders["Content-Type"],
      cacheControl:
        key.startsWith("tmp/") || key.includes("/results/")
          ? "no-store"
          : "public, max-age=86400",
      contentDisposition: contentHeaders["Content-Disposition"],
    },
  });

  if (visibility === "public") return `${parseS3PublicBaseUrl()}/public/${key}`;
  return `${env.NEXTAUTH_URL}/api/s3/private/${key}`;
};
