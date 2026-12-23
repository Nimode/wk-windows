import db from "../../database";
import type { ProjectTemplateType } from "../schema";
import { insertProject } from "./insert-project";

async function createProject(
  workspaceId: string,
  name: string,
  icon: string,
  slug: string,
  userId: string,
  template: ProjectTemplateType = "blank",
) {
  return db.transaction((tx) =>
    insertProject(tx, { workspaceId, name, icon, slug, userId, template }),
  );
}

export default createProject;
