import { getObjectStorage } from "@typebot.io/lib/s3/getObjectStorage";
import {
  assertProductionEnvironment,
  confirmAction,
  getRequiredInput,
  runScript,
} from "./cli";

const deleteS3Object = async () => {
  assertProductionEnvironment({ requiresDatabase: false });
  const objectStorage = getObjectStorage();
  const key = await getRequiredInput({
    message: "Bucket key?",
    name: "key",
  });
  if (
    !(await confirmAction({
      message: `Delete ${key} from the production storage?`,
    }))
  )
    return;
  await objectStorage.removeObject(key);
};

runScript(deleteS3Object);
