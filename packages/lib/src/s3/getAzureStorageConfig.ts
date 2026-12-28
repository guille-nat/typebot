import { env } from "@typebot.io/env";
import { getStorageProvider } from "./getStorageProvider";

export const getAzureStorageConfig = () => {
  if (
    getStorageProvider() !== "azure" ||
    !env.AZURE_STORAGE_ACCOUNT_NAME ||
    !env.AZURE_STORAGE_ACCOUNT_KEY
  )
    return;

  // Scripts that skip env transforms miss the default bucket. The app uses S3
  // with these credentials, so they must not act on Azure instead.
  if (env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY) return;

  return {
    accountName: env.AZURE_STORAGE_ACCOUNT_NAME,
    accountKey: env.AZURE_STORAGE_ACCOUNT_KEY,
    blobEndpoint: env.AZURE_STORAGE_BLOB_ENDPOINT,
    // Operational scripts skip env transforms, so the defaults can be missing.
    publicContainerName: env.AZURE_STORAGE_PUBLIC_CONTAINER ?? "typebot-public",
    privateContainerName:
      env.AZURE_STORAGE_PRIVATE_CONTAINER ?? "typebot-private",
  };
};
