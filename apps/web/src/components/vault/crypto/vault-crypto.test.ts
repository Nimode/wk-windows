import { describe, expect, it } from "vite-plus/test";
import { isRecoveryCodeComplete, normalizeRecoveryCode } from "./recovery-code";
import { decryptText, encryptText, VaultDecryptError } from "./vault-cipher";
import { VAULT_DEFAULT_ITERATIONS, VAULT_KDF } from "./vault-kdf";
import {
  createVaultKeyMaterial,
  rewrapForNewPassword,
  rewrapForNewRecoveryCode,
  unlockVaultKey,
  WrongVaultSecretError,
} from "./vault-key-material";
import {
  applySecretChange,
  decryptSecret,
  encryptSecret,
  type VaultSecret,
} from "./vault-secret";

// Fewer iterations keep the suite fast; the default is checked on its own.
const FAST = 1000;
const CIPHERTEXT = /^v1\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}$/;

describe("vault key material", () => {
  it("uses PBKDF2-SHA-256 with 600,000 iterations and a 16-byte salt by default", async () => {
    const { material, recoveryCode } = await createVaultKeyMaterial("pw");
    expect(material.kdf).toBe(VAULT_KDF);
    expect(material.iterations).toBe(VAULT_DEFAULT_ITERATIONS);
    expect(VAULT_DEFAULT_ITERATIONS).toBe(600_000);
    expect(atob(material.salt)).toHaveLength(16);
    for (const value of [
      material.wrappedKeyPassword,
      material.wrappedKeyRecovery,
      material.keyCheck,
    ]) {
      expect(value).toMatch(CIPHERTEXT);
    }
    expect(recoveryCode).toMatch(/^([A-Z2-7]{4}-){5}[A-Z2-7]{4}$/);
    expect(JSON.stringify(material)).not.toContain("pw");
  });

  it("round-trips entries with the unlocked key", async () => {
    const { material, vaultKey } = await createVaultKeyMaterial(
      "correct horse",
      FAST,
    );
    const ciphertext = await encryptText(vaultKey, "秘密 🔑");
    const reopened = await unlockVaultKey(material, {
      kind: "password",
      value: "correct horse",
    });
    expect(await decryptText(reopened, ciphertext)).toBe("秘密 🔑");
  });

  it("rejects a wrong password or recovery code", async () => {
    const { material } = await createVaultKeyMaterial("right", FAST);
    await expect(
      unlockVaultKey(material, { kind: "password", value: "wrong" }),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
    await expect(
      unlockVaultKey(material, {
        kind: "recovery",
        value: "AAAA-AAAA-AAAA-AAAA-AAAA-AAAA",
      }),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
  });

  it("rejects a vault key that does not match the key check", async () => {
    const one = await createVaultKeyMaterial("pw", FAST);
    const two = await createVaultKeyMaterial("pw", FAST);
    // Right password and salt for the wrapped key, but another vault's check.
    await expect(
      unlockVaultKey(
        { ...one.material, keyCheck: two.material.keyCheck },
        { kind: "password", value: "pw" },
      ),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
  });

  it("changes the master password without re-encrypting entries", async () => {
    const { material, vaultKey } = await createVaultKeyMaterial("old", FAST);
    const entry = await encryptText(vaultKey, "entry");
    const { wrappedKeyPassword } = await rewrapForNewPassword(
      material,
      { kind: "password", value: "old" },
      "new",
    );
    const next = { ...material, wrappedKeyPassword };
    await expect(
      unlockVaultKey(next, { kind: "password", value: "old" }),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
    const key = await unlockVaultKey(next, { kind: "password", value: "new" });
    expect(await decryptText(key, entry)).toBe("entry");
  });

  it("resets the master password with the recovery code, typed loosely", async () => {
    const { material, vaultKey, recoveryCode } = await createVaultKeyMaterial(
      "forgotten",
      FAST,
    );
    const entry = await encryptText(vaultKey, "still here");
    const typed = recoveryCode.toLowerCase().replaceAll("-", " ");
    expect(isRecoveryCodeComplete(typed)).toBe(true);
    const { wrappedKeyPassword } = await rewrapForNewPassword(
      material,
      { kind: "recovery", value: typed },
      "fresh",
    );
    const key = await unlockVaultKey(
      { ...material, wrappedKeyPassword },
      { kind: "password", value: "fresh" },
    );
    expect(await decryptText(key, entry)).toBe("still here");
  });

  it("replaces the recovery code so the old one stops working", async () => {
    const { material, recoveryCode } = await createVaultKeyMaterial("pw", FAST);
    const fresh = await rewrapForNewRecoveryCode(material, "pw");
    expect(normalizeRecoveryCode(fresh.recoveryCode)).not.toBe(
      normalizeRecoveryCode(recoveryCode),
    );
    const next = { ...material, wrappedKeyRecovery: fresh.wrappedKeyRecovery };
    await expect(
      unlockVaultKey(next, { kind: "recovery", value: recoveryCode }),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
    await expect(
      unlockVaultKey(next, { kind: "recovery", value: fresh.recoveryCode }),
    ).resolves.toBeDefined();
    await expect(
      rewrapForNewRecoveryCode(material, "nope"),
    ).rejects.toBeInstanceOf(WrongVaultSecretError);
  });
});

describe("vault ciphertext", () => {
  it("uses a fresh IV every time and rejects tampering", async () => {
    const { vaultKey } = await createVaultKeyMaterial("pw", FAST);
    const values = await Promise.all(
      Array.from({ length: 20 }, () => encryptText(vaultKey, "same")),
    );
    const ivs = new Set(values.map((value) => value.split(".")[1]));
    expect(ivs.size).toBe(20);
    for (const value of values) expect(value).toMatch(CIPHERTEXT);

    const [version, iv, body] = (values[0] ?? "").split(".");
    const flipped = `${body?.[0] === "A" ? "B" : "A"}${body?.slice(1)}`;
    for (const bad of [
      `${version}.${iv}.${flipped}`,
      `v2.${iv}.${body}`,
      "plaintext",
      `${version}.${iv}.${body}.extra`,
    ]) {
      await expect(decryptText(vaultKey, bad)).rejects.toBeInstanceOf(
        VaultDecryptError,
      );
    }
  });
});

describe("entry secrets", () => {
  it("encrypts password, notes and history as one value", async () => {
    const { vaultKey } = await createVaultKeyMaterial("pw", FAST);
    const secret: VaultSecret = {
      password: "p@ss",
      notes: "备注",
      history: [{ password: "old", changedAt: "2025-01-01T00:00:00.000Z" }],
    };
    const ciphertext = await encryptSecret(vaultKey, secret);
    expect(ciphertext).not.toContain("p@ss");
    expect(await decryptSecret(vaultKey, ciphertext)).toEqual(secret);
  });

  it("keeps the five most recent previous passwords", () => {
    let secret: VaultSecret = { password: "p0", notes: "", history: [] };
    for (let index = 1; index <= 7; index += 1) {
      secret = applySecretChange(
        secret,
        { password: `p${index}`, notes: "" },
        new Date(Date.UTC(2025, 0, index)),
      );
    }
    expect(secret.password).toBe("p7");
    expect(secret.history.map((item) => item.password)).toEqual([
      "p6",
      "p5",
      "p4",
      "p3",
      "p2",
    ]);
    expect(secret.history[0]?.changedAt).toBe("2025-01-07T00:00:00.000Z");
  });

  it("does not record history when only the notes change or the entry is new", () => {
    const fromEmpty = applySecretChange(
      { password: "", notes: "", history: [] },
      { password: "first", notes: "" },
      new Date(),
    );
    expect(fromEmpty.history).toEqual([]);
    const notesOnly = applySecretChange(
      fromEmpty,
      { password: "first", notes: "n" },
      new Date(),
    );
    expect(notesOnly).toEqual({ password: "first", notes: "n", history: [] });
  });
});
