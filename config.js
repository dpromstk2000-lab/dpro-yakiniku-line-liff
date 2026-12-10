// DPRO 焼肉店 予約・順番受付 LINE
// STEP YAKINIKU-4 public configuration
window.DPRO_YAKINIKU_CONFIG = Object.freeze({
  version: "YAKINIKU-R3-FRONTEND-PRODUCT-READY-20260824",
  apiBase: "https://cbknucemarcpbscirzyv.supabase.co/functions/v1/yakiniku-product-ready",
  shopCode: "dpro_yakiniku_demo",
  liffId: "",
  demoLineUserId: "yakiniku_demo_line_001",
  demoAdminCode: "1234",
  pages: Object.freeze({
    home: "index.html",
    reserve: "reserve.html",
    wait: "wait.html",
    member: "member.html",
    reception: "reception.html",
    owner: "owner.html",
    ownerIpad: "owner-ipad.html",
    display: "display.html",
    systemCheck: "system-check.html"
  }),
  theme: Object.freeze({
    charcoal: "#211815",
    red: "#8c2f23",
    ember: "#d56a28",
    gold: "#b58a3b",
    ivory: "#fff8ed",
    green: "#397154"
  })
});

// DPRO Tutorial R3 loader (Tutorial-only; business config values above are unchanged).
(()=>{const r=location.pathname.endsWith("/")?"index.html":(location.pathname.split("/").filter(Boolean).pop()||"index.html").toLowerCase();const ok=new Set(["index.html","reserve.html","wait.html","member.html","reception.html","owner-ipad.html","owner.html","system-check.html","display.html"]);if(!ok.has(r))return;if(!document.querySelector('link[data-dpro-tutorial="1"]')){const l=document.createElement("link");l.rel="stylesheet";l.href="tutorial.css?v=r13c-20261210";l.dataset.dproTutorial="1";document.head.appendChild(l)}if(!document.querySelector('script[data-dpro-tutorial="1"]')){const s=document.createElement("script");s.src="tutorial.js?v=r13c-20261210";s.defer=true;s.dataset.dproTutorial="1";document.head.appendChild(s)}})();
