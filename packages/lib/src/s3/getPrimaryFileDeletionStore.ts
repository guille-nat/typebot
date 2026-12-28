import { env } from "@typebot.io/env";
import { createAzureFileDeletionStore } from "./createAzureFileDeletionStore";
import type { FileDeletionStore } from "./fileDeletionStores";
import { getAzureStorageConfig } from "./getAzureStorageConfig";
import { initClient } from "./initClient";

export const getPrimaryFileDeletionStore = (): FileDeletionStore => {
  const azureStorageConfig = getAzureStorageConfig();
  if (azureStorageConfig)
    return createAzureFileDeletionStore(azureStorageConfig);
  return { id: "primary", client: initClient(), bucket: env.S3_BUCKET };
};
