import { getObjectStorage } from "./getObjectStorage";
import { isFileDeletionOnHold } from "./isFileDeletionOnHold";
import { isS3Configured } from "./isS3Configured";

const removeObjectsRecursively = async (prefix: string) => {
  if (!isS3Configured()) return false;

  const objectStorage = getObjectStorage();

  let failed = false;
  for await (const object of objectStorage.listObjects(prefix)) {
    try {
      await objectStorage.removeObject(object.key);
    } catch (err) {
      failed = true;
      console.error(`Error removing ${object.key}:`, err);
    }
  }
  return failed;
};

export const removeObjectsFromWorkspace = async (workspaceId: string) => {
  await removeWorkspaceObjects(workspaceId);
};

export const removeWorkspaceObjectsOrThrow = async (workspaceId: string) => {
  if (!isS3Configured()) throw new Error("Missing S3 configuration");
  if (await removeWorkspaceObjects(workspaceId))
    throw new Error("Failed to remove workspace files");
};

const removeWorkspaceObjects = async (workspaceId: string) => {
  // A workspace cleanup can outlive the workspace and the issuing deployment.
  if (isFileDeletionOnHold(workspaceId))
    throw new Error("File deletion paused for retention");
  const results = await Promise.allSettled([
    removeObjectsRecursively(`public/workspaces/${workspaceId}/`),
    removeObjectsRecursively(`private/workspaces/${workspaceId}/`),
  ]);
  let failed = false;
  for (const result of results) {
    if (result.status === "rejected") throw result.reason;
    if (result.value) failed = true;
  }
  return failed;
};

export const removeObjectsFromUser = async (userId: string) => {
  await removeObjectsRecursively(`public/users/${userId}/`);
};
