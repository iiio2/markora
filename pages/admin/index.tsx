import { adminPage } from "@/lib/server/page";

export const getServerSideProps = adminPage(async () => ({
  redirect: { destination: "/admin/questions", permanent: false },
}));

/** Never shown, because the page always redirects. */
export default function AdminPage() {
  return null;
}
