/* ==========================================================================
   京都冬楓五日手帖 — 共用頁面渲染與互動邏輯
   純靜態 Vanilla JS，支援 GitHub Pages 與本地 file:// 直接開啟
   ========================================================================== */

(function () {
  "use strict";

  const TRIP = window.KYOTO_TRIP;
  if (!TRIP) return;

  const CHECKLIST_STORAGE_KEY = "kyoto_2026_checklist_v1";
  const CHECKLIST_GROUPS_KEY = "kyoto_2026_checklist_groups_v2";
  const CUSTOM_ITEMS_KEY = "kyoto_2026_custom_checklist_v1";
  const NOTES_STORAGE_KEY = "kyoto_2026_notes_v1";

  /* ------------------------------------------------------------------------
     共用工具函式
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mapsUrl(query) {
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
  }

  function showToast(msg) {
    let toast = document.getElementById("kyoto-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "kyoto-toast";
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.classList.remove("show");
    }, 2100);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          showToast("已複製" + (label ? "：" + label : ""));
        },
        function () {
          fallbackCopy(text, label);
        }
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("已複製" + (label ? "：" + label : ""));
    } catch (e) {
      showToast("複製失敗，請手動選取");
    }
    document.body.removeChild(ta);
  }

  function copyBtn(text, label) {
    return (
      '<button type="button" class="copy-inline" data-copy="' +
      escapeHtml(text) +
      '" data-copy-label="' +
      escapeHtml(label || text) +
      '" title="點此複製">複製</button>'
    );
  }

  /* ------------------------------------------------------------------------
     個人 Notes 工具（無內容時保持頁面零雜訊；有內容時顯示和紙便條）
     ------------------------------------------------------------------------ */
  function loadNotes() {
    try {
      const obj = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || "{}");
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function saveNotes(obj) {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(obj));
    } catch (e) {
      // ignore storage errors
    }
  }

  function noteTriggerHtml(noteKey, placeholder) {
    const notes = loadNotes();
    const has = Boolean((notes[noteKey] || "").trim());
    return (
      '<button type="button" class="note-trigger-btn' +
      (has ? " has-note" : "") +
      '" data-note-open="' +
      escapeHtml(noteKey) +
      '" data-note-ph="' +
      escapeHtml(placeholder || "寫下你的筆記、訂位時間或現場備忘...") +
      '">' +
      (has ? "📝 編輯筆記" : "＋ 筆記") +
      "</button>"
    );
  }

  function renderNoteDisplayHtml(noteKey, text) {
    return (
      '<div class="user-note-card">' +
      '  <div class="user-note-head">' +
      '    <span class="user-note-label">📝 我的筆記</span>' +
      '    <div class="user-note-actions">' +
      '      <button type="button" class="copy-inline" data-note-open="' + escapeHtml(noteKey) + '">編輯</button>' +
      '      <button type="button" class="copy-inline" data-note-clear="' + escapeHtml(noteKey) + '">刪除</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="user-note-text">' + escapeHtml(text) + "</div>" +
      "</div>"
    );
  }

  function noteSlotHtml(noteKey, variantClass) {
    const notes = loadNotes();
    const text = (notes[noteKey] || "").trim();
    return (
      '<div class="user-note-slot ' +
      (variantClass || "") +
      '" data-note-slot="' +
      escapeHtml(noteKey) +
      '">' +
      (text ? renderNoteDisplayHtml(noteKey, text) : "") +
      "</div>"
    );
  }

  function syncNoteSlot(noteKey) {
    const notes = loadNotes();
    const text = (notes[noteKey] || "").trim();
    document.querySelectorAll('[data-note-slot="' + noteKey + '"]').forEach(function (slot) {
      slot.innerHTML = text ? renderNoteDisplayHtml(noteKey, text) : "";
    });
    document.querySelectorAll('[data-note-open="' + noteKey + '"].note-trigger-btn').forEach(function (btn) {
      if (text) {
        btn.classList.add("has-note");
        btn.textContent = "📝 編輯筆記";
      } else {
        btn.classList.remove("has-note");
        btn.textContent = "＋ 筆記";
      }
    });
  }

  function openNoteEditor(noteKey, placeholder) {
    const slot = document.querySelector('[data-note-slot="' + noteKey + '"]');
    if (!slot) return;
    let ph = placeholder;
    if (!ph) {
      const trig = document.querySelector('[data-note-open="' + noteKey + '"].note-trigger-btn');
      if (trig) ph = trig.getAttribute("data-note-ph") || "";
    }
    const notes = loadNotes();
    const existing = notes[noteKey] || "";
    slot.innerHTML =
      '<div class="user-note-card">' +
      '  <div class="user-note-head">' +
      '    <span class="user-note-label">📝 編輯我的筆記</span>' +
      "  </div>" +
      '  <div class="user-note-editor">' +
      '    <textarea class="user-note-textarea" data-note-ta="' +
      escapeHtml(noteKey) +
      '" placeholder="' +
      escapeHtml(ph || "寫下你的筆記、訂位時間或現場備忘...") +
      '">' +
      escapeHtml(existing) +
      "</textarea>" +
      '    <div class="user-note-editor-bar">' +
      '      <span class="user-note-hint">儲存在此裝置瀏覽器，清空後即隱藏</span>' +
      '      <div class="user-note-actions">' +
      (existing.trim()
        ? '<button type="button" class="btn btn-sm btn-ghost" data-note-clear="' + escapeHtml(noteKey) + '">刪除</button>'
        : "") +
      '        <button type="button" class="btn btn-sm btn-ghost" data-note-cancel="' + escapeHtml(noteKey) + '">取消</button>' +
      '        <button type="button" class="btn btn-sm btn-primary" data-note-save="' + escapeHtml(noteKey) + '">儲存筆記</button>' +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      "</div>";
    const ta = slot.querySelector("textarea");
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  /* ------------------------------------------------------------------------
     共用頁首導覽列 & 手機底部切換列 & 頁尾
     ------------------------------------------------------------------------ */
  function renderHeader(activePage) {
    const navItems = [
      { href: "index.html", id: "index", label: "總覽", mobileIcon: "🏠", mobileLabel: "總覽" },
      { href: "day1.html", id: "day1", num: "D1", label: "勝尾寺", mobileIcon: "D1", mobileLabel: "勝尾寺" },
      { href: "day2.html", id: "day2", num: "D2", label: "嵐山", mobileIcon: "D2", mobileLabel: "嵐山" },
      { href: "day3.html", id: "day3", num: "D3", label: "和服・清水", mobileIcon: "D3", mobileLabel: "和服" },
      { href: "day4.html", id: "day4", num: "D4", label: "貴船/三千院", mobileIcon: "D4", mobileLabel: "洛北" },
      { href: "day5.html", id: "day5", num: "D5", label: "返台", mobileIcon: "D5", mobileLabel: "返台" },
      { href: "bookings.html", id: "bookings", label: "預約憑證", mobileIcon: "🎫", mobileLabel: "憑證" },
      { href: "checklist.html", id: "checklist", label: "行前清單", mobileIcon: "✅", mobileLabel: "清單" }
    ];

    const headerMount = document.getElementById("site-header");
    if (headerMount) {
      headerMount.className = "site-header";
      headerMount.innerHTML =
        '<div class="container header-inner">' +
        '  <a href="index.html" class="brand-link" id="nav-brand">' +
        '    <span class="brand-seal" aria-hidden="true">京</span>' +
        '    <span class="brand-text">' +
        '      <span class="brand-title">' + escapeHtml(TRIP.meta.title) + "</span>" +
        '      <span class="brand-sub">2026.12.03 – 12.07</span>' +
        "    </span>" +
        "  </a>" +
        '  <nav class="desktop-nav" aria-label="主要導覽">' +
        navItems
          .map(function (item) {
            const cls = item.id === activePage ? "nav-item active" : "nav-item";
            const numHtml = item.num
              ? '<span class="nav-day-num">' + item.num + "</span>"
              : "";
            return (
              '<a href="' + item.href + '" class="' + cls + '" id="nav-' + item.id + '">' +
              numHtml +
              "<span>" + escapeHtml(item.label) + "</span>" +
              "</a>"
            );
          })
          .join("") +
        "  </nav>" +
        "</div>";
    }

    const mobileNavMount = document.getElementById("mobile-bottom-nav");
    if (mobileNavMount) {
      mobileNavMount.className = "mobile-bottom-nav";
      mobileNavMount.setAttribute("aria-label", "手機快速切換");
      mobileNavMount.innerHTML = navItems
        .map(function (item) {
          const cls = item.id === activePage ? "m-nav-link active" : "m-nav-link";
          return (
            '<a href="' + item.href + '" class="' + cls + '" id="mnav-' + item.id + '">' +
            '  <span class="m-icon">' + item.mobileIcon + "</span>" +
            "  <span>" + escapeHtml(item.mobileLabel) + "</span>" +
            "</a>"
          );
        })
        .join("");
    }

    const footerMount = document.getElementById("site-footer");
    if (footerMount) {
      footerMount.className = "site-footer";
      footerMount.innerHTML =
        '<div class="container">' +
        "  <p><strong>" + escapeHtml(TRIP.meta.title) + "</strong> · " + escapeHtml(TRIP.meta.version) + "</p>" +
        "  <p>行程與預約資料集中於 <code>js/data.js</code> · 景點實景照片來源：Wikimedia Commons（CC 授權）</p>" +
        "</div>";
    }
  }

  /* ------------------------------------------------------------------------
     共用元件：預約卡片（航班 / 機場接送 / 和服）
     ------------------------------------------------------------------------ */
  function renderFlightCard() {
    const f = TRIP.bookings.flights;
    function legHtml(leg) {
      return (
        '<div class="flight-leg">' +
        '  <div class="flight-leg-top">' +
        '    <span class="flight-code">' + escapeHtml(leg.flightNo) + " · " + escapeHtml(leg.cabin) + "</span>" +
        '    <span>' + escapeHtml(leg.date) + (leg.updated ? ' <span class="tag tag--momiji">已更新</span>' : "") + "</span>" +
        "  </div>" +
        '  <div class="flight-endpoints">' +
        "    <div>" +
        '      <div class="airport-code">' + escapeHtml(leg.depCode) + "</div>" +
        '      <div class="airport-time">' + escapeHtml(leg.depTime) + "</div>" +
        '      <div class="airport-term">' + escapeHtml(leg.depCity) + "</div>" +
        "    </div>" +
        '    <div class="flight-mid">' +
        "      <div>" + escapeHtml(leg.duration) + "</div>" +
        '      <div class="flight-line"></div>' +
        "      <div>直飛</div>" +
        "    </div>" +
        '    <div class="airport-block--right">' +
        '      <div class="airport-code">' + escapeHtml(leg.arrCode) + "</div>" +
        '      <div class="airport-time">' + escapeHtml(leg.arrTime) + "</div>" +
        '      <div class="airport-term">' + escapeHtml(leg.arrCity) + "</div>" +
        "    </div>" +
        "  </div>" +
        "</div>"
      );
    }

    return (
      '<article class="voucher-card" id="card-flights">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">✈️</span>' +
      "      <div>" +
      '        <div class="voucher-type">② 12/03 08:05 去程・12/07 14:30 回程</div>' +
      '        <div class="voucher-title">' + escapeHtml(f.airline) + "</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--indigo">去回程</span>' +
      "  </div>" +
      '  <div class="voucher-body">' +
      legHtml(f.outbound) +
      legHtml(f.inbound) +
      "  </div>" +
      noteSlotHtml("booking-flights", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      "    <span>出發前 48 小時可先線上報到選位</span>" +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-flights", "記錄訂位代號、選位號碼或託運行李備註...") +
      '      <a href="day1.html#d1-kix">Day 1 抵達攻略 →</a>' +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderCharterCard() {
    const c = TRIP.bookings.charter;
    if (!c) return "";
    return (
      '<article class="voucher-card voucher-card--wide" id="card-charter">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">🚐</span>' +
      "      <div>" +
      '        <div class="voucher-type">③ 12/03 11:35 – 12/07 · 5-DAY PRIVATE CHARTER</div>' +
      '        <div class="voucher-title">' + escapeHtml(c.provider) + "（" + escapeHtml(c.vehicle) + "）</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--momiji">現場付日幣現金</span>' +
      "  </div>" +
      '  <div class="voucher-body">' +
      '    <div class="charter-grid">' +
      "      <div>" +
      '        <div class="charter-days">' +
      c.dailyBreakdown
        .map(function (d) {
          return (
            '<div class="charter-day-row">' +
            "  <span><strong>" + escapeHtml(d.day) + "</strong> · " + escapeHtml(d.route) + "</span>" +
            '  <span class="charter-day-price">' + escapeHtml(d.price) + "</span>" +
            "</div>"
          );
        })
        .join("") +
      "        </div>" +
      '        <div class="charter-total-bar">' +
      '          <span><strong>5 日合計（到日本付現金）</strong></span>' +
      '          <span class="charter-total-val">' + escapeHtml(c.totalJpy) + "（" + escapeHtml(c.totalTwd) + "）</span>" +
      "        </div>" +
      "      </div>" +
      '      <div class="kv-list">' +
      '        <div class="kv-row"><span class="kv-label">用車日期</span><span class="kv-value"><strong>' + escapeHtml(c.dateRange) + "</strong></span></div>" +
      '        <div class="kv-row"><span class="kv-label">搭乘人數</span><span class="kv-value">' + escapeHtml(c.party) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">行李推車</span><span class="kv-value">' + escapeHtml(c.luggage) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">費用包含</span><span class="kv-value" style="font-size:13px">' + escapeHtml(c.included) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">用車時間</span><span class="kv-value" style="font-size:13px">' + escapeHtml(c.hoursRule) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">免費等待</span><span class="kv-value" style="font-size:13px">' + escapeHtml(c.waitRule) + "</span></div>" +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("booking-charter", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      "    <span>💰 提醒：<strong>到日本現場才付日幣現金 ¥238,000</strong>（請提前換好日幣帶身上）</span>" +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-charter", "記錄司機聯絡方式、車牌號碼或每日上車時間...") +
      '      <a href="day1.html#d1-kix">Day 1 接機與勝尾寺動線 →</a>' +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderHotelCard() {
    const h = TRIP.bookings.hotel;
    if (!h) return "";
    const roomsHtml = (h.rooms || [])
      .map(function (rm, i) {
        return (
          '<div class="kv-row">' +
          '  <span class="kv-label">客房 ' + (i + 1) + "</span>" +
          '  <span class="kv-value"><span class="mono-code">' + escapeHtml(rm.id) + "</span>" + copyBtn(rm.id, "飯店訂單編號") + "<br/><span style=\"font-size:12.5px;color:var(--ink-secondary)\">" + escapeHtml(rm.desc) + "</span></span>" +
          "</div>"
        );
      })
      .join("");
    return (
      '<article class="voucher-card" id="card-hotel">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">🏨</span>' +
      "      <div>" +
      '        <div class="voucher-type">④ 12/03 入住 – 12/07 退房 · 4 NIGHTS</div>' +
      '        <div class="voucher-title">' + escapeHtml(h.name) + "</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--moss">3 房含早餐</span>' +
      "  </div>" +
      '  <div class="voucher-body">' +
      '    <div class="kv-list">' +
      '      <div class="kv-row"><span class="kv-label">入住日期</span><span class="kv-value"><strong>' + escapeHtml(h.dates) + "</strong></span></div>" +
      roomsHtml +
      '      <div class="kv-row"><span class="kv-label">日文地址</span><span class="kv-value">' + escapeHtml(h.addressJp) + copyBtn(h.addressJp, "飯店日文地址") + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">周邊交通</span><span class="kv-value" style="font-size:13px">' + escapeHtml(h.access) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">必享設施</span><span class="kv-value" style="font-size:13px">' + escapeHtml(h.highlights) + "</span></div>" +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("booking-hotel", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      '    <a href="' + escapeHtml(h.officialUrl) + '" target="_blank" rel="noopener noreferrer">🌐 飯店官網 ↗</a>' +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-hotel", "記錄房號、大浴場密碼、早餐時段或寄放行李備註...") +
      '      <a href="' + mapsUrl(h.mapQuery) + '" target="_blank" rel="noopener noreferrer">📍 開啟 Google Maps</a>' +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderHozugawaCard() {
    const b = TRIP.bookings.hozugawa;
    if (!b) return "";
    return (
      '<article class="voucher-card" id="card-hozugawa">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">🚣</span>' +
      "      <div>" +
      '        <div class="voucher-type">⑤ 12/04 11:00 AM · DAY 2 BOAT</div>' +
      '        <div class="voucher-title">' + escapeHtml(b.title) + "</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--indigo">已出票</span>' +
      "  </div>" +
      '  <div class="voucher-body">' +
      '    <div class="kv-list">' +
      '      <div class="kv-row"><span class="kv-label">訂單編號</span><span class="kv-value"><span class="mono-code">' + escapeHtml(b.id) + "</span>" + copyBtn(b.id, "保津川遊船訂單號") + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">乘船日期</span><span class="kv-value"><strong>' + escapeHtml(b.date) + " " + escapeHtml(b.departureTime) + "</strong></span></div>" +
      '      <div class="kv-row"><span class="kv-label">上船地點</span><span class="kv-value">' + escapeHtml(b.boardingPlace) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">航程時間</span><span class="kv-value">' + escapeHtml(b.duration) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">票券狀態</span><span class="kv-value">' + escapeHtml(b.status) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">登船提醒</span><span class="kv-value" style="font-size:13px">' + escapeHtml(b.note) + "</span></div>" +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("booking-hozugawa", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      '    <a href="' + mapsUrl(b.mapQuery) + '" target="_blank" rel="noopener noreferrer">📍 開啟乘船場 Google Maps</a>' +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-hozugawa", "記錄報到櫃檯、包車約定下船接駁地點或備註...") +
      '      <a href="day2.html#d2-hozugawa">Day 2 遊船攻略 →</a>' +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderTransferCard() {
    const t = TRIP.bookings.transfer;
    return (
      '<article class="voucher-card" id="card-transfer">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">🚕</span>' +
      "      <div>" +
      '        <div class="voucher-type">① 12/03 04:30 · AIRPORT TRANSFER</div>' +
      '        <div class="voucher-title">' + escapeHtml(t.title) + "</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--gold">' + escapeHtml(t.price) + "</span>" +
      "  </div>" +
      '  <div class="voucher-body">' +
      '    <div class="kv-list">' +
      '      <div class="kv-row"><span class="kv-label">訂單號碼</span><span class="kv-value"><span class="mono-code">' + escapeHtml(t.id) + "</span>" + copyBtn(t.id, "送機訂單號") + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">上車時間</span><span class="kv-value"><strong>' + escapeHtml(t.date) + " " + escapeHtml(t.pickupTime) + "</strong></span></div>" +
      '      <div class="kv-row"><span class="kv-label">對應航班</span><span class="kv-value"><span class="mono-code">' + escapeHtml(t.flightNo) + "</span> · " + escapeHtml(t.flightTime) + " 起飛</span></div>" +
      '      <div class="kv-row"><span class="kv-label">上車地點</span><span class="kv-value">' + escapeHtml(t.pickupAddress) + copyBtn(t.pickupAddress, "上車地址") + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">送達終點</span><span class="kv-value">' + escapeHtml(t.dropoff) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">車型配置</span><span class="kv-value">' + escapeHtml(t.vehicle) + " · " + escapeHtml(t.passengers) + " · " + escapeHtml(t.luggage) + "</span></div>" +
      '      <div class="kv-row"><span class="kv-label">附加服務</span><span class="kv-value"><span class="tag tag--moss">' + escapeHtml(t.extras) + "</span></span></div>" +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("booking-transfer", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      "    <span>04:30 林口準時發車，抵達桃園二航廈時間充裕</span>" +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-transfer", "記錄司機電話、車號或集合點備註...") +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderKimonoCard() {
    const k = TRIP.bookings.kimono;
    const batchesHtml = k.batches
      .map(function (b, idx) {
        return (
          '<div class="kv-row">' +
          '  <span class="kv-label">預約 ' + (idx + 1) + "（" + escapeHtml(b.time) + "）</span>" +
          '  <span class="kv-value"><span class="mono-code">' + escapeHtml(b.id) + "</span>" + copyBtn(b.id, "和服預訂 ID") + "<br/><span style=\"font-size:12.5px;color:var(--ink-secondary)\">" + escapeHtml(b.people) + "｜" + escapeHtml(b.services) + "</span></span>" +
          "</div>"
        );
      })
      .join("");

    return (
      '<article class="voucher-card voucher-card--wide" id="card-kimono">' +
      '  <div class="voucher-head">' +
      '    <div class="voucher-head-left">' +
      '      <span class="voucher-icon">👘</span>' +
      "      <div>" +
      '        <div class="voucher-type">⑥ 12/05 12:30 & 13:00 · DAY 3 KIMONO</div>' +
      '        <div class="voucher-title">' + escapeHtml(k.storeName) + "（兩筆合併・共 6 大 1 小）</div>" +
      "      </div>" +
      "    </div>" +
      '    <span class="tag tag--momiji">20:00 前歸還</span>' +
      "  </div>" +
      '  <div class="voucher-body">' +
      '    <div class="charter-grid">' +
      '      <div class="kv-list">' +
      '        <div class="kv-row"><span class="kv-label">預約日期</span><span class="kv-value"><strong>' + escapeHtml(k.date) + "</strong></span></div>" +
      '        <div class="kv-row"><span class="kv-label">總人數</span><span class="kv-value"><strong>' + escapeHtml(k.totalPeople) + "</strong></span></div>" +
      batchesHtml +
      "      </div>" +
      '      <div class="kv-list">' +
      '        <div class="kv-row"><span class="kv-label">店鋪地址</span><span class="kv-value">' + escapeHtml(k.storeAddressJp) + copyBtn(k.storeAddressJp, "和服店地址") + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">營業歸還</span><span class="kv-value"><strong>' + escapeHtml(k.storeHours) + "</strong></span></div>" +
      '        <div class="kv-row"><span class="kv-label">彩妝總計</span><span class="kv-value">' + escapeHtml(k.makeupTotal) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">費用付款</span><span class="kv-value">' + escapeHtml(k.deposit) + "</span></div>" +
      '        <div class="kv-row"><span class="kv-label">取消規定</span><span class="kv-value" style="font-size:12.5px">' + escapeHtml(k.cancelPolicy) + "</span></div>" +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("booking-kimono", "user-note-slot--voucher") +
      '  <div class="voucher-foot">' +
      '    <a href="' + mapsUrl(k.mapQuery) + '" target="_blank" rel="noopener noreferrer">📍 開啟 Google Maps（四条烏丸店）</a>' +
      '    <div class="voucher-foot-right">' +
      noteTriggerHtml("booking-kimono", "記錄誰要化妝、方案價錢或歸還時間備忘...") +
      '      <a href="day3.html#d3-kimono">Day 3 清水寺↔八坂神社和服攻略 →</a>' +
      "    </div>" +
      "  </div>" +
      "</article>"
    );
  }

  function renderAllBookingsGrid() {
    /* 嚴格依發生時間順序排列（最先發生的在最上面）：
       ① 12/03 04:30 林口送機 → ② 12/03 08:05 華航航班 → ③ 12/03–12/07 日本 5 日包車 [wide]
       → ④ 12/03–12/07 京都飯店 3 房 → ⑤ 12/04 11:00 保津川遊船 → ⑥ 12/05 Tekuteku 和服 [wide] */
    return (
      '<div class="bookings-grid">' +
      renderTransferCard() +
      renderFlightCard() +
      renderCharterCard() +
      renderHotelCard() +
      renderHozugawaCard() +
      renderKimonoCard() +
      "</div>"
    );
  }

  /* ------------------------------------------------------------------------
     頁面 1：首頁總覽 (index.html)
     ------------------------------------------------------------------------ */
  function renderIndexPage() {
    const mount = document.getElementById("page-content");
    if (!mount) return;

    const coverImg = "images/hero-cover.jpg";

    const heroHtml =
      '<section class="hero-card" aria-label="旅程主視覺">' +
      '  <div class="hero-media">' +
      '    <img src="' + coverImg + '" alt="京都晚秋紅葉與町家水彩插畫" />' +
      '    <div class="hero-media-scrim">' +
      '      <div class="hero-kicker">KYOTO AUTUMN · WINTER TRAVEL NOTEBOOK</div>' +
      '      <h1 class="hero-title">' + escapeHtml(TRIP.meta.title) + "</h1>" +
      '      <p class="hero-subtitle">' + escapeHtml(TRIP.meta.subtitle) + "</p>" +
      "    </div>" +
      "  </div>" +
      '  <div class="hero-meta-strip">' +
      '    <div class="hero-meta-cell"><div class="hero-meta-label">旅行日期</div><div class="hero-meta-value">' + escapeHtml(TRIP.meta.dateRange) + "</div></div>" +
      '    <div class="hero-meta-cell"><div class="hero-meta-label">同行人數</div><div class="hero-meta-value">' + escapeHtml(TRIP.meta.party) + "</div></div>" +
      '    <div class="hero-meta-cell"><div class="hero-meta-label">季節氣候</div><div class="hero-meta-value">' + escapeHtml(TRIP.meta.season) + "</div></div>" +
      '    <div class="hero-meta-cell"><div class="hero-meta-label">住宿據點</div><div class="hero-meta-value"><a href="' + escapeHtml(TRIP.meta.hotelUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(TRIP.meta.hotelName) + ' ↗</a> <a href="' + mapsUrl(TRIP.meta.hotelMapQuery) + '" target="_blank" rel="noopener noreferrer" style="font-size:12.5px;margin-left:4px;font-weight:500">📍地圖</a></div></div>' +
      "  </div>" +
      "</section>";

    const daysHtml =
      '<section class="section-block" aria-labelledby="sec-days">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">FIVE-DAY ITINERARY</div>' +
      '      <h2 class="section-title" id="sec-days">每日行程</h2>' +
      "    </div>" +
      '    <div class="section-actions">' +
      noteTriggerHtml("trip-overall", "寫下整趟旅程的共用備忘、日幣分帳或臨時想法...") +
      '      <a href="day1.html" class="btn btn-primary btn-sm">從 Day 1 開始看 →</a>' +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("trip-overall", "user-note-slot--day") +
      '  <div class="days-grid">' +
      TRIP.days
        .map(function (d) {
          return (
            '<a href="' + d.page + '" class="day-card" id="overview-day-' + d.dayNum + '">' +
            '  <div class="day-card-img">' +
            '    <img src="' + d.heroImage + '" alt="Day ' + d.dayNum + " " + escapeHtml(d.title) + '" />' +
            '    <span class="day-badge">DAY ' + d.dayNum + "</span>" +
            "  </div>" +
            '  <div class="day-card-body">' +
            '    <div class="day-card-date">' + escapeHtml(d.date) + "</div>" +
            '    <h3 class="day-card-title">' + escapeHtml(d.title) + "</h3>" +
            '    <p class="day-card-route">' + escapeHtml(d.routeSummary) + "</p>" +
            '    <div class="day-card-tags">' +
            d.tags
              .map(function (t) {
                return '<span class="tag">' + escapeHtml(t) + "</span>";
              })
              .join("") +
            "    </div>" +
            "  </div>" +
            "</a>"
          );
        })
        .join("") +
      "  </div>" +
      "</section>";

    const bookingsHtml =
      '<section class="section-block" aria-labelledby="sec-bookings">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">CONFIRMED RESERVATIONS</div>' +
      '      <h2 class="section-title" id="sec-bookings">已預約項目（依日期時間排序）</h2>' +
      "    </div>" +
      '    <div class="section-actions">' +
      '      <a href="bookings.html" class="btn btn-sm">前往完整預約憑證＆日文提示卡 →</a>' +
      "    </div>" +
      "  </div>" +
      renderAllBookingsGrid() +
      "</section>";

    const foliageBtns = (TRIP.foliageLinks || [])
      .map(function (fl) {
        return (
          '<a href="' + escapeHtml(fl.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🍁 ' + escapeHtml(fl.name) + " ↗</a>"
        );
      })
      .join("");

    const seasonHtml =
      '<section class="section-block" aria-labelledby="sec-season">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">EARLY DECEMBER IN KYOTO</div>' +
      '      <h2 class="section-title" id="sec-season">12 月初京都關鍵攻略（6 大 1 小必看）</h2>' +
      "    </div>" +
      '    <div class="section-actions">' + foliageBtns + "</div>" +
      "  </div>" +
      '  <div class="info-grid">' +
      '    <div class="info-card"><h3>🍁 即時楓葉與山上天氣</h3><p>12/3–12/7 為紅葉尾聲「敷紅葉」期；Day 4 貴船神社與大原三千院都在山上，出發前點上方 <strong>tenki.jp／Weathernews</strong> 確認當週楓況再拍板！</p></div>' +
      '    <div class="info-card"><h3>🌅 天黑早・注意冬季閉門</h3><p>12 月初京都約 <strong>16:45 日落</strong>（三千院 16:30 關門），Day 3 穿和服可最晚 <strong>20:00 前</strong>歸還，傍晚八坂神社點燈後超好拍！</p></div>' +
      '    <div class="info-card"><h3>🚐 全程 5 日 10 座包車（¥238,000）</h3><p>6 大 1 小＋6 件行李＋輕便推車一車搞定！一日用車 10 小時（超時 ¥5,000–6,000／時），記得<strong>備妥日幣現金現場付款</strong>，長輩與小孩免擠公車。</p></div>' +
      '    <div class="info-card"><h3>♨️ 飯店 3 房皆含早餐＆大浴場</h3><p>12 月保津川（D2）與洛北山區（D4）體感偏冷，回 <strong>HOTEL AMANEK</strong> 去 2F 大浴場泡熱湯最消疲勞；週四、週五還有平日晚間免費 Happy Hour！</p></div>' +
      "  </div>" +
      "</section>";

    const bloodTableHtml =
      TRIP.bloodCeilingTable && TRIP.bloodCeilingTable.length
        ? '<div class="sengoku-table-wrap">' +
          '  <h3 class="sengoku-table-title">🏯 京都四大「血天井」寺廟完整對照表（1600 年伏見城之戰遺構）</h3>' +
          '  <div class="table-scroll">' +
          '    <table class="sengoku-table">' +
          "      <thead><tr><th>寺廟名稱</th><th>所在區域</th><th>血天井看點與特徵</th><th>寺內其他必看亮點</th><th>參觀資訊</th></tr></thead>" +
          "      <tbody>" +
          TRIP.bloodCeilingTable
            .map(function (r) {
              return (
                "<tr>" +
                '  <td><strong>' + escapeHtml(r.temple) + '</strong><br/><a href="' + mapsUrl(r.mapQuery) + '" target="_blank" rel="noopener noreferrer" style="font-size:12px">📍地圖</a></td>' +
                "  <td>" + escapeHtml(r.area) + "</td>" +
                "  <td>" + escapeHtml(r.feature) + "</td>" +
                "  <td>" + escapeHtml(r.highlight) + "</td>" +
                "  <td>" + escapeHtml(r.info) + "</td>" +
                "</tr>"
              );
            })
            .join("") +
          "      </tbody>" +
          "    </table>" +
          "  </div>" +
          "</div>"
        : "";

    const sengokuHtml =
      TRIP.sengokuNotes && TRIP.sengokuNotes.length
        ? '<section class="section-block" aria-labelledby="sec-sengoku">' +
          '  <div class="section-head">' +
          "    <div>" +
          '      <div class="section-kicker">HISTORY BONUS · SENGOKU KYOTO & GARDENS</div>' +
          '      <h2 class="section-title" id="sec-sengoku">順遊彩蛋：京都戰國時代景點、血天井與池泉回遊式庭園</h2>' +
          "    </div>" +
          "  </div>" +
          '  <div class="info-grid">' +
          TRIP.sengokuNotes
            .map(function (s) {
              return (
                '<div class="info-card">' +
                "  <h3>⚔️ " + escapeHtml(s.name) + "</h3>" +
                '  <p style="font-size:12.5px;color:var(--accent-momiji);font-weight:600;margin-bottom:6px">' + escapeHtml(s.area) + "</p>" +
                "  <p>" + escapeHtml(s.desc) + "</p>" +
                '  <p style="margin-top:8px"><a href="' + mapsUrl(s.mapQuery) + '" target="_blank" rel="noopener noreferrer" class="food-link-pill">📍 Google Maps</a></p>' +
                "</div>"
              );
            })
            .join("") +
          "  </div>" +
          bloodTableHtml +
          "</section>"
        : "";

    const checklistCtaHtml =
      '<section class="section-block" aria-labelledby="sec-checklist-cta">' +
      '  <div class="checklist-cta-banner">' +
      "    <div>" +
      '      <div class="section-kicker">CHECKING LIST</div>' +
      '      <h2 class="section-title" id="sec-checklist-cta" style="font-size:20px;margin-bottom:4px">行前待辦與打包清單（Checking List）</h2>' +
      '      <p style="font-size:14px;color:var(--ink-secondary);margin:0">已獨立成專屬頁面，包含票券確認、To Buy List 藥品、12 月和服保暖穿搭，支援自由新增／刪除清單分類與項目、自動記憶勾選。<strong id="index-checklist-stat" style="color:var(--accent-moss);margin-left:6px"></strong></p>' +
      "    </div>" +
      '    <a href="checklist.html" class="btn btn-primary" id="btn-go-checklist">✅ 開啟 Checking List →</a>' +
      "  </div>" +
      "</section>";

    mount.innerHTML = heroHtml + daysHtml + bookingsHtml + seasonHtml + sengokuHtml + checklistCtaHtml;
    updateIndexChecklistStat();
  }

  function loadCheckState() {
    try {
      return JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) || "{}");
    } catch (e) {
      return {};
    }
  }

  function defaultChecklistGroups() {
    return (TRIP.checklists || []).map(function (g, idx) {
      return {
        id: "grp-" + idx,
        icon: g.icon || "📝",
        group: g.group,
        items: (g.items || []).map(function (it) {
          return { id: it.id, text: it.text };
        })
      };
    });
  }

  function loadChecklistGroups() {
    try {
      const raw = localStorage.getItem(CHECKLIST_GROUPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // fallback to defaults
    }
    const groups = defaultChecklistGroups();
    // 若先前在舊版有加過自訂項目，自動整併為一個清單避免遺失
    try {
      const legacy = JSON.parse(localStorage.getItem(CUSTOM_ITEMS_KEY) || "[]");
      if (Array.isArray(legacy) && legacy.length) {
        groups.push({
          id: "grp-custom-migrated",
          icon: "📝",
          group: "我的自訂補充項目",
          items: legacy
        });
      }
    } catch (e) {
      // ignore
    }
    return groups;
  }

  function saveChecklistGroups(groups) {
    try {
      localStorage.setItem(CHECKLIST_GROUPS_KEY, JSON.stringify(groups));
    } catch (e) {
      // ignore storage errors
    }
  }

  function updateIndexChecklistStat() {
    const el = document.getElementById("index-checklist-stat");
    if (!el) return;
    const saved = loadCheckState();
    const groups = loadChecklistGroups();
    const allIds = [];
    groups.forEach(function (g) {
      (g.items || []).forEach(function (it) {
        allIds.push(it.id);
      });
    });
    const done = allIds.filter(function (id) {
      return Boolean(saved[id]);
    }).length;
    el.textContent = "目前進度：" + done + " / " + allIds.length;
  }

  /* ------------------------------------------------------------------------
     頁面 4：行前待辦與打包清單獨立頁 (checklist.html)
     ------------------------------------------------------------------------ */
  function renderChecklistPage() {
    const mount = document.getElementById("page-content");
    if (!mount) return;

    function buildPage() {
      const groups = loadChecklistGroups();
      const boxesHtml = groups.length
        ? groups
            .map(function (grp) {
              const itemsHtml =
                grp.items && grp.items.length
                  ? grp.items
                      .map(function (item) {
                        return (
                          '<label class="check-item" data-check-wrap="' + escapeHtml(item.id) + '">' +
                          '  <input type="checkbox" data-check-id="' + escapeHtml(item.id) + '" />' +
                          "  <span>" + escapeHtml(item.text) + "</span>" +
                          '  <button type="button" class="check-del-btn" data-del-item-gid="' +
                          escapeHtml(grp.id) +
                          '" data-del-item-id="' +
                          escapeHtml(item.id) +
                          '" title="刪除此項目">✕</button>' +
                          "</label>"
                        );
                      })
                      .join("")
                  : '<p class="checklist-empty-hint">此清單尚無項目，可在下方隨時新增。</p>';

              return (
                '<div class="checklist-box" data-group-id="' + escapeHtml(grp.id) + '">' +
                "  <h3>" +
                '    <span class="checklist-box-head-title">' + escapeHtml(grp.icon || "📝") + " " + escapeHtml(grp.group) + "</span>" +
                '    <button type="button" class="group-del-btn" data-del-group="' + escapeHtml(grp.id) + '" title="刪除整個清單分類">✕ 刪除</button>' +
                "  </h3>" +
                '  <div class="checklist-items-list">' + itemsHtml + "</div>" +
                '  <form class="custom-add-form" data-add-item-form="' + escapeHtml(grp.id) + '">' +
                '    <input type="text" class="custom-add-input" placeholder="＋ 在此分類新增項目..." maxlength="120" />' +
                '    <button type="submit" class="btn btn-sm">新增</button>' +
                "  </form>" +
                "</div>"
              );
            })
            .join("")
        : '<div class="checklist-box" style="grid-column:1/-1;text-align:center;padding:28px 20px">' +
          '  <p style="color:var(--ink-secondary);margin-bottom:12px">目前沒有任何清單分類，可以點上方「＋ 新增清單」建立，或恢復預設清單。</p>' +
          '  <div><button type="button" class="btn btn-primary btn-sm" id="btn-empty-restore">↺ 恢復預設清單</button></div>' +
          "</div>";

      mount.innerHTML =
        '<section class="section-block">' +
        '  <div class="section-head">' +
        "    <div>" +
        '      <div class="section-kicker">PRE-TRIP & PACKING CHECKING LIST</div>' +
        '      <h1 class="section-title" style="font-size:28px">行前待辦與打包清單（Checking List）</h1>' +
        "    </div>" +
        '    <div class="section-actions">' +
        '      <button type="button" class="btn btn-primary btn-sm" id="btn-toggle-new-group">＋ 新增清單</button>' +
        noteTriggerHtml("checklist-note", "寫下打包或採買總備忘（例：28吋行李箱分配、誰帶轉接頭）...") +
        '      <button type="button" class="btn btn-sm" id="btn-print-checklist">🖨️ 列印</button>' +
        '      <button type="button" class="btn btn-sm btn-ghost" id="btn-reset-checklist">重設勾選</button>' +
        '      <button type="button" class="btn btn-sm btn-ghost" id="btn-restore-checklist" title="恢復為預設的 4 份京都行程清單">恢復預設</button>' +
        "    </div>" +
        "  </div>" +
        '  <div class="checklist-new-group-panel" id="new-group-panel">' +
        '    <form id="new-group-form" class="new-group-row">' +
        '      <select id="new-group-icon" class="icon-select" aria-label="清單圖示">' +
        '        <option value="📝">📝</option>' +
        '        <option value="🛍️">🛍️</option>' +
        '        <option value="💊">💊</option>' +
        '        <option value="🧣">🧣</option>' +
        '        <option value="🎒">🎒</option>' +
        '        <option value="🎁">🎁</option>' +
        '        <option value="👶">👶</option>' +
        '        <option value="🍽️">🍽️</option>' +
        '        <option value="🎫">🎫</option>' +
        '        <option value="📷">📷</option>' +
        "      </select>" +
        '      <input type="text" id="new-group-title" class="custom-add-input" placeholder="輸入新清單分類名稱（例：伴手禮必買、3 歲小孩隨身包）..." maxlength="60" />' +
        '      <button type="submit" class="btn btn-primary btn-sm">建立清單</button>' +
        '      <button type="button" class="btn btn-sm btn-ghost" id="btn-cancel-new-group">取消</button>' +
        "    </form>" +
        "  </div>" +
        noteSlotHtml("checklist-note", "user-note-slot--day") +
        '  <div class="checklist-summary-bar">' +
        '    <div class="checklist-summary-top">' +
        '      <span style="font-weight:700;color:var(--ink-primary)">出發準備完成度（所有清單與勾選皆儲存在此裝置瀏覽器）</span>' +
        '      <span class="check-progress" id="checklist-progress">已完成 0 / 0</span>' +
        "    </div>" +
        '    <div class="progress-track"><div class="progress-fill" id="checklist-progress-bar"></div></div>' +
        "  </div>" +
        '  <div class="checklist-grid" id="checklist-grid">' +
        boxesHtml +
        "  </div>" +
        "</section>";

      initChecklist(buildPage);
    }

    buildPage();
  }

  function initChecklist(rerenderFn) {
    let saved = loadCheckState();

    const checkboxes = document.querySelectorAll("input[data-check-id]");
    function updateProgress() {
      let done = 0;
      checkboxes.forEach(function (cb) {
        const wrap = cb.closest(".check-item");
        if (cb.checked) {
          done += 1;
          if (wrap) wrap.classList.add("checked");
        } else {
          if (wrap) wrap.classList.remove("checked");
        }
      });
      const total = checkboxes.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const el = document.getElementById("checklist-progress");
      if (el) el.textContent = "已完成 " + done + " / " + total + "（" + pct + "%）";
      const bar = document.getElementById("checklist-progress-bar");
      if (bar) bar.style.width = pct + "%";
    }

    checkboxes.forEach(function (cb) {
      const id = cb.getAttribute("data-check-id");
      cb.checked = Boolean(saved[id]);
      cb.addEventListener("change", function () {
        saved[id] = cb.checked;
        try {
          localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(saved));
        } catch (e) {
          // ignore storage quota errors
        }
        updateProgress();
      });
    });

    const resetBtn = document.getElementById("btn-reset-checklist");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        saved = {};
        try {
          localStorage.removeItem(CHECKLIST_STORAGE_KEY);
        } catch (e) {
          // ignore
        }
        checkboxes.forEach(function (cb) {
          cb.checked = false;
        });
        updateProgress();
        showToast("已清除所有勾選紀錄");
      });
    }

    function doRestoreDefaults() {
      if (!window.confirm("確定要恢復為預設的 4 份行程清單嗎？（自訂清單與修改會被重設）")) return;
      try {
        localStorage.removeItem(CHECKLIST_GROUPS_KEY);
        localStorage.removeItem(CUSTOM_ITEMS_KEY);
      } catch (e) {
        // ignore
      }
      showToast("已恢復預設清單");
      if (rerenderFn) rerenderFn();
    }

    const restoreBtn = document.getElementById("btn-restore-checklist");
    if (restoreBtn) restoreBtn.addEventListener("click", doRestoreDefaults);
    const emptyRestoreBtn = document.getElementById("btn-empty-restore");
    if (emptyRestoreBtn) emptyRestoreBtn.addEventListener("click", doRestoreDefaults);

    const printBtn = document.getElementById("btn-print-checklist");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        window.print();
      });
    }

    // 新增清單分類面板
    const toggleNewBtn = document.getElementById("btn-toggle-new-group");
    const newGroupPanel = document.getElementById("new-group-panel");
    const cancelNewBtn = document.getElementById("btn-cancel-new-group");
    const newGroupForm = document.getElementById("new-group-form");
    const newGroupTitle = document.getElementById("new-group-title");
    const newGroupIcon = document.getElementById("new-group-icon");

    if (toggleNewBtn && newGroupPanel) {
      toggleNewBtn.addEventListener("click", function () {
        newGroupPanel.classList.toggle("open");
        if (newGroupPanel.classList.contains("open") && newGroupTitle) {
          newGroupTitle.focus();
        }
      });
    }
    if (cancelNewBtn && newGroupPanel) {
      cancelNewBtn.addEventListener("click", function () {
        newGroupPanel.classList.remove("open");
      });
    }
    if (newGroupForm && newGroupTitle) {
      newGroupForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const title = newGroupTitle.value.trim();
        if (!title) {
          newGroupTitle.focus();
          return;
        }
        const groups = loadChecklistGroups();
        groups.push({
          id: "grp-" + Date.now(),
          icon: newGroupIcon ? newGroupIcon.value : "📝",
          group: title,
          items: []
        });
        saveChecklistGroups(groups);
        showToast("已新增清單：" + title);
        if (rerenderFn) rerenderFn();
      });
    }

    // 刪除整個清單分類
    document.querySelectorAll("[data-del-group]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const gid = btn.getAttribute("data-del-group");
        const groups = loadChecklistGroups();
        const target = groups.find(function (g) {
          return g.id === gid;
        });
        if (!target) return;
        if (!window.confirm("確定要刪除「" + target.group + "」整份清單嗎？")) return;
        const nextGroups = groups.filter(function (g) {
          return g.id !== gid;
        });
        (target.items || []).forEach(function (it) {
          delete saved[it.id];
        });
        saveChecklistGroups(nextGroups);
        try {
          localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(saved));
        } catch (err) {
          // ignore
        }
        showToast("已刪除清單：" + target.group);
        if (rerenderFn) rerenderFn();
      });
    });

    // 在指定分類新增項目
    document.querySelectorAll("[data-add-item-form]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const gid = form.getAttribute("data-add-item-form");
        const input = form.querySelector("input");
        const text = input ? input.value.trim() : "";
        if (!text) return;
        const groups = loadChecklistGroups();
        const target = groups.find(function (g) {
          return g.id === gid;
        });
        if (!target) return;
        target.items = target.items || [];
        target.items.push({ id: "item-" + Date.now() + "-" + Math.floor(Math.random() * 1000), text: text });
        saveChecklistGroups(groups);
        showToast("已新增項目");
        if (rerenderFn) rerenderFn();
      });
    });

    // 刪除任意分類中的單一項目
    document.querySelectorAll("[data-del-item-id]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        const gid = btn.getAttribute("data-del-item-gid");
        const itemId = btn.getAttribute("data-del-item-id");
        const groups = loadChecklistGroups();
        const target = groups.find(function (g) {
          return g.id === gid;
        });
        if (!target) return;
        target.items = (target.items || []).filter(function (it) {
          return it.id !== itemId;
        });
        saveChecklistGroups(groups);
        delete saved[itemId];
        try {
          localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(saved));
        } catch (err) {
          // ignore
        }
        showToast("已刪除項目");
        if (rerenderFn) rerenderFn();
      });
    });

    updateProgress();
  }

  /* ------------------------------------------------------------------------
     頁面 2：每日行程頁 (day1.html ~ day5.html)
     ------------------------------------------------------------------------ */
  function renderDayPage(dayNum) {
    const mount = document.getElementById("page-content");
    if (!mount) return;

    const idx = TRIP.days.findIndex(function (d) {
      return d.dayNum === dayNum;
    });
    if (idx < 0) return;

    const day = TRIP.days[idx];
    const prevDay = idx > 0 ? TRIP.days[idx - 1] : null;
    const nextDay = idx < TRIP.days.length - 1 ? TRIP.days[idx + 1] : null;

    const heroHtml =
      '<section class="hero-card" aria-label="當日主視覺">' +
      '  <div class="hero-media">' +
      '    <img src="' + day.heroImage + '" alt="Day ' + day.dayNum + " " + escapeHtml(day.title) + '" />' +
      '    <div class="hero-media-scrim">' +
      '      <div class="hero-kicker">DAY ' + day.dayNum + " · " + escapeHtml(day.date) + "</div>" +
      '      <h1 class="hero-title">' + escapeHtml(day.title) + "</h1>" +
      '      <p class="hero-subtitle">' + escapeHtml(day.subtitle) + "</p>" +
      "    </div>" +
      "  </div>" +
      '  <div class="hero-meta-strip">' +
      day.meta
        .map(function (m) {
          return (
            '<div class="hero-meta-cell">' +
            '  <div class="hero-meta-label">' + escapeHtml(m.label) + "</div>" +
            '  <div class="hero-meta-value">' + escapeHtml(m.value) + "</div>" +
            "</div>"
          );
        })
        .join("") +
      "  </div>" +
      "</section>";

    const advisoriesHtml =
      day.advisories && day.advisories.length
        ? '<section class="advisory-stack" aria-label="當日重點提醒">' +
          day.advisories
            .map(function (a) {
              const contentHtml =
                a.bullets && a.bullets.length
                  ? '<ul class="advisory-list">' +
                    a.bullets
                      .map(function (b) {
                        return "<li>" + b + "</li>";
                      })
                      .join("") +
                    "</ul>"
                  : "<div>" + escapeHtml(a.text) + "</div>";
              return (
                '<div class="advisory advisory--' + escapeHtml(a.type) + '">' +
                '  <div class="advisory-icon" aria-hidden="true">' + a.icon + "</div>" +
                '  <div class="advisory-body">' +
                '    <div class="advisory-title">' + escapeHtml(a.title) + "</div>" +
                contentHtml +
                "  </div>" +
                "</div>"
              );
            })
            .join("") +
          "</section>"
        : "";

    const ribbonHtml =
      '<nav class="route-ribbon" aria-label="當日快速跳轉">' +
      day.stops
        .map(function (s, i) {
          const shortTitle = s.title.split("（")[0].split("：")[0];
          return (
            '<a href="#' + escapeHtml(s.id) + '" class="route-step-link">' +
            '  <span class="route-step-time">' + escapeHtml(s.time) + "</span>" +
            "  <span>" + escapeHtml(shortTitle) + "</span>" +
            "</a>" +
            (i < day.stops.length - 1 ? '<span class="route-arrow" aria-hidden="true">→</span>' : "")
          );
        })
        .join("") +
      "</nav>";

    function renderListPane(title, icon, items, extraClass) {
      if (!items || !items.length) return "";
      return (
        '<div class="detail-pane ' + (extraClass || "") + '">' +
        '  <div class="detail-pane-title">' + icon + " " + escapeHtml(title) + "</div>" +
        '  <ul class="detail-list">' +
        items
          .map(function (li) {
            return "<li>" + li + "</li>";
          })
          .join("") +
        "  </ul>" +
        "</div>"
      );
    }

    function renderFoodPane(items) {
      if (!items || !items.length) return "";
      const cards = items.filter(function (x) {
        return typeof x === "object" && x !== null;
      });
      const notes = items.filter(function (x) {
        return typeof x === "string";
      });
      const fullCls = cards.length >= 2 ? " detail-pane--full" : "";

      const notesHtml = notes.length
        ? '<ul class="detail-list" style="' + (cards.length ? "margin-bottom:10px" : "") + '">' +
          notes
            .map(function (li) {
              return "<li>" + li + "</li>";
            })
            .join("") +
          "</ul>"
        : "";

      const cardsHtml = cards.length
        ? '<div class="food-cards-grid">' +
          cards
            .map(function (item) {
              const thumbHtml = item.image
                ? '<div class="food-thumb-wrap"><img src="' +
                  escapeHtml(item.image) +
                  '" alt="' +
                  escapeHtml(item.name) +
                  '" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.remove()" /></div>'
                : "";
              const webLink = item.url
                ? '<a href="' +
                  escapeHtml(item.url) +
                  '" target="_blank" rel="noopener noreferrer" class="food-link-pill food-link-pill--web">🌐 官網 ↗</a>'
                : "";
              const mapLink = item.mapQuery
                ? '<a href="' +
                  mapsUrl(item.mapQuery) +
                  '" target="_blank" rel="noopener noreferrer" class="food-link-pill">📍 地圖・實景照</a>'
                : "";
              return (
                '<div class="food-item-card">' +
                thumbHtml +
                '  <div class="food-item-body">' +
                '    <div class="food-item-name">' + escapeHtml(item.name) + "</div>" +
                '    <div class="food-item-desc">' + escapeHtml(item.desc) + "</div>" +
                '    <div class="food-item-links">' + webLink + mapLink + "</div>" +
                "  </div>" +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        : "";

      return (
        '<div class="detail-pane detail-pane--food' + fullCls + '">' +
        '  <div class="detail-pane-title">🍜 周邊美食與休息推薦</div>' +
        notesHtml +
        cardsHtml +
        "</div>"
      );
    }

    const dayLightboxPhotos = [];

    function renderSpotGallery(photos, spotTitle) {
      if (!photos || !photos.length) return "";
      const galleryCls =
        photos.length === 1
          ? "spot-gallery spot-gallery--single"
          : "spot-gallery spot-gallery--pair";
      return (
        '<div class="' + galleryCls + '">' +
        photos
          .map(function (p) {
            const photoIdx = dayLightboxPhotos.length;
            dayLightboxPhotos.push({
              src: p.src,
              caption: p.caption || spotTitle,
              spotTitle: spotTitle
            });
            return (
              '<figure class="spot-photo-card" role="button" tabindex="0" data-lightbox-idx="' +
              photoIdx +
              '" aria-label="放大檢視：' +
              escapeHtml(p.caption || spotTitle) +
              '">' +
              '  <div class="spot-photo-wrap">' +
              '    <img src="' +
              escapeHtml(p.src) +
              '" alt="' +
              escapeHtml(p.caption || spotTitle) +
              '" loading="lazy" decoding="async" />' +
              '    <span class="spot-photo-zoom" aria-hidden="true">🔍 放大</span>' +
              "  </div>" +
              (p.caption
                ? '  <figcaption class="spot-photo-caption">' +
                  escapeHtml(p.caption) +
                  "</figcaption>"
                : "") +
              "</figure>"
            );
          })
          .join("") +
        "</div>"
      );
    }

    const stopsHtml =
      '<section class="section-block" aria-labelledby="sec-timeline">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">DETAILED SCHEDULE & FIELD GUIDE</div>' +
      '      <h2 class="section-title" id="sec-timeline">景點深度導覽、拍照、美食與注意事項</h2>' +
      "    </div>" +
      '    <div class="section-actions">' +
      noteTriggerHtml("day-" + day.dayNum, "寫下 Day " + day.dayNum + " 的備忘、集合時間或臨時調整...") +
      '      <button type="button" class="btn btn-sm btn-ghost active" id="btn-mode-full">完整指南</button>' +
      '      <button type="button" class="btn btn-sm btn-ghost" id="btn-mode-compact">精簡時間軸</button>' +
      "    </div>" +
      "  </div>" +
      noteSlotHtml("day-" + day.dayNum, "user-note-slot--day") +
      '  <div class="timeline" id="day-timeline">' +
      day.stops
        .map(function (s) {
          const cardCls = s.highlight ? "spot-card spot-card--highlight" : "spot-card";
          return (
            '<article class="' + cardCls + '" id="' + escapeHtml(s.id) + '">' +
            '  <div class="spot-header">' +
            "    <div>" +
            '      <div class="spot-time-col">' +
            '        <span class="spot-time-pill">' + escapeHtml(s.time) + "</span>" +
            '        <span class="spot-duration">⏱ ' + escapeHtml(s.duration) + "</span>" +
            "      </div>" +
            '      <h3 class="spot-title">' + escapeHtml(s.title) + "</h3>" +
            '      <div class="spot-jp-name">' + escapeHtml(s.jpName) + "</div>" +
            "    </div>" +
            '    <div class="spot-header-actions">' +
            noteTriggerHtml("spot-" + s.id, "記錄此景點的訂位時間、停車位置或想買的東西...") +
            (s.officialUrl
              ? '<a href="' + escapeHtml(s.officialUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🌐 飯店官網 ↗</a>'
              : "") +
            '      <a href="' + mapsUrl(s.mapQuery) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm">📍 Google Maps</a>' +
            "    </div>" +
            "  </div>" +
            '  <div class="spot-facts">' +
            s.facts
              .map(function (fc) {
                return (
                  '<span class="spot-fact-item"><strong>' +
                  escapeHtml(fc.label) +
                  "：</strong>" +
                  escapeHtml(fc.value) +
                  "</span>"
                );
              })
              .join("") +
            "  </div>" +
            noteSlotHtml("spot-" + s.id, "user-note-slot--spot") +
            '  <div class="spot-body">' +
            renderSpotGallery(s.photos, s.title) +
            '    <p class="spot-intro">' + s.intro + "</p>" +
            '    <div class="spot-grid">' +
            renderListPane("要參觀什麼（必看亮點）", "🏯", s.whatToSee, "") +
            renderListPane("要了解什麼（背景與動線）", "📖", s.whatToKnow, "") +
            renderListPane(
              "拍照資訊與推薦機位",
              "📷",
              s.photoTips,
              "detail-pane--photo" +
                ((s.food || []).filter(function (x) { return typeof x === "object" && x !== null; }).length >= 2
                  ? " detail-pane--full"
                  : "")
            ) +
            renderFoodPane(s.food) +
            renderListPane("注意事項＆親子貼士", "💡", s.tips, "detail-pane--tips detail-pane--full") +
            "    </div>" +
            "  </div>" +
            "</article>"
          );
        })
        .join("") +
      "  </div>" +
      "</section>";

    const pagerHtml =
      '<nav class="day-pager" aria-label="切換前後一天">' +
      (prevDay
        ? '<a href="' + prevDay.page + '" class="pager-link" id="pager-prev">' +
          '  <span class="pager-dir">← 上一天</span>' +
          '  <span class="pager-title">Day ' + prevDay.dayNum + " · " + escapeHtml(prevDay.title) + "</span>" +
          "</a>"
        : '<a href="index.html" class="pager-link" id="pager-home">' +
          '  <span class="pager-dir">← 返回</span>' +
          '  <span class="pager-title">行程總覽首頁</span>' +
          "</a>") +
      (nextDay
        ? '<a href="' + nextDay.page + '" class="pager-link pager-link--next" id="pager-next">' +
          '  <span class="pager-dir">下一天 →</span>' +
          '  <span class="pager-title">Day ' + nextDay.dayNum + " · " + escapeHtml(nextDay.title) + "</span>" +
          "</a>"
        : '<a href="bookings.html" class="pager-link pager-link--next" id="pager-bookings">' +
          '  <span class="pager-dir">查看憑證 →</span>' +
          '  <span class="pager-title">預約憑證與日文提示卡</span>' +
          "</a>") +
      "</nav>";

    mount.innerHTML = heroHtml + advisoriesHtml + ribbonHtml + stopsHtml + pagerHtml;

    // 精簡 / 完整模式切換
    const timeline = document.getElementById("day-timeline");
    const btnFull = document.getElementById("btn-mode-full");
    const btnCompact = document.getElementById("btn-mode-compact");
    if (timeline && btnFull && btnCompact) {
      btnFull.addEventListener("click", function () {
        timeline.classList.remove("compact-mode");
        btnFull.classList.add("active");
        btnCompact.classList.remove("active");
      });
      btnCompact.addEventListener("click", function () {
        timeline.classList.add("compact-mode");
        btnCompact.classList.add("active");
        btnFull.classList.remove("active");
      });
    }

    if (dayLightboxPhotos.length) {
      initPhotoLightbox(dayLightboxPhotos);
    }
  }

  function initPhotoLightbox(photos) {
    let modal = document.getElementById("photo-lightbox");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "photo-lightbox";
      modal.className = "photo-lightbox";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "景點照片放大檢視");
      modal.innerHTML =
        '<div class="lightbox-backdrop" data-lb-close></div>' +
        '<div class="lightbox-dialog">' +
        '  <button type="button" class="lightbox-close" data-lb-close aria-label="關閉">✕</button>' +
        '  <button type="button" class="lightbox-nav lightbox-nav--prev" data-lb-dir="-1" aria-label="上一張">‹</button>' +
        '  <button type="button" class="lightbox-nav lightbox-nav--next" data-lb-dir="1" aria-label="下一張">›</button>' +
        '  <div class="lightbox-stage">' +
        '    <img class="lightbox-img" id="lb-img" src="" alt="" />' +
        "  </div>" +
        '  <div class="lightbox-meta">' +
        '    <div class="lightbox-spot" id="lb-spot"></div>' +
        '    <div class="lightbox-caption" id="lb-caption"></div>' +
        '    <div class="lightbox-counter" id="lb-counter"></div>' +
        "  </div>" +
        "</div>";
      document.body.appendChild(modal);
    }

    let currentIdx = 0;
    const imgEl = document.getElementById("lb-img");
    const spotEl = document.getElementById("lb-spot");
    const capEl = document.getElementById("lb-caption");
    const cntEl = document.getElementById("lb-counter");

    function showAt(idx) {
      currentIdx = (idx + photos.length) % photos.length;
      const item = photos[currentIdx];
      imgEl.src = item.src;
      imgEl.alt = item.caption;
      spotEl.textContent = item.spotTitle;
      capEl.textContent = item.caption;
      cntEl.textContent = currentIdx + 1 + " / " + photos.length;
    }

    function openAt(idx) {
      showAt(idx);
      modal.classList.add("open");
      document.body.style.overflow = "hidden";
    }

    function closeLb() {
      modal.classList.remove("open");
      document.body.style.overflow = "";
    }

    document.addEventListener("click", function (e) {
      const card = e.target.closest("[data-lightbox-idx]");
      if (card) {
        const idx = parseInt(card.getAttribute("data-lightbox-idx"), 10);
        if (!isNaN(idx)) openAt(idx);
        return;
      }
      if (e.target.closest("[data-lb-close]")) {
        closeLb();
        return;
      }
      const navBtn = e.target.closest("[data-lb-dir]");
      if (navBtn && modal.classList.contains("open")) {
        const dir = parseInt(navBtn.getAttribute("data-lb-dir"), 10);
        showAt(currentIdx + dir);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (
        (e.key === "Enter" || e.key === " ") &&
        document.activeElement &&
        document.activeElement.hasAttribute("data-lightbox-idx")
      ) {
        e.preventDefault();
        const idx = parseInt(document.activeElement.getAttribute("data-lightbox-idx"), 10);
        if (!isNaN(idx)) openAt(idx);
        return;
      }
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") closeLb();
      else if (e.key === "ArrowLeft") showAt(currentIdx - 1);
      else if (e.key === "ArrowRight") showAt(currentIdx + 1);
    });
  }

  /* ------------------------------------------------------------------------
     頁面 3：預約憑證集中頁 (bookings.html)
     ------------------------------------------------------------------------ */
  function renderBookingsPage() {
    const mount = document.getElementById("page-content");
    if (!mount) return;

    const headerHtml =
      '<section class="section-block">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">ALL RESERVATIONS & VOUCHERS</div>' +
      '      <h1 class="section-title" style="font-size:28px">預約憑證與現場日文小卡（依日期排序）</h1>' +
      "    </div>" +
      '    <div class="section-actions">' +
      '      <button type="button" class="btn btn-sm" id="btn-print-bookings">🖨️ 列印 / 存成 PDF</button>' +
      "    </div>" +
      "  </div>" +
      renderAllBookingsGrid() +
      "</section>";

    const hotelSlotHtml =
      '<section class="section-block">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">PENDING DETAILS TO ADD LATER</div>' +
      '      <h2 class="section-title">後續可補齊的預約欄位</h2>' +
      "    </div>" +
      "  </div>" +
      '  <div class="info-grid">' +
      '    <div class="info-card"><h3>🚂 Day 2 嵯峨野小火車（選配）</h3><p>保津川遊船（11:00 AM・<code>KKday-26KK258464025</code>）已出票！可視兩老體力決定早上是否加搭 09:02 小火車，或由包車直達龜岡乘船場。</p></div>' +
      '    <div class="info-card"><h3>🚕 Day 5 桃園機場回程接機</h3><p>12/07 16:50 抵達桃園機場二航廈後，若有預約台灣回程接機也可補進本頁統一查看！</p></div>' +
      '    <div class="info-card"><h3>🍽️ 6 大 1 小人氣餐廳預約</h3><p>若決定吃三嶋亭壽喜燒、弘燒肉或天龍寺篩月等京都名店，7 人座建議提早於官網訂位，訂好後可補記時間在此。</p></div>' +
      "  </div>" +
      "</section>";

    const jpCardsHtml =
      '<section class="section-block">' +
      '  <div class="section-head">' +
      "    <div>" +
      '      <div class="section-kicker">SHOW-TO-STAFF JAPANESE CARDS</div>' +
      '      <h2 class="section-title">現場出示用・日文對話小卡</h2>' +
      "    </div>" +
      "  </div>" +
      '  <div class="jp-card-grid">' +
      TRIP.jpCards
        .map(function (c) {
          return (
            '<div class="jp-card">' +
            '  <div class="jp-card-label">' + escapeHtml(c.label) + "</div>" +
            '  <div class="jp-card-text">' + escapeHtml(c.jp) + "</div>" +
            '  <div class="jp-card-zh">' + escapeHtml(c.zh) + "</div>" +
            "</div>"
          );
        })
        .join("") +
      "  </div>" +
      "</section>";

    mount.innerHTML = headerHtml + hotelSlotHtml + jpCardsHtml;

    const printBtn = document.getElementById("btn-print-bookings");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        window.print();
      });
    }
  }

  /* ------------------------------------------------------------------------
     全域委派事件（複製按鈕、個人筆記編輯）與啟動路由
     ------------------------------------------------------------------------ */
  document.addEventListener("click", function (e) {
    const copyEl = e.target.closest("[data-copy]");
    if (copyEl) {
      e.preventDefault();
      copyText(copyEl.getAttribute("data-copy"), copyEl.getAttribute("data-copy-label"));
      return;
    }

    const openBtn = e.target.closest("[data-note-open]");
    if (openBtn) {
      e.preventDefault();
      openNoteEditor(openBtn.getAttribute("data-note-open"), openBtn.getAttribute("data-note-ph") || "");
      return;
    }

    const saveBtn = e.target.closest("[data-note-save]");
    if (saveBtn) {
      e.preventDefault();
      const key = saveBtn.getAttribute("data-note-save");
      const ta = document.querySelector('[data-note-ta="' + key + '"]');
      const val = ta ? ta.value.trim() : "";
      const notes = loadNotes();
      if (val) {
        notes[key] = val;
        showToast("已儲存筆記");
      } else {
        delete notes[key];
        showToast("已清除空白筆記");
      }
      saveNotes(notes);
      syncNoteSlot(key);
      return;
    }

    const cancelBtn = e.target.closest("[data-note-cancel]");
    if (cancelBtn) {
      e.preventDefault();
      syncNoteSlot(cancelBtn.getAttribute("data-note-cancel"));
      return;
    }

    const clearBtn = e.target.closest("[data-note-clear]");
    if (clearBtn) {
      e.preventDefault();
      const key = clearBtn.getAttribute("data-note-clear");
      const notes = loadNotes();
      delete notes[key];
      saveNotes(notes);
      syncNoteSlot(key);
      showToast("已刪除筆記");
    }
  });

  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      const ta = e.target && e.target.closest && e.target.closest("[data-note-ta]");
      if (ta) {
        e.preventDefault();
        const key = ta.getAttribute("data-note-ta");
        const saveBtn = document.querySelector('[data-note-save="' + key + '"]');
        if (saveBtn) saveBtn.click();
      }
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    const pageType = document.body.getAttribute("data-page") || "index";
    renderHeader(pageType);

    if (pageType === "index") {
      renderIndexPage();
    } else if (pageType === "bookings") {
      renderBookingsPage();
    } else if (pageType === "checklist") {
      renderChecklistPage();
    } else if (pageType.indexOf("day") === 0) {
      const num = parseInt(pageType.replace("day", ""), 10);
      if (!isNaN(num)) renderDayPage(num);
    }
  });
})();
