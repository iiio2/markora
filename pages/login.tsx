import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { AuthPage } from "@/components/auth-page";
import { Field } from "@/components/field";
import { Form } from "@/components/form";
import { request } from "@/lib/api-client";
import { authPath } from "@/lib/paths";
import { guestPage } from "@/lib/server/page";

export const getServerSideProps = guestPage;

export default function LoginPage({
  next,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const router = useRouter();

  return (
    <AuthPage
      title="Log in"
      question="New to Markora?"
      link={{ href: authPath("/register", next), label: "Create a free account" }}
    >
      <Form
        submitLabel="Log in"
        pendingLabel="Logging in…"
        onSubmit={async (values) => {
          await request("/api/auth/login", { method: "POST", body: Object.fromEntries(values) });
          await router.push(next);
        }}
      >
        {(errorFor) => (
          <>
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              error={errorFor("email")}
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              error={errorFor("password")}
            />
          </>
        )}
      </Form>
    </AuthPage>
  );
}
