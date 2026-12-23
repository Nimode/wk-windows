import { DEFAULT_ROLE_NAMES, defaultRolePayloads } from "@kaneo/permissions";
import { createId } from "@paralleldrive/cuid2";
import bcrypt from "bcryptjs";
import db, { schema } from "../database";
import { insertProject } from "../project/controllers/insert-project";
import { hasRegisteredUsers } from "../utils/instance-bootstrap";
import { isStandaloneDesktopMode } from "./paths";

export const DEFAULT_LOCAL_UNLOCK_EMAIL = "local@wk.app";
export const DEFAULT_LOCAL_UNLOCK_PASSWORD = "123456";

export async function bootstrapStandaloneInstance(): Promise<void> {
  if (!isStandaloneDesktopMode()) return;

  if (await hasRegisteredUsers()) {
    return;
  }

  const initialPassword =
    process.env.WK_DEFAULT_PASSWORD?.trim() || DEFAULT_LOCAL_UNLOCK_PASSWORD;
  const passwordHash = await bcrypt.hash(initialPassword, 10);
  const now = new Date();

  await db.transaction(async (tx) => {
    const userId = createId();

    await tx.insert(schema.userTable).values({
      id: userId,
      name: "本机管理员",
      email: DEFAULT_LOCAL_UNLOCK_EMAIL,
      emailVerified: true,
      locale: "zh-CN",
      role: "admin",
      isAnonymous: false,
      emailVerificationRequired: false,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(schema.accountTable).values({
      id: createId(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    await tx
      .insert(schema.instanceSettingsTable)
      .values({
        id: "instance",
        instanceName: "WK",
        registrationEnabled: false,
        passwordRegistrationEnabled: false,
        requireEmailVerification: false,
        workspaceCreationRestricted: false,
        disabledIntegrations: [
          "github",
          "gitea",
          "gitlab",
          "tangled",
          "discord",
          "slack",
          "mattermost",
          "telegram",
          "generic-webhook",
        ],
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.instanceSettingsTable.id,
        set: {
          instanceName: "WK",
          registrationEnabled: false,
          passwordRegistrationEnabled: false,
          updatedAt: now,
        },
      });

    const workspaceId = createId();
    await tx.insert(schema.workspaceTable).values({
      id: workspaceId,
      name: "默认工作空间",
      slug: "wk",
      description: "WK 本机项目管理工作空间",
      createdAt: now,
    });

    await tx.insert(schema.workspaceUserTable).values({
      id: createId(),
      workspaceId,
      userId,
      role: "owner",
      joinedAt: now,
    });

    const roleRows = DEFAULT_ROLE_NAMES.map((roleName) => ({
      id: createId(),
      workspaceId,
      role: roleName,
      permission: JSON.stringify(defaultRolePayloads[roleName]),
      createdAt: now,
      updatedAt: now,
    }));

    if (roleRows.length > 0) {
      await tx
        .insert(schema.workspaceRoleTable)
        .values(roleRows)
        .onConflictDoNothing();
    }

    await insertProject(tx, {
      workspaceId,
      name: "示例：智慧园区建设投标项目",
      icon: "FileText",
      slug: "BID",
      userId,
      template: "bidding",
    });
  });

  console.log("✅ WK standalone local instance initialized.");
}
