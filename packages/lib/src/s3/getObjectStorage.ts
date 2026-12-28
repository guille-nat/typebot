import { env } from "@typebot.io/env";
import { createAzureObjectStorage } from "./createAzureObjectStorage";
import { createMinioObjectStorage } from "./createMinioObjectStorage";
import { getAzureStorageConfig } from "./getAzureStorageConfig";
import { initClient } from "./initClient";

export const getObjectStorage = () => {
  const azureStorageConfig = getAzureStorageConfig();
  if (azureStorageConfig) return createAzureObjectStorage(azureStorageConfig);

  // initClient rejects a missing S3 configuration.
  return createMinioObjectStorage({
    client: initClient(),
    bucketName: env.S3_BUCKET,
  });
};

export const storageNotConfiguredMessage =
  "File storage not properly configured. Set either S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY, or AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY";
