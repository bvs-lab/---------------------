const TAU = Math.PI * 2;

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

class Orb {
  constructor(width, height) {
    this.reset(width, height);
  }

  reset(width, height) {
    this.cx = width / 2;
    this.cy = height / 2;
    this.radius = rand(140, Math.min(width, height) * 0.65);
    this.angle = rand(0, TAU);
    this.speed = rand(0.0006, 0.0014) * (Math.random() > 0.5 ? 1 : -1);
    this.size = rand(80, 180);
    this.alpha = rand(0.18, 0.38);
    this.hue = rand(180, 230);
  }

  update(width, height) {
    this.angle += this.speed;
    if (this.angle > TAU || this.angle < -TAU) {
      this.reset(width, height);
    }
  }

  draw(ctx, time) {
    const x = this.cx + Math.cos(this.angle) * this.radius;
    const y = this.cy + Math.sin(this.angle) * this.radius;

    const pulse = 0.6 + Math.sin(time * 0.001 + this.angle * 2) * 0.18;
    const r = this.size * pulse;

    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(
      0,
      `hsla(${this.hue}, 85%, 68%, ${this.alpha * 1.3})`
    );
    gradient.addColorStop(
      0.32,
      `hsla(${this.hue}, 85%, 62%, ${this.alpha})`
    );
    gradient.addColorStop(
      0.85,
      `hsla(${this.hue}, 80%, 50%, ${this.alpha * 0.02})`
    );
    gradient.addColorStop(1, "rgba(15, 23, 42, 0)");

    ctx.beginPath();
    ctx.fillStyle = gradient;
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function createScene() {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const orbs = [];

  let width = window.innerWidth;
  let height = window.innerHeight;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    orbs.length = 0;
    const count = width < 768 ? 5 : 8;
    for (let i = 0; i < count; i++) {
      orbs.push(new Orb(width, height));
    }
  }

  resize();
  window.addEventListener("resize", resize);

  function frame(time) {
    ctx.clearRect(0, 0, width, height);

    ctx.globalCompositeOperation = "screen";
    orbs.forEach((orb) => {
      orb.update(width, height);
      orb.draw(ctx, time);
    });

    ctx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

// Маска форматирования чисел с пробелами по разрядам
function attachNumberMasks() {
  const principalInput = document.getElementById("principal");
  const downPaymentInput = document.getElementById("down_payment");
  const yearsInput = document.getElementById("years");
  const rateInput = document.getElementById("rate");
  const prepaymentAmountInput = document.getElementById("prepayment_amount");

  const nfInteger = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 0,
  });

  const nfRate = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  function formatIntegerInput(el) {
    const raw = (el.value || "").replace(/\s|\u00a0/g, "");
    if (!raw) {
      el.value = "";
      return;
    }
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      el.value = "";
      return;
    }
    const formatted = nfInteger.format(Number(digits)).replace(/\u00a0/g, " ");
    el.value = formatted;
  }

  function formatRateInput(el) {
    let raw = (el.value || "").toString().replace(/\s|\u00a0/g, "");
    if (!raw) {
      el.value = "";
      return;
    }
    // Разделяем целую и дробную части по первой запятой/точке
    const parts = raw.split(/[.,]/);
    let intPart = parts[0] || "";
    let fracPart = parts[1] || "";

    intPart = intPart.replace(/\D/g, "");
    fracPart = fracPart.replace(/\D/g, "").slice(0, 2); // максимум 2 знака после запятой

    if (!intPart) {
      el.value = fracPart ? `0,${fracPart}` : "";
      return;
    }

    const formattedInt = nfInteger
      .format(Number(intPart))
      .replace(/\u00a0/g, " ");

    el.value = fracPart ? `${formattedInt},${fracPart}` : formattedInt;
  }

  if (principalInput) {
    principalInput.addEventListener("input", () => formatIntegerInput(principalInput));
    // Форматируем значение, пришедшее с сервера
    formatIntegerInput(principalInput);
  }

  if (downPaymentInput) {
    downPaymentInput.addEventListener("input", () => formatIntegerInput(downPaymentInput));
    formatIntegerInput(downPaymentInput);
  }

  if (yearsInput) {
    yearsInput.addEventListener("input", () => formatIntegerInput(yearsInput));
    formatIntegerInput(yearsInput);
  }

  if (rateInput) {
    rateInput.addEventListener("input", () => formatRateInput(rateInput));
    formatRateInput(rateInput);
  }

  if (prepaymentAmountInput) {
    prepaymentAmountInput.addEventListener("input", () =>
      formatIntegerInput(prepaymentAmountInput)
    );
    formatIntegerInput(prepaymentAmountInput);
  }
}

