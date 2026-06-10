export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

export const redirectToLogin = async (returnPath?: string): Promise<void> => {
  const params = new URLSearchParams();
  if (returnPath) params.set("returnPath", returnPath);
  const res = await fetch(`/api/oauth/initiate?${params}`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to initiate login");
  const { url } = await res.json();
  window.location.href = url;
};
