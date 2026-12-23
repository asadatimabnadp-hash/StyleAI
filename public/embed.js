/**
 * StyleAI Studio — Drop-in Embeddable Virtual Try-On Widget Loader
 * Usage:
 *   <div data-styleai-garment="garment-camel-trench" data-styleai-theme="dark"></div>
 *   <script src="https://style-ai-beige.vercel.app/embed.js" async></script>
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const currentScript = document.currentScript;
  const origin = currentScript && currentScript.src
    ? new URL(currentScript.src).origin
    : window.location.origin;

  const nodes = document.querySelectorAll("[data-styleai-garment]");
  nodes.forEach((node) => {
    if (node.getAttribute("data-styleai-mounted") === "true") return;
    const garmentId = node.getAttribute("data-styleai-garment") || "garment-camel-trench";
    const theme = node.getAttribute("data-styleai-theme") === "light" ? "light" : "dark";
    const iframe = document.createElement("iframe");
    iframe.src =
      origin +
      "/embed?garment=" +
      encodeURIComponent(garmentId) +
      "&theme=" +
      encodeURIComponent(theme);
    iframe.title = "StyleAI Virtual Try-On";
    iframe.width = "100%";
    iframe.height = node.getAttribute("data-styleai-height") || "540";
    iframe.style.cssText = "border:0;border-radius:16px;overflow:hidden;display:block;";
    iframe.loading = "lazy";
    iframe.allow = "clipboard-write";
    node.innerHTML = "";
    node.appendChild(iframe);
    node.setAttribute("data-styleai-mounted", "true");
  });
})();
