import type { client } from "@kaneo/libs";
import type { InferRequestType, InferResponseType } from "hono/client";

type VaultClient = (typeof client)["vault"];

export type VaultKeyState = InferResponseType<VaultClient["key"]["$get"], 200>;

export type CreateVaultKeyRequest = InferRequestType<
  VaultClient["key"]["$post"]
>["json"];

export type UpdateVaultKeyRequest = InferRequestType<
  VaultClient["key"]["$patch"]
>["json"];

export type VaultEntryList = InferResponseType<
  VaultClient["entries"]["$get"],
  200
>;

export type VaultEntrySummary = VaultEntryList["items"][number];

export type VaultEntry = InferResponseType<
  VaultClient["entries"][":id"]["$get"],
  200
>;

export type VaultEntryFilters = Omit<
  InferRequestType<VaultClient["entries"]["$get"]>["query"],
  "workspaceId"
>;

export type CreateVaultEntryRequest = InferRequestType<
  VaultClient["entries"]["$post"]
>["json"];

export type UpdateVaultEntryRequest = InferRequestType<
  VaultClient["entries"][":id"]["$patch"]
>["json"];
