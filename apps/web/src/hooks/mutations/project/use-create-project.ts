import { useMutation } from "@tanstack/react-query";
import createProject, {
  type ProjectTemplateOption,
} from "@/fetchers/project/create-project";

function useCreateProject({
  name,
  slug,
  workspaceId,
  icon,
  template = "blank",
}: {
  name: string;
  slug: string;
  workspaceId: string;
  icon: string;
  template?: ProjectTemplateOption;
}) {
  return useMutation({
    mutationFn: () =>
      createProject({ name, slug, workspaceId, icon, template }),
  });
}

export default useCreateProject;