function attachInstallmentToggle() {
  const btn = document.getElementById("toggle-installment");
  const rateField = document.querySelector(".field-rate");
  const rateInput = document.getElementById("rate");
  const modeInput = document.getElementById("installment_mode");

  if (!btn || !rateField || !rateInput || !modeInput) return;

  const applyState = () => {
    const active = modeInput.value === "1";
    if (active) {
      rateField.classList.add("hidden");
      rateInput.value = "0";
    } else {
      rateField.classList.remove("hidden");
    }
  };

  btn.addEventListener("click", () => {
    modeInput.value = modeInput.value === "1" ? "0" : "1";
    applyState();
  });

  applyState();
}

function attachPrepaymentControls() {
  const checkbox = document.getElementById("prepayment_enabled");
  const details = document.querySelector(".prepayment-details");
  if (!checkbox || !details) return;

  const apply = () => {
    if (checkbox.checked) {
      details.classList.remove("hidden");
    } else {
      details.classList.add("hidden");
    }
  };

  checkbox.addEventListener("change", apply);
  apply();
}

function renderScheduleChart() {
  const container = document.querySelector(".schedule-chart");
  if (!container) return;

  const raw = container.getAttribute("data-schedule");
  if (!raw) return;

  let schedule;
  try {
    schedule = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(schedule) || schedule.length === 0) return;

  const canvas = document.getElementById("schedule-canvas");
  if (!canvas) return;

  const rect = container.getBoundingClientRect();
  const width = rect.width || 600;
  const height = rect.height || 170;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padding = { top: 12, right: 8, bottom: 24, left: 8 };
  const w = width - padding.left - padding.right;
  const h = height - padding.top - padding.bottom;

  if (w <= 0 || h <= 0) return;

  const maxPayment = schedule.reduce(
    (m, row) => Math.max(m, row.payment || 0),
    0
  );
  if (!maxPayment) return;

  const n = schedule.length;
  const stepX = n > 1 ? w / (n - 1) : 0;

  const pointsPrincipal = [];
  const pointsTotal = [];

  schedule.forEach((row, idx) => {
    const x = padding.left + stepX * idx;
    const principal = row.principal || 0;
    const interest = row.interest || 0;
    const total = principal + interest || row.payment || 0;

    const yPrincipal =
      padding.top + h - (principal / maxPayment) * h;
    const yTotal = padding.top + h - (total / maxPayment) * h;

    pointsPrincipal.push({ x, y: yPrincipal });
    pointsTotal.push({ x, y: yTotal });
  });

  ctx.clearRect(0, 0, width, height);

  // Общий фон
  const bgGrad = ctx.createLinearGradient(0, padding.top, 0, height);
  bgGrad.addColorStop(0, "rgba(15,23,42,0.6)");
  bgGrad.addColorStop(1, "rgba(15,23,42,1)");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Площадь процентов (сверху)
  ctx.beginPath();
  ctx.moveTo(pointsTotal[0].x, padding.top + h);
  pointsTotal.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pointsTotal[pointsTotal.length - 1].x, padding.top + h);
  ctx.closePath();
  const interestGrad = ctx.createLinearGradient(
    0,
    padding.top,
    0,
    padding.top + h
  );
  interestGrad.addColorStop(0, "rgba(56,189,248,0.55)");
  interestGrad.addColorStop(1, "rgba(56,189,248,0.15)");
  ctx.fillStyle = interestGrad;
  ctx.fill();

  // Площадь основного долга (снизу)
  ctx.beginPath();
  ctx.moveTo(pointsPrincipal[0].x, padding.top + h);
  pointsPrincipal.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pointsPrincipal[pointsPrincipal.length - 1].x, padding.top + h);
  ctx.closePath();
  const principalGrad = ctx.createLinearGradient(
    0,
    padding.top,
    0,
    padding.top + h
  );
  principalGrad.addColorStop(0, "rgba(34,197,94,0.6)");
  principalGrad.addColorStop(1, "rgba(34,197,94,0.2)");
  ctx.fillStyle = principalGrad;
  ctx.fill();

  // Линии поверх площадей
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  pointsTotal.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "rgba(56,189,248,0.9)";
  ctx.stroke();

  ctx.beginPath();
  pointsPrincipal.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "rgba(34,197,94,0.95)";
  ctx.stroke();
}

function init() {
  createScene();
  attachNumberMasks();
  renderScheduleChart();
  attachInstallmentToggle();
  attachPrepaymentControls();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

