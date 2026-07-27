function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
  }
  return "x" + (h >>> 0).toString(16);
}

const BANK_ACC = "syedusman123";
const BANK_PASS = "syedu2";
const KEY = "bank_system_v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function save(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function init() {
  const data = load();
  if (!data[BANK_ACC]) {
    data[BANK_ACC] = {
      name: "Bank Staff",
      acc: BANK_ACC,
      pass: hash(BANK_PASS),
      bal: 100000,
      isBank: true,
      day: today(),
      used: 0,
      tx: []
    };
    save(data);
  }
}
init();

function money(n) {
  return "$" + Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function msg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = "message " + type;
  setTimeout(() => el.className = "message", 4000);
}

function getCurrentUser() {
  return sessionStorage.getItem("currentUser");
}

function setCurrentUser(acc) {
  sessionStorage.setItem("currentUser", acc);
}

function clearCurrentUser() {
  sessionStorage.removeItem("currentUser");
}

function exportData() {
  const data = load();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bank-data.json";
  a.click();
  URL.revokeObjectURL(url);
  alert("Data exported!\nFile: bank-data.json\nSend this file to your other device.");
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data[BANK_ACC]) {
        alert("Invalid file!");
        return;
      }
      if (confirm("Replace all current data with imported data?")) {
        save(data);
        alert("Data imported successfully! Refreshing...");
        location.reload();
      }
    } catch (err) {
      alert("Error reading file.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function login() {
  init();
  const acc = document.getElementById("login-acc").value.trim();
  const pass = document.getElementById("login-pass").value;
  const data = load();
  const user = data[acc];

  if (!user) {
    alert("Account not found.\nContact bank staff to open an account.");
    return;
  }
  if (user.pass !== hash(pass)) {
    alert("Incorrect password");
    return;
  }

  setCurrentUser(acc);

  if (user.isBank) {
    window.location.href = "bank.html";
  } else {
    window.location.href = "user.html";
  }
}

function logout() {
  clearCurrentUser();
  window.location.href = "index.html";
}

function checkUserAuth() {
  const acc = getCurrentUser();
  if (!acc) {
    window.location.href = "index.html";
    return null;
  }
  const data = load();
  const user = data[acc];
  if (!user || user.isBank) {
    window.location.href = "index.html";
    return null;
  }
  return user;
}

function updateUser() {
  const user = checkUserAuth();
  if (!user) return;

  const data = load();
  let u = data[user.acc];
  if (u.day !== today()) {
    u.day = today();
    u.used = 0;
  }
  data[user.acc] = u;
  save(data);

  document.getElementById("user-welcome").textContent = "Welcome, " + u.name;
  document.getElementById("user-acc").textContent = u.acc;
  document.getElementById("user-name").textContent = u.name;
  document.getElementById("user-balance").textContent = money(u.bal);
  document.getElementById("used-today").textContent = money(u.used);
  document.getElementById("remain-today").textContent = money(Math.max(0, 50000 - u.used));
  renderHistory("user-history", u.tx);
}

function transfer() {
  const user = checkUserAuth();
  if (!user) return;

  const to = document.getElementById("to-acc").value.trim();
  const amt = parseFloat(document.getElementById("amount").value);
  const pass = document.getElementById("user-pass").value;

  if (!to || !amt || amt <= 0) return msg("user-msg", "Enter valid details", "error");
  if (amt > 10000) return msg("user-msg", "Maximum $10,000 per transfer", "error");
  if (!pass) return msg("user-msg", "Password required", "error");

  const data = load();
  let sender = data[user.acc];
  if (sender.day !== today()) {
    sender.day = today();
    sender.used = 0;
  }

  if (sender.pass !== hash(pass)) return msg("user-msg", "Incorrect password", "error");
  if (to === user.acc) return msg("user-msg", "Cannot transfer to yourself", "error");
  if (!data[to]) return msg("user-msg", "Recipient account not found", "error");
  if (data[to].isBank) return msg("user-msg", "Cannot transfer to bank staff", "error");
  if (sender.bal < amt) return msg("user-msg", "Insufficient balance", "error");
  if (sender.used + amt > 50000) return msg("user-msg", "Daily limit exceeded", "error");

  sender.bal -= amt;
  data[to].bal += amt;
  sender.used += amt;

  const now = new Date().toISOString();
  sender.tx.unshift({ t: "out", a: amt, d: now, n: "To " + to + " (" + data[to].name + ")" });
  data[to].tx.unshift({ t: "in", a: amt, d: now, n: "From " + user.acc + " (" + sender.name + ")" });

  data[user.acc] = sender;
  save(data);
  updateUser();

  document.getElementById("to-acc").value = "";
  document.getElementById("amount").value = "";
  document.getElementById("user-pass").value = "";
  msg("user-msg", "Successfully sent " + money(amt), "success");
}

function checkBankAuth() {
  const acc = getCurrentUser();
  if (!acc) {
    window.location.href = "index.html";
    return null;
  }
  const data = load();
  const user = data[acc];
  if (!user || !user.isBank) {
    window.location.href = "index.html";
    return null;
  }
  return user;
}

function updateBank() {
  const user = checkBankAuth();
  if (!user) return;

  const data = load();
  document.getElementById("bank-balance").textContent = money(data[BANK_ACC].bal);
  renderHistory("bank-history", data[BANK_ACC].tx);
  renderAccounts();
}

function showTab(name) {
  ["accounts", "create", "deposit", "withdraw", "password"].forEach(t => {
    const el = document.getElementById("tab-" + t);
    if (el) el.classList.toggle("hidden", t !== name);
  });
  document.querySelectorAll(".tab").forEach(btn => btn.classList.remove("active"));
  if (event && event.target) event.target.classList.add("active");
  if (name === "accounts") renderAccounts();
}

function renderAccounts() {
  const data = load();
  const list = document.getElementById("all-accounts");
  if (!list) return;

  const arr = Object.values(data).sort((a, b) => (b.isBank ? 1 : 0) - (a.isBank ? 1 : 0));

  list.innerHTML = arr.map(u => `
    <div class="account-card ${u.isBank ? "staff" : ""}">
      <div>
        <div style="font-weight:600">\( {u.name} \){u.isBank ? ' <span class="admin-badge">STAFF</span>' : ""}</div>
        <div style="font-size:0.8rem;color:#666">${u.acc}</div>
      </div>
      <div style="font-weight:700;color:#006064">${money(u.bal)}</div>
    </div>
  `).join("");
}

function createAccount() {
  const user = checkBankAuth();
  if (!user) return;

  const name = document.getElementById("new-name").value.trim();
  const acc = document.getElementById("new-acc").value.trim();
  const pass = document.getElementById("new-pass").value;
  const staff = document.getElementById("new-staff").value;

  if (!name || !acc || !pass) return msg("bank-msg", "Please fill all fields", "error");
  if (pass.length < 4) return msg("bank-msg", "Password too short", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(staff)) return msg("bank-msg", "Incorrect staff password", "error");
  if (data[acc]) return msg("bank-msg", "Account already exists", "error");
  if (acc === BANK_ACC) return msg("bank-msg", "Reserved account number", "error");

  data[acc] = {
    name, acc,
    pass: hash(pass),
    bal: 0,
    isBank: false,
    day: today(),
    used: 0,
    tx: []
  };

  data[BANK_ACC].tx.unshift({
    t: "create", a: 0, d: new Date().toISOString(),
    n: "Opened account " + acc + " for " + name
  });

  save(data);
  updateBank();

  document.getElementById("new-name").value = "";
  document.getElementById("new-acc").value = "";
  document.getElementById("new-pass").value = "";
  document.getElementById("new-staff").value = "";
  msg("bank-msg", "Account created for " + name, "success");
}

function deposit() {
  const user = checkBankAuth();
  if (!user) return;

  const acc = document.getElementById("dep-acc").value.trim();
  const amt = parseFloat(document.getElementById("dep-amt").value);
  const pass = document.getElementById("dep-pass").value;

  if (!acc || !amt || amt <= 0) return msg("bank-msg", "Enter valid details", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(pass)) return msg("bank-msg", "Incorrect staff password", "error");
  if (!data[acc] || data[acc].isBank) return msg("bank-msg", "Customer not found", "error");

  data[acc].bal += amt;
  const now = new Date().toISOString();
  data[acc].tx.unshift({ t: "dep", a: amt, d: now, n: "Cash deposit by bank" });
  data[BANK_ACC].tx.unshift({ t: "dep", a: amt, d: now, n: "Deposited to " + acc });

  save(data);
  updateBank();

  document.getElementById("dep-acc").value = "";
  document.getElementById("dep-amt").value = "";
  document.getElementById("dep-pass").value = "";
  msg("bank-msg", "Deposited " + money(amt), "success");
}

function withdraw() {
  const user = checkBankAuth();
  if (!user) return;

  const acc = document.getElementById("wd-acc").value.trim();
  const amt = parseFloat(document.getElementById("wd-amt").value);
  const pass = document.getElementById("wd-pass").value;

  if (!acc || !amt || amt <= 0) return msg("bank-msg", "Enter valid details", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(pass)) return msg("bank-msg", "Incorrect staff password", "error");
  if (!data[acc] || data[acc].isBank) return msg("bank-msg", "Customer not found", "error");
  if (data[acc].bal < amt) return msg("bank-msg", "Insufficient balance", "error");

  data[acc].bal -= amt;
  const now = new Date().toISOString();
  data[acc].tx.unshift({ t: "wd", a: amt, d: now, n: "Cash withdrawal by bank" });
  data[BANK_ACC].tx.unshift({ t: "wd", a: amt, d: now, n: "Withdrew from " + acc });

  save(data);
  updateBank();

  document.getElementById("wd-acc").value = "";
  document.getElementById("wd-amt").value = "";
  document.getElementById("wd-pass").value = "";
  msg("bank-msg", "Withdrew " + money(amt), "success");
}

function changePass() {
  const user = checkBankAuth();
  if (!user) return;

  const acc = document.getElementById("pw-acc").value.trim();
  const np = document.getElementById("pw-new").value;
  const sp = document.getElementById("pw-staff").value;

  if (!acc || !np) return msg("bank-msg", "Please fill all fields", "error");
  if (np.length < 4) return msg("bank-msg", "Password too short", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(sp)) return msg("bank-msg", "Incorrect staff password", "error");
  if (!data[acc] || data[acc].isBank) return msg("bank-msg", "Customer not found", "error");

  data[acc].pass = hash(np);
  const now = new Date().toISOString();
  data[acc].tx.unshift({ t: "pw", a: 0, d: now, n: "Password changed by bank" });
  data[BANK_ACC].tx.unshift({ t: "pw", a: 0, d: now, n: "Changed password for " + acc });

  save(data);
  updateBank();

  document.getElementById("pw-acc").value = "";
  document.getElementById("pw-new").value = "";
  document.getElementById("pw-staff").value = "";
  msg("bank-msg", "Password changed successfully", "success");
}

function resetSystem() {
  if (confirm("Delete ALL data? This cannot be undone.")) {
    localStorage.removeItem(KEY);
    clearCurrentUser();
    alert("System reset complete.");
    window.location.href = "index.html";
  }
}

function renderHistory(id, tx) {
  const list = document.getElementById(id);
  if (!list) return;

  if (!tx || tx.length === 0) {
    list.innerHTML = '<div style="padding:20px;text-align:center;color:#888">No transactions yet</div>';
    return;
  }

  list.innerHTML = tx.map(t => {
    let label = "", color = "#333", sign = "";

    if (t.t === "out") { label = "Sent"; color = "#dc3545"; sign = "-"; }
    else if (t.t === "in") { label = "Received"; color = "#28a745"; sign = "+"; }
    else if (t.t === "dep") { label = "Deposit"; color = "#28a745"; sign = "+"; }
    else if (t.t === "wd") { label = "Withdraw"; color = "#dc3545"; sign = "-"; }
    else if (t.t === "create") { label = "Account Opened"; }
    else if (t.t === "pw") { label = "Password Changed"; }

    return `
      <div class="history-item">
        <div>
          <b>${label}</b><br>
          <small style="color:#777">${t.n || ""}</small>
        </div>
        <div style="color:${color};font-weight:700">
          \( {t.a ? sign + money(t.a).replace(" \)", "") : ""}
        </div>
      </div>
    `;
  }).join("");
}

