import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { AuthPage } from "@/components/auth-page";
import { Field } from "@/components/field";
import { Form } from "@/components/form";
import { BatchField, NameField, readProfile } from "@/components/profile-fields";
import { request } from "@/lib/api-client";
import { authPath } from "@/lib/paths";
import { guestPage } from "@/lib/server/page";

export const getServerSideProps = guestPage;

export default function RegisterPage({
  next,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const router = useRouter();

  return (
    <AuthPage
      title="Create a free account"
      question="Already have an account?"
      link={{ href: authPath("/login", next), label: "Log in" }}
    >
      <Form
        submitLabel="Create account"
        pendingLabel="Creating account…"
        onSubmit={async (values) => {
          const body = {
            ...readProfile(values),
            email: values.get("email"),
            password: values.get("password"),
          };
          await request("/api/auth/register", { method: "POST", body });
          await router.push(next);
        }}
      >
        {(errorFor) => (
          <>
            <NameField error={errorFor("name")} />
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              error={errorFor("email")}
            />
            <Field
              label="Password"
              name="password"
              type="password"
              hint="At least 8 characters"
              autoComplete="new-password"
              error={errorFor("password")}
            />
            <BatchField error={errorFor("targetBcsBatch")} />
          </>
        )}
      </Form>
    </AuthPage>
  );
}
