(() => {
  let cfgCache = null;
  let lastText = "";
  const SHARED_COOKIE_KEY = "zpfz_list_v2";
  const SHARED_LS_KEY = "zpfz_shared_list_v2";

  function readCookieList() {
    try {
      const m = document.cookie.match(/(?:^|;\s*)zpfz_list_v2=([^;]*)/);
      if (!m) return null;
      const arr = JSON.parse(decodeURIComponent(m[1]));
      return Array.isArray(arr) ? arr : null;
    } catch {
      return null;
    }
  }

  function readLocalSharedMap() {
    const map = new Map();
    let list = [];
    try {
      const raw = localStorage.getItem(SHARED_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          list = parsed;
          for (const it of parsed) {
            if (it && it.k) {
              map.set(String(it.k), { k: String(it.k), t: String(it.t || ""), l: String(it.l || "") });
            }
          }
        }
      }
    } catch {}
    return { map, list };
  }

  function loadSharedList() {
    const ck = readCookieList();
    const { map, list } = readLocalSharedMap();
    if (ck === null) {
      return list
        .filter((it) => it && it.k)
        .slice(0, 30)
        .map((it) => ({ k: String(it.k), t: String(it.t || ""), l: String(it.l || "") }));
    }
    if (ck.length === 0) {
      try {
        localStorage.setItem(SHARED_LS_KEY, "[]");
      } catch {}
      return [];
    }
    const merged = [];
    const seen = new Set();
    for (const item of ck) {
      if (!item || !item.k) continue;
      const k = String(item.k);
      if (seen.has(k)) continue;
      seen.add(k);
      const loc = map.get(k);
      const ckT = String(item.t || "");
      const ckL = String(item.l || "");
      const bestT = loc && loc.t && loc.t.length >= ckT.length ? loc.t : (ckT || k);
      const bestL = loc && loc.l && loc.l.length >= ckL.length ? loc.l : ckL;
      merged.push({ k, t: bestT, l: bestL });
    }
    const finalArr = merged.slice(0, 30);
    try {
      localStorage.setItem(SHARED_LS_KEY, JSON.stringify(finalArr));
    } catch {}
    return finalArr;
  }

  function saveSharedList(list) {
    const clean = list
      .filter((x) => x && x.k)
      .slice(0, 30)
      .map((x) => ({ k: String(x.k || ""), t: String(x.t || ""), l: String(x.l || "") }));
    try {
      localStorage.setItem(SHARED_LS_KEY, JSON.stringify(clean));
    } catch {}
    try {
      const compact = clean.map((x) => ({
        k: x.k,
        t: x.t.slice(0, 14),
        l: x.l.slice(0, 8),
      }));
      let idx = 0;
      while (idx < compact.length && encodeURIComponent(JSON.stringify(compact)).length > 3400) {
        compact[idx] = { k: compact[idx].k, t: compact[idx].t.slice(0, 5) };
        idx++;
      }
      idx = 0;
      while (idx < compact.length && encodeURIComponent(JSON.stringify(compact)).length > 3400) {
        compact[idx] = { k: compact[idx].k };
        idx++;
      }
      while (compact.length > 1 && encodeURIComponent(JSON.stringify(compact)).length > 3400) {
        compact.shift();
      }
      const enc = encodeURIComponent(JSON.stringify(compact));
      const host = window.location.hostname;
      const domPart = host.endsWith("zupufangzhi.com") ? "; Domain=.zupufangzhi.com" : "";
      document.cookie = `${SHARED_COOKIE_KEY}=${enc}; Path=/; Max-Age=2592000; SameSite=Lax${domPart}`;
    } catch {}
  }

  let sharedList = loadSharedList();

  async function getCfg() {
    if (cfgCache) return cfgCache;
    try {
      const r = await fetch("../site-config.json?t=" + Date.now());
      cfgCache = await r.json();
    } catch {
      cfgCache = { wechat: { mode: "both", wechat_id: "keyokeyo456", qr_image: "../assets/wechat-qr.jpg" } };
    }
    return cfgCache;
  }

  async function copyStr(str) {
    try {
      await navigator.clipboard.writeText(str);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = str;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }

  function ensureModalDom() {
    if (document.getElementById("subWxBackdrop")) return;
    const div = document.createElement("div");
    div.id = "subWxBackdrop";
    div.className = "wx-backdrop";
    div.innerHTML = `
      <div class="wx-modal">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="font-size:17px;">💬 联系人工检索客服委托代找</h3>
          <button id="subCloseWx" class="ghost-btn" style="padding:3px 9px;">✕</button>
        </div>
        <div id="subWxBanner" class="wx-copied-tip">
          ✅ 已自动复制待查文献编号与书名！打开微信直接「粘贴」发送即可委托人工核查版本与代找线索。
        </div>
        <div id="subWxPreview" class="wx-order-box"></div>
        <a id="subKfBtn" href="#" target="_blank" rel="noopener" class="wx-big-btn green" style="display:none;">
          💬 跳转微信在线咨询窗口
        </a>
        <div id="subPersonalBox">
          <div class="wx-qr-wrap">
            <img id="subQrImg" src="../assets/wechat-qr.jpg" alt="微信二维码" />
            <div style="font-size:12px;color:var(--ink-light);">手机微信内长按识别 · 电脑端请用微信扫一扫</div>
          </div>
          <div style="text-align:center;font-size:13.5px;margin-bottom:10px;">
            人工检索微信号：<strong id="subWxId" style="color:var(--cinnabar);font-size:15px;">--</strong>
          </div>
          <button id="subWakeWx" class="wx-big-btn green">📲 复制微信号并打开微信 App</button>
        </div>
        <button id="subRecopy" class="wx-big-btn dark">📋 重新复制待查文献编号信息</button>
      </div>
    `;
    document.body.appendChild(div);

    document.getElementById("subCloseWx").onclick = () => div.classList.remove("open");
    div.onclick = (e) => {
      if (e.target === div) div.classList.remove("open");
    };
    document.getElementById("subWakeWx").onclick = async () => {
      const cfg = await getCfg();
      const wid = cfg?.wechat?.wechat_id || "";
      await copyStr(wid);
      document.getElementById("subWxBanner").textContent = `✅ 已复制微信号「${wid}」，正在打开微信 App…`;
      window.location.href = "weixin://";
    };
    document.getElementById("subRecopy").onclick = async () => {
      await copyStr(lastText);
      document.getElementById("subWxBanner").textContent = "✅ 已重新复制待查文献信息！去微信粘贴发送即可";
    };
  }

  function ensureSharedBarDom() {
    if (document.getElementById("subSharedBar")) return;
    const bar = document.createElement("div");
    bar.id = "subSharedBar";
    bar.className = "bag-bar";
    bar.innerHTML = `
      <div style="font-size:13.5px;white-space:nowrap;">
        已登记 <strong id="subSharedCnt" style="color:#fbbf24;">0</strong> 部待查文献
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" id="subSharedClear" class="ghost-btn" style="padding:5px 10px;background:rgba(255,255,255,0.1);color:#ddd;border-color:rgba(255,255,255,0.2);">清空</button>
        <button type="button" id="subSharedSubmit" class="btn-wx" style="padding:7px 14px;border-radius:999px;">💬 复制清单委托代找</button>
      </div>
    `;
    document.body.appendChild(bar);

    document.getElementById("subSharedClear").onclick = () => {
      sharedList = [];
      saveSharedList(sharedList);
      syncButtonsAndBar();
    };
    document.getElementById("subSharedSubmit").onclick = () => {
      sharedList = loadSharedList();
      syncButtonsAndBar();
      if (!sharedList.length) return;
      const lines = sharedList.map((it, idx) => `${idx + 1}. 【${it.k}】《${it.t}》${it.l ? "（" + it.l + "）" : ""}`);
      const msg =
        `您好！我在书目索引中登记了以下 ${sharedList.length} 部待查文献，想委托人工协助核查版本卷册与代找线索：\n` +
        lines.join("\n");
      window.openSubpageWechat(msg);
    };
  }

  function syncButtonsAndBar() {
    ensureSharedBarDom();
    const skuSet = new Set(sharedList.map((x) => x.k));
    document.querySelectorAll("[data-add-sku]").forEach((btn) => {
      const sku = btn.dataset.addSku;
      const hit = skuSet.has(sku);
      btn.classList.toggle("picked", hit);
      btn.classList.toggle("in-bag", hit);
      btn.textContent = hit ? "✓ 已待查" : "+ 待查";
    });
    const bar = document.getElementById("subSharedBar");
    const cntEl = document.getElementById("subSharedCnt");
    if (bar && cntEl) {
      cntEl.textContent = String(sharedList.length);
      bar.classList.toggle("show", sharedList.length > 0);
      bar.classList.toggle("visible", sharedList.length > 0);
    }
  }

  window.openSubpageWechat = async function (msg) {
    ensureModalDom();
    lastText = msg;
    await copyStr(msg);
    const cfg = await getCfg();
    const wx = cfg.wechat || {};
    const mode = wx.mode || "both";
    const kfUrl = (wx.kf_url || "").trim();
    const qrRaw = wx.qr_image || "./assets/wechat-qr.jpg";
    const qrUrl = qrRaw.startsWith("./") ? "." + qrRaw : qrRaw;

    document.getElementById("subWxPreview").textContent = msg;
    document.getElementById("subWxId").textContent = wx.wechat_id || "keyokeyo456";
    document.getElementById("subQrImg").src = qrUrl;
    document.getElementById("subQrImg").parentElement.style.display = /wechat-qr\.svg/.test(qrRaw) ? "none" : "";

    const kfBtn = document.getElementById("subKfBtn");
    const pBox = document.getElementById("subPersonalBox");
    if (kfUrl && (mode === "both" || mode === "kf")) {
      kfBtn.style.display = "flex";
      kfBtn.href = kfUrl;
      kfBtn.textContent = wx.kf_button_text || "💬 跳转微信在线咨询窗口";
    } else {
      kfBtn.style.display = "none";
    }
    pBox.style.display = mode === "kf" && kfUrl ? "none" : "block";
    document.getElementById("subWxBackdrop").classList.add("open");
  };

  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-add-sku]");
    if (addBtn) {
      e.preventDefault();
      // Read-Before-Write：写前重读最新存储，彻底杜绝移动端 bfcache 后退或跨标签旧内存冲单
      sharedList = loadSharedList();
      const sku = addBtn.dataset.addSku;
      const title = addBtn.dataset.addTitle || "";
      const loc = addBtn.dataset.addLoc || "";
      const idx = sharedList.findIndex((x) => x.k === sku);
      if (idx >= 0) sharedList.splice(idx, 1);
      else sharedList.push({ k: sku, t: title, l: loc });
      saveSharedList(sharedList);
      syncButtonsAndBar();
      return;
    }
    const btn = e.target.closest("[data-wx-msg]");
    if (btn) {
      e.preventDefault();
      window.openSubpageWechat(btn.dataset.wxMsg);
    }
  });

  function refreshFromStorage() {
    sharedList = loadSharedList();
    syncButtonsAndBar();
  }

  window.addEventListener("pageshow", () => {
    refreshFromStorage();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshFromStorage();
  });
  window.addEventListener("storage", (ev) => {
    if (!ev.key || ev.key === SHARED_LS_KEY) refreshFromStorage();
  });

  syncButtonsAndBar();
})();
