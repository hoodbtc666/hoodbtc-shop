/* HOODBTC Shop — wallet connection only. No signatures, transfers or payments. */
const projectId = "726d351a73f97041b5428f7e8f6a7920";
const emit = (name, detail) => window.dispatchEvent(detail === undefined
  ? new Event("hoodbtc:reown-" + name)
  : new CustomEvent("hoodbtc:reown-" + name, { detail }));
let modal = null;
let connected = false;
let loading = false;
/* Self-hosted wallet modules (security fix SH-H1): the Reown AppKit bundle is
   served from this origin only (reown-appkit.vendor.js — bundled from
   @reown/appkit@1.8.24 + @reown/appkit-adapter-ethers@1.8.24, the exact
   versions previously loaded from jsDelivr/esm.sh), so no third-party CDN
   script ever executes on a page that displays the payment address. */
const imports = [
  ["./reown-appkit.vendor.js"]
];
function withTimeout(promise, ms) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Wallet module timeout")), ms); })]).finally(() => clearTimeout(timer));
}
async function init() {
  if (loading || modal) return;
  loading = true;
  for (const urls of imports) {
    try {
      const [vendor] = await withTimeout(Promise.all(urls.map(url => import(/* @vite-ignore */ url))), 11000);
      if (!vendor.createAppKit || !vendor.EthersAdapter || !vendor.base) throw new Error("Incomplete wallet modules");
      modal = vendor.createAppKit({
        adapters: [new vendor.EthersAdapter()],
        networks: [vendor.base],
        defaultNetwork: vendor.base,
        projectId,
        metadata: {
          name: "HOODBTC Shop",
          description: "Connect your wallet to HOODBTC Shop",
          url: window.location.origin,
          icons: [window.location.origin + "/assets/hoodbtc-h.webp"]
        },
        features: { analytics: false, email: false, socials: [], swaps: false, onramp: false }
      });
      modal.subscribeAccount(account => {
        connected = !!account.address;
        emit("account", { address: account.address || "", chainId: Number(account.chainId || 0) });
      });
      emit("ready");
      loading = false;
      return;
    } catch (error) {
      console.warn("HOODBTC wallet provider failed:", error);
    }
  }
  loading = false;
  emit("error");
}
window.addEventListener("hoodbtc:reown-open", async () => {
  if (loading) return;
  emit("loading");
  if (!modal) {
    await init();
    if (!modal) return;
  }
  try { await modal.open({ view: connected ? "Account" : "Connect" }); emit("ready"); }
  catch (error) { console.error("Unable to open wallet selector", error); emit("error"); }
});
// No wallet provider requests during ordinary catalog browsing.
emit("ready");
