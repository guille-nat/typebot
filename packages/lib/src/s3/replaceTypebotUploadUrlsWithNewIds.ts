import { parseUploadPathSegment } from "./createUploadFilePath";
import { getObjectStorage } from "./getObjectStorage";
import { isS3Configured } from "./isS3Configured";

type TypebotUploadsLocation = { workspaceId: string; typebotId: string };

// `source` must come from a typebot the caller has already been authorized to
// read: every object listed under it is copied to `target`.
export const replaceTypebotUploadUrlsWithNewIds = async <T>({
  typebot,
  source,
  target,
}: {
  typebot: T;
  source: TypebotUploadsLocation | undefined;
  target: TypebotUploadsLocation;
}): Promise<{
  typebot: T;
  filesToCopy: { oldName: string; newName: string }[];
}> => {
  if (!source || !isS3Configured())
    return {
      typebot,
      filesToCopy: [],
    };
  const sourcePrefix = getTypebotUploadsPrefix(source);
  const targetPrefix = getTypebotUploadsPrefix(target);
  let stringifiedTypebot = JSON.stringify(typebot);

  const filesToCopy: { oldName: string; newName: string }[] = [];
  for await (const { key } of getObjectStorage().listObjects(sourcePrefix)) {
    const relativeKey = key.slice(sourcePrefix.length);
    if (!isTypebotFileOrBlockFile(relativeKey)) continue;
    const newName = `${targetPrefix}${relativeKey}`;
    filesToCopy.push({ oldName: key, newName });
    stringifiedTypebot = stringifiedTypebot.replaceAll(key, newName);
  }

  return {
    typebot: JSON.parse(stringifiedTypebot),
    filesToCopy,
  };
};

const getTypebotUploadsPrefix = ({
  workspaceId,
  typebotId,
}: TypebotUploadsLocation) =>
  `public/workspaces/${parseUploadPathSegment(workspaceId)}/typebots/${parseUploadPathSegment(typebotId)}/`;

// Only bot assets are copied: other folders, like respondent uploads under
// `results/`, stay with the source bot.
const isTypebotFileOrBlockFile = (relativeKey: string) => {
  const [firstSegment, ...nestedSegments] = relativeKey.split("/");
  return nestedSegments.length === 0 || `${firstSegment}/`.endsWith("blocks/");
};
