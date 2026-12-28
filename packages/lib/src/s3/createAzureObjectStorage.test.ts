import { afterAll, describe, expect, it } from "bun:test";
import { createAzureObjectStorage } from "./createAzureObjectStorage";

const errorCodes: Record<string, { code: string; status: number }> = {
  missing: { code: "ContainerNotFound", status: 404 },
  forbidden: { code: "AuthorizationFailure", status: 403 },
};

const azure = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const container = new URL(request.url).pathname.split("/")[2];
    const { code, status } = errorCodes[container];
    return new Response(
      `<?xml version="1.0"?><Error><Code>${code}</Code><Message>${code}</Message></Error>`,
      {
        status,
        headers: { "content-type": "application/xml", "x-ms-error-code": code },
      },
    );
  },
});

afterAll(() => {
  azure.stop(true);
});

const listObjects = async (containerName: string, prefix: string) => {
  const objectStorage = createAzureObjectStorage({
    accountName: "account",
    accountKey: "a2V5",
    blobEndpoint: `http://127.0.0.1:${azure.port}/account`,
    publicContainerName: containerName,
    privateContainerName: containerName,
  });
  const objects = [];
  for await (const object of objectStorage.listObjects(prefix))
    objects.push(object);
  return objects;
};

describe("createAzureObjectStorage listObjects", () => {
  it("lists nothing when the private container was never created", async () => {
    expect(await listObjects("missing", "private/workspaces/")).toEqual([]);
  });

  it("fails when the public container does not exist", async () => {
    await expect(listObjects("missing", "public/workspaces/")).rejects.toThrow(
      "ContainerNotFound",
    );
  });

  it("still fails when the container cannot be read", async () => {
    await expect(
      listObjects("forbidden", "private/workspaces/"),
    ).rejects.toThrow("AuthorizationFailure");
  });
});
