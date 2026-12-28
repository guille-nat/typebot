import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";

const storedKeys = new Set<string>();

const azure = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const { pathname, searchParams } = new URL(request.url);
    const [, , container, ...keySegments] = pathname.split("/");
    if (request.method === "DELETE") {
      storedKeys.delete(decodeURIComponent(keySegments.join("/")));
      return new Response(null, { status: 202 });
    }
    const prefix = searchParams.get("prefix") ?? "";
    const isPublicContainer = container === "typebot-public";
    const blobs = [...storedKeys]
      .filter(
        (key) =>
          key.startsWith(prefix) &&
          key.startsWith("public/") === isPublicContainer,
      )
      .map(
        (key) =>
          `<Blob><Name>${key}</Name><Properties><Content-Length>1</Content-Length></Properties></Blob>`,
      );
    return new Response(
      `<?xml version="1.0"?><EnumerationResults><Blobs>${blobs.join("")}</Blobs><NextMarker/></EnumerationResults>`,
      { headers: { "content-type": "application/xml" } },
    );
  },
});
const blobEndpoint = `http://127.0.0.1:${azure.port}/account`;

const env: Record<string, unknown> = {};
mock.module("@typebot.io/env", () => ({ env }));

const { deleteArchivedFiles } = await import("./deleteArchivedFiles");
const { fileDeletionStores } = await import("./fileDeletionStores");
const { getPrimaryFileDeletionStore } = await import(
  "./getPrimaryFileDeletionStore"
);

afterAll(() => {
  azure.stop(true);
  mock.restore();
});

beforeEach(() => {
  for (const name of Object.keys(env)) delete env[name];
  Object.assign(env, {
    S3_BUCKET: "typebot",
    AZURE_STORAGE_ACCOUNT_NAME: "account",
    AZURE_STORAGE_ACCOUNT_KEY: "a2V5",
    AZURE_STORAGE_BLOB_ENDPOINT: blobEndpoint,
  });
  storedKeys.clear();
});

describe("file deletion on Azure Blob Storage", () => {
  it("queues deletions for a store with a stable id", () => {
    expect(fileDeletionStores().map(({ id }) => id)).toEqual([
      `${blobEndpoint}/typebot-public+typebot-private`,
    ]);
  });

  it("ignores leftover incomplete S3 settings when Azure is the active provider", () => {
    env.S3_ENDPOINT = "localhost";

    expect(fileDeletionStores()).toHaveLength(1);
  });

  it("prefers S3 when both providers are fully configured", () => {
    Object.assign(env, {
      S3_ENDPOINT: "localhost",
      S3_ACCESS_KEY: "minio",
      S3_SECRET_KEY: "minio123",
    });

    expect(fileDeletionStores().map(({ id }) => id)).toEqual([
      "https://localhost:443/typebot",
    ]);
  });

  it("never falls back to Azure when S3 credentials lack their bucket", () => {
    Object.assign(env, {
      S3_BUCKET: undefined,
      S3_ENDPOINT: "localhost",
      S3_ACCESS_KEY: "minio",
      S3_SECRET_KEY: "minio123",
    });

    expect(() => fileDeletionStores()).toThrow("Incomplete S3 configuration");
  });

  it("removes the public, private and temporary files of the deleted bot only", async () => {
    const files = "workspaces/ws1/typebots/tb1";
    const otherBotFile = "public/workspaces/ws1/typebots/tb2/icon.png";
    const linkedBotResultFile = `public/${files}/results/linked/blocks/b1/a.pdf`;
    for (const key of [
      `public/${files}/icon.png`,
      `public/${files}/results/r1/blocks/b1/a.pdf`,
      `private/${files}/results/r1/blocks/b1/a.pdf`,
      "public/tmp/typebots/tb1/blocks/b1/a.pdf",
      `private/tmp/${files}/results-exports/typebot-1.csv`,
      otherBotFile,
      linkedBotResultFile,
    ])
      storedKeys.add(key);

    for (const store of fileDeletionStores())
      await deleteArchivedFiles(store, {
        workspaceId: "ws1",
        typebotId: "tb1",
        deleteBot: true,
        resultIds: new Set(["r1"]),
        exportVersions: new Set([null]),
      });

    expect([...storedKeys]).toEqual([otherBotFile, linkedBotResultFile]);
  });

  it("uses Azure as the primary store before the deletion queue migration", async () => {
    storedKeys.add("public/workspaces/ws1/typebots/tb1/icon.png");

    await deleteArchivedFiles(getPrimaryFileDeletionStore(), {
      workspaceId: "ws1",
      typebotId: "tb1",
      deleteBot: true,
      resultIds: new Set(),
      exportVersions: new Set(),
      publicOnly: true,
    });

    expect(storedKeys.size).toBe(0);
  });
});
