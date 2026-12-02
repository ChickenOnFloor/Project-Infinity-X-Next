export const metadata = {
  title: "Admin | Project Infinity X",
  alternates: { canonical: "/admin" },
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
};

export default function AdminLayout({ children }) {
  return children;
}
