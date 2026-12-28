import { createAzureObjectStorage } from "./createAzureObjectStorage";
import type { getAzureStorageConfig } from "./getAzureStorageConfig";
import { parseAzureBlobEndpoint } from "./parseAzurePublicBaseUrl";

type AzureStorageConfig = NonNullable<ReturnType<typeof getAzureStorageConfig>>;

// The id is persisted with every pending deletion: changing its format would
// leave the requests that are already queued without a matching store.
export const createAzureFileDeletionStore = (config: AzureStorageConfig) => {
  const objectStorage = createAzureObjectStorage(config);

  return {
    id: `${parseAzureBlobEndpoint(config)}/${config.publicContainerName}+${config.privateContainerName}`,
    bucket: config.publicContainerName,
    // The key prefix selects the container, so the bucket name is not used.
    client: {
      listObjectsV2: async function* (_bucket: string, prefix: string) {
        for await (const { key } of objectStorage.listObjects(prefix))
          yield { name: key };
      },
      removeObject: (_bucket: string, key: string) =>
        objectStorage.removeObject(key),
    },
  };
};
