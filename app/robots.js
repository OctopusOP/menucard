export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/staff", "/admin", "/t/"] },
  };
}
