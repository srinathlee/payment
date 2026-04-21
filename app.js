(function () {
  "use strict";

  var API_BASE = "https://server.nyraai.io/api/whatsapp/payment-link/token/";

  var els = {
    loading: document.getElementById("state-loading"),
    error: document.getElementById("state-error"),
    errorText: document.getElementById("error-text"),
    content: document.getElementById("state-content"),
    hospital: document.getElementById("hospital-name"),
    amount: document.getElementById("amount-display"),
    currency: document.getElementById("currency-label"),
    status: document.getElementById("status-pill"),
    details: document.getElementById("details-dl"),
    payBtn: document.getElementById("btn-pay"),
    retryBtn: document.getElementById("btn-retry"),
  };

  var bootstrap = null;

  function getTokenFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var raw = params.get("token");
    if (raw == null || raw === "") {
      return null;
    }
    try {
      return decodeURIComponent(raw.trim());
    } catch (e) {
      return raw.trim();
    }
  }

  function formatMoney(amount, currency) {
    var cur = currency || "INR";
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: cur,
        minimumFractionDigits: 2,
      }).format(Number(amount));
    } catch (e) {
      return cur + " " + String(amount);
    }
  }

  function isPayableStatus(status) {
    if (!status) return true;
    var s = String(status).toUpperCase();
    return s === "ACTIVE" || s === "CREATED" || s === "PARTIALLY_PAID";
  }

  function renderDetails(data) {
    var rows = [
      { label: "Appointment", value: data.appointment_id },
      { label: "Phone", value: data.phone },
      { label: "Expires", value: data.expire_at ? new Date(data.expire_at).toLocaleString() : null },
      { label: "Payment link", value: data.razorpay_payment_link_id },
    ];
    els.details.innerHTML = "";
    rows.forEach(function (row) {
      if (!row.value) return;
      var dt = document.createElement("dt");
      dt.textContent = row.label;
      var dd = document.createElement("dd");
      dd.textContent = row.value;
      els.details.appendChild(dt);
      els.details.appendChild(dd);
    });
  }

  function showLoading() {
    els.loading.classList.remove("hidden");
    els.error.classList.add("hidden");
    els.content.classList.add("hidden");
  }

  function showError(message) {
    els.loading.classList.add("hidden");
    els.error.classList.remove("hidden");
    els.content.classList.add("hidden");
    els.errorText.textContent = message;
  }

  function showContent(data) {
    els.loading.classList.add("hidden");
    els.error.classList.add("hidden");
    els.content.classList.remove("hidden");

    els.hospital.textContent = data.hospital_name || "Payment";
    var amt = data.amount != null ? data.amount : (data.amount_paise || 0) / 100;
    els.amount.textContent = formatMoney(amt, data.currency);
    els.currency.textContent = (data.currency || "INR") + " total";

    var st = data.status || "";
    els.status.textContent = st || "—";
    els.status.classList.toggle("inactive", !isPayableStatus(st));

    renderDetails(data);

    var canPay = isPayableStatus(st) && !!data.payment_url;
    els.payBtn.disabled = !canPay;
  }

  function openRazorpayPayment() {
    if (!bootstrap || !bootstrap.payment_url) {
      return;
    }
    window.location.assign(bootstrap.payment_url);
  }

  async function fetchBootstrap(token) {
    var url = API_BASE + encodeURIComponent(token);
    var res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
    });
    var body = null;
    try {
      body = await res.json();
    } catch (e) {
      throw new Error("Invalid response from server.");
    }
    if (!res.ok) {
      var msg =
        (body && body.message) ||
        (body && body.error) ||
        "Could not load payment (" + res.status + ").";
      if (res.status === 410) {
        msg =
          "This payment link is no longer active (expired, paid, or cancelled).";
      }
      throw new Error(msg);
    }
    if (!body.success || !body.data) {
      throw new Error((body && body.message) || "Unexpected API response.");
    }
    return body.data;
  }

  async function init() {
    var token = getTokenFromQuery();
    if (!token) {
      showError(
        "Missing payment token. Open this page using the link from your message (for example /payments?token=…)."
      );
      return;
    }

    showLoading();
    try {
      bootstrap = await fetchBootstrap(token);
      showContent(bootstrap);
    } catch (err) {
      showError(err.message || "Something went wrong.");
    }
  }

  els.payBtn.addEventListener("click", openRazorpayPayment);
  els.retryBtn.addEventListener("click", init);

  init();
})();
