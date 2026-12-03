// DPRO 焼肉店 予約・順番受付 LINE
// STEP YAKINIKU-4 shared browser helpers
(() => {
  "use strict";
  const C = window.DPRO_YAKINIKU_CONFIG || {};
  const qs = new URLSearchParams(location.search);
  const demoView = qs.get("demo") === "1";
  const shopCode = demoView ? (C.shopCode || "dpro_yakiniku_demo") : (qs.get("shop_code") || C.shopCode || "dpro_yakiniku_demo");
  const adminStorageKey = `dpro_yakiniku_admin_${shopCode}`;
  const visitorStorageKey = `dpro_yakiniku_visitor_${shopCode}`;
  const pageBase = /^https?:/i.test(location.href)
    ? location.href
    : "https://dpro-yakiniku.local/";
  let memoryAdminCode = "";
  let memoryVisitorId = "";
  let identityPromise = null;

  function esc(value) {
    return String(value ?? "").replace(/[&<>'"]/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[ch]);
  }
  function html(strings, ...values) {
    return strings.reduce((s, part, i) => s + part + (i < values.length ? values[i] : ""), "");
  }
  function byId(id) { return document.getElementById(id); }
  function query(sel, root = document) { return root.querySelector(sel); }
  function queryAll(sel, root = document) { return [...root.querySelectorAll(sel)]; }
  function dateJp(value, withTime = true) {
    if (!value) return "－";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {})
    }).format(d);
  }
  function dateOnlyJp(value) {
    if (!value) return "－";
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? new Date(`${value}T00:00:00+09:00`) : new Date(value);
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric", weekday: "short"
    }).format(d);
  }
  function timeJp(value) {
    if (!value) return "－";
    if (/^\d{2}:\d{2}/.test(String(value))) return String(value).slice(0, 5);
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit"
    }).format(new Date(value));
  }
  function todayJst() {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(new Date());
  }
  function addDays(date, days) {
    const d = new Date(`${date}T12:00:00+09:00`);
    d.setDate(d.getDate() + Number(days));
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(d);
  }
  function money(value) {
    if (value === null || value === undefined || value === "") return "－";
    return `¥${Number(value).toLocaleString("ja-JP")}`;
  }
  function partyText(row) {
    return `${Number(row?.party_size ?? ((row?.adults||0)+(row?.children||0)+(row?.infants||0)))}名`;
  }
  const reservationLabels = {
    request:"店舗確認待ち",confirmed:"予約確定",checked_in:"受付済み",arrived:"到着",
    seated:"着席",dining:"食事中",payment:"会計中",completed:"退店済み",
    cancelled:"キャンセル",no_show:"無断キャンセル"
  };
  const waitLabels = {
    waiting:"待機中",soon:"まもなく",called:"呼出中",arrived:"到着済み",
    hold:"保留",seated:"案内済み",cancelled:"取消",left:"不在・離脱"
  };
  const tableLabels = {
    available:"空席",reserved:"予約確保",occupied:"使用中",payment:"会計中",cleaning:"清掃中",stopped:"使用停止"
  };
  const seatLabels = {
    any:"どこでもよい",table:"テーブル席",counter:"カウンター",
    tatami:"座敷",horigotatsu:"掘りごたつ",private_room:"個室"
  };
  const purposeLabels = {
    meal:"通常のお食事",birthday:"誕生日",anniversary:"記念日",family:"家族利用",
    business:"会食",party:"宴会",other:"その他"
  };
  function statusLabel(status, type = "reservation") {
    return (type === "wait" ? waitLabels : type === "table" ? tableLabels : reservationLabels)[status] || status || "－";
  }
  function statusChip(status, type = "reservation") {
    return `<span class="status ${esc(status)}">${esc(statusLabel(status, type))}</span>`;
  }
  function seatLabel(value) { return seatLabels[value] || value || "どこでもよい"; }
  function purposeLabel(value) { return purposeLabels[value] || value || "－"; }

  function toast(message, kind = "") {
    let node = byId("dproToast");
    if (!node) {
      node = document.createElement("div");
      node.id = "dproToast";
      document.body.appendChild(node);
    }
    node.className = `toast ${kind}`;
    node.textContent = message;
    node.classList.remove("hidden");
    clearTimeout(node._timer);
    node._timer = setTimeout(() => node.classList.add("hidden"), 4200);
  }
  function showError(error, fallback = "処理に失敗しました") {
    console.error(error);
    toast(error?.message || fallback, "bad");
  }
  function showDemoBanner() {
    if (!demoView) return;
    const bar = document.createElement("div");
    bar.className = "demo-banner";
    bar.textContent = "製品紹介用デモです。公開画面の操作を確認できますが、登録・変更・削除は実行しません。";
    const top = query(".topbar");
    if (top) top.insertAdjacentElement("afterend", bar); else document.body.prepend(bar);
  }
  function carryQuery(url, extras = {}) {
    const u = new URL(url, pageBase);
    if (demoView) u.searchParams.set("demo", "1");
    if (shopCode !== C.shopCode) u.searchParams.set("shop_code", shopCode);
    Object.entries(extras).forEach(([k,v]) => {
      if (v !== undefined && v !== null && v !== "") u.searchParams.set(k, v);
    });
    return u.href;
  }
  function wireLinks() {
    queryAll("[data-page]").forEach(a => {
      const key = a.dataset.page;
      const target = C.pages?.[key] || a.getAttribute("href") || "index.html";
      a.href = carryQuery(target);
    });
  }
  function setAdminCode(value) {
    const v = String(value || "").trim();
    memoryAdminCode = v;
    try {
      if (v) sessionStorage.setItem(adminStorageKey, v);
      else sessionStorage.removeItem(adminStorageKey);
    } catch {}
  }
  function getAdminCode() {
    if (demoView) return C.demoAdminCode || "1234";
    try {
      return sessionStorage.getItem(adminStorageKey) || memoryAdminCode || "";
    } catch {
      return memoryAdminCode || "";
    }
  }
  function clearAdminCode() {
    memoryAdminCode = "";
    try { sessionStorage.removeItem(adminStorageKey); } catch {}
  }
  function assertWritable(message = "製品紹介用デモではデータを変更しません。通常URLで操作してください。") {
    if (!demoView) return true;
    toast(message, "bad");
    return false;
  }

  function visitorId() {
    if (demoView) return C.demoLineUserId || "yakiniku_demo_line_001";
    try {
      let id = localStorage.getItem(visitorStorageKey);
      if (!id) {
        id = `web_demo_${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
        localStorage.setItem(visitorStorageKey, id);
      }
      return id;
    } catch {
      if (!memoryVisitorId) {
        memoryVisitorId = `web_demo_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      }
      return memoryVisitorId;
    }
  }

  async function getIdentity() {
    if (identityPromise) return identityPromise;
    identityPromise = (async () => {
      const fallback = {
        lineUserId: visitorId(),
        idToken: "",
        displayName: demoView ? "デモ利用者" : "Web確認利用者",
        verified: false,
        fallback: true
      };
      try {
        if (!C.liffId || !window.liff) return fallback;
        await liff.init({ liffId: C.liffId });
        if (!liff.isLoggedIn()) {
          if (liff.isInClient()) liff.login();
          return fallback;
        }
        const profile = await liff.getProfile();
        return {
          lineUserId: profile.userId,
          idToken: liff.getIDToken() || "",
          displayName: profile.displayName || "",
          pictureUrl: profile.pictureUrl || "",
          verified: true,
          fallback: false
        };
      } catch (error) {
        console.warn("LIFF初期化をデモIDへフォールバックしました", error);
        return fallback;
      }
    })();
    return identityPromise;
  }

  async function api(path, options = {}) {
    const url = new URL(`${String(C.apiBase || "").replace(/\/$/,"")}${path}`);
    url.searchParams.set("shop_code", shopCode);
    if (options.query) Object.entries(options.query).forEach(([key,value]) => {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
    });
    if (options.demo && demoView) url.searchParams.set("demo", "1");

    const headers = { Accept: "application/json", ...(options.headers || {}) };
    let body = options.body;
    if (options.identity) {
      const identity = await getIdentity();
      if (identity.idToken) headers["x-line-id-token"] = identity.idToken;
      else headers["x-line-user-id"] = identity.lineUserId;
      if (body && typeof body === "object" && !(body instanceof FormData)) {
        body = { ...body, ...(identity.idToken ? { id_token: identity.idToken } : { line_user_id: identity.lineUserId }) };
      }
    }
    if (body !== undefined && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const response = await fetch(url, {
      method: options.method || "GET", headers, body, cache: "no-store"
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok || data?.ok === false) {
      const error = new Error(data?.message || `通信エラー ${response.status}`);
      error.status = response.status;
      error.code = data?.code || "api_error";
      error.detail = data?.detail;
      throw error;
    }
    return data;
  }

  async function adminApi(path, options = {}) {
    const code = options.adminCode || getAdminCode();
    if (!code) throw new Error("管理コードを入力してください");
    return api(path, {
      ...options,
      headers: { "x-admin-code": code, ...(options.headers || {}) }
    });
  }

  function openModal(content, options = {}) {
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `<div class="modal">
      <div class="modal-head"><h2>${esc(options.title || "")}</h2><button class="icon-btn" data-close aria-label="閉じる">×</button></div>
      <div class="modal-content"></div>
    </div>`;
    const contentNode = query(".modal-content", wrap);
    if (typeof content === "string") contentNode.innerHTML = content; else contentNode.append(content);
    wrap.addEventListener("click", e => {
      if (e.target === wrap || e.target.closest("[data-close]")) wrap.remove();
    });
    document.body.appendChild(wrap);
    return wrap;
  }

  function formObject(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    queryAll('input[type="checkbox"]', form).forEach(input => data[input.name] = input.checked);
    return data;
  }
  function toInt(value, fallback = 0) {
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
  }
  function totalParty(data) {
    return toInt(data.adults) + toInt(data.children) + toInt(data.infants);
  }
  function setBusy(button, busy, label = "処理中…") {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.textContent;
      button.textContent = label; button.disabled = true;
    } else {
      button.textContent = button.dataset.originalText || button.textContent;
      button.disabled = false;
    }
  }
  function updateClock(node) {
    const run = () => {
      node.textContent = new Intl.DateTimeFormat("ja-JP", {
        timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit"
      }).format(new Date());
    };
    run(); return setInterval(run, 1000);
  }
  function ensureAdminInput(input) {
    if (!input) return;
    input.value = getAdminCode();
    input.addEventListener("input", () => setAdminCode(input.value));
  }
  function init() {
    showDemoBanner();
    wireLinks();
    document.documentElement.dataset.demoView = demoView ? "1" : "0";
  }

  window.YK = Object.freeze({
    C, qs, shopCode, demoView, esc, html, byId, query, queryAll, dateJp, dateOnlyJp, timeJp,
    todayJst, addDays, money, partyText, reservationLabels, waitLabels, tableLabels, seatLabels,
    purposeLabels, statusLabel, statusChip, seatLabel, purposeLabel, toast, showError, carryQuery,
    setAdminCode, getAdminCode, clearAdminCode, assertWritable, getIdentity, api, adminApi,
    openModal, formObject, toInt, totalParty, setBusy, updateClock, ensureAdminInput,
    visitorId, init
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
