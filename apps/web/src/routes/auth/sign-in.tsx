import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { CircleAlert, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod/v4";
import { getSafeRedirectPath } from "@/components/auth/auth-methods";
import { AuthPage } from "@/components/auth/auth-page";
import PageTitle from "@/components/page-title";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiUrl } from "@/fetchers/get-api-url";
import { authClient } from "@/lib/auth-client";

const signInSearchSchema = z.object({
  invitationId: z.string().optional(),
  email: z.string().optional(),
  redirect: z.string().optional(),
  error: z.string().optional(),
});

export const Route = createFileRoute("/auth/sign-in")({
  component: SignIn,
  validateSearch: signInSearchSchema,
});

function SignIn() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth/sign-in" });
  const [unlockEmail, setUnlockEmail] = useState("local@wk.app");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectPath = getSafeRedirectPath(search.redirect);
  const destination = redirectPath ?? "/dashboard";

  useEffect(() => {
    let active = true;
    fetch(getApiUrl("standalone/info"), { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { unlockEmail?: string } | null) => {
        if (active && data?.unlockEmail) {
          setUnlockEmail(data.unlockEmail);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || isPending) return;

    setIsPending(true);
    setErrorMsg(null);

    try {
      const result = await authClient.signIn.email({
        email: unlockEmail,
        password,
      });

      if (result.error) {
        setErrorMsg("解锁密码不正确，请重新输入");
        setPassword("");
        return;
      }

      await navigate({ to: destination, replace: true });
    } catch {
      setErrorMsg("解锁失败，请稍后重试");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <PageTitle title="解锁 WK" />
      <AuthPage
        title="WK"
        description="请输入本地密码以进入工作空间"
        notice={
          errorMsg ? (
            <Alert variant="error">
              <CircleAlert className="size-4" />
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          ) : null
        }
      >
        <form onSubmit={handleUnlock} className="flex flex-col gap-3.5">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="本地解锁密码"
              autoFocus
              autoComplete="current-password"
              disabled={isPending}
              className="h-10 pr-10 text-sm"
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>

          <Button
            type="submit"
            disabled={!password || isPending}
            loading={isPending}
            className="h-10 w-full gap-1.5 font-medium"
          >
            <LockKeyhole className="size-4" />
            <span>解锁进入</span>
          </Button>
        </form>
      </AuthPage>
    </>
  );
}
