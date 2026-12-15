const $ = (s) => document.querySelector(s),
  D = $("dialog"),
  A = $("article"),
  I = (n) =>
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`,
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const names = [
    "Dashboard",
    "Medical Bills",
    "Medical Records",
    "Appointments",
    "Prescriptions",
    "Referrals",
    "Providers",
    "Documents",
    "Calendar",
    "About this project",
    "Search results",
    "All deadlines",
  ],
  ico =
    "layout-dashboard receipt-text folder-heart calendar-days pill clipboard-list stethoscope files calendar-clock".split(
      " ",
    );
const day = (n = 0, d = new Date()) => {
    d.setDate(d.getDate() + n);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  },
  fmt = (s, o = { month: "short", day: "numeric", year: "numeric" }) =>
    new Date(s + "T12:00").toLocaleDateString("en-US", o),
  money = (n) =>
    Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
let page = 0,
  rows = [],
  month = day().slice(0, 7),
  picked = "",
  url,
  filter = "",
  q = "",
  today = day();
const db = indexedDB.open("miranda", 2);
function addSampleData(store, existing = []) {
  const add = (record) => {
    if (existing.some(r => r.t === record.t && r.title === record.title && r.provider === record.provider)) return;
    store.add(record);
    existing.push(record);
  };
  function seed(t, title, provider, n, category, status, amount) {
    add({
      t,
      title,
      provider,
      date: day(n),
      category,
      status,
      amount,
      sample: true,
      ...(amount ? { portal: "https://example.com/" } : {}),
      ...(status === "Paid" ? { paidDate: day(n) } : {}),
    });
  }
  seed(
    1,
    "Office visit",
    "Willow Creek Clinic",
    -3,
    "Consultation",
    "Unpaid",
    125,
  );
  seed(1, "Blood panel", "Evergreen Labs", 4, "Lab work", "Unpaid", 84.5);
  seed(1, "Eye exam", "Clearview Optical", 9, "Vision", "Unpaid", 75);
  seed(1, "Dental cleaning", "Maple Dental", -15, "Dental", "Paid", 95);
  add({ t: 3, title: "Physical therapy", provider: "Physical therapy clinic", date: "2026-12-16", time: "07:00", category: "Appointment", status: "Scheduled", sample: true });
  add({ t: 3, title: "Complete bloodwork", provider: "Laboratory", date: "2026-12-31", category: "Bloodwork", status: "Scheduled", notes: "Complete ordered laboratory tests before follow-up. Demonstration entry.", sample: true });
  add({ t: 3, title: "Specialist follow-up", provider: "Specialist clinic", date: "2027-01-04", time: "09:00", category: "Appointment", status: "Scheduled", sample: true });
  add({ t: 4, title: "Levothyroxine", provider: "Prescribing clinic", category: "Medication", status: "Active", sample: true });
  seed(4, "Distance glasses", "Clearview Optical", 120, "Glasses", "Active");
  seed(6, "Dr. Olivia Bennett", "Willow Creek Clinic", 0, "Primary care");
  seed(5, "Orthodontist referral", "Orthodontic clinic", 21, "Orthodontics", "Pending");
  seed(1, "Physical therapy visit", "Physical therapy clinic", -10, "Therapy", "Paid", 110);
  seed(1, "Hospital visit", "Hospital billing office", 6, "Hospital visit", "Unpaid", 240);
  ["Bloodwork order", "Prior medical records", "Glasses prescription", "Orthodontist referral"].forEach(
    (title, i) => {
      let provider = [
          "Laboratory",
          "Medical records office",
          "Vision clinic",
          "Orthodontic clinic",
        ][i],
        category = ["Lab order", "Archived records", "Vision", "Referral"][i];
      seed(2, title, provider, -2 - i * 6, category);
      let canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 520;
      let c = canvas.getContext("2d");
      c.fillStyle = "#eef4ea";
      c.fillRect(0, 0, 900, 520);
      c.fillStyle = "#295543";
      c.font = "34px Georgia";
      [
        provider,
        title,
        fmt(day(-2 - i * 6)),
        [
          "Example order — no actual results",
          "Example archive — no patient information",
          "Example prescription — no measurements",
          "Example referral — no patient information",
        ][i],
        "Fictional sample",
      ].forEach((s, j) => c.fillText(s, 50, 85 + j * 85));
      add({
        t: 7,
        title,
        provider,
        category,
        date: day(-2 - i * 6),
        sample: true,
        file: new File(
          [
            Uint8Array.from(atob(canvas.toDataURL().split(",")[1]), (x) =>
              x.charCodeAt(0),
            ),
          ],
          title + ".png",
          { type: "image/png" },
        ),
      });
    },
  );
}
db.onupgradeneeded = (event) => {
  if (event.oldVersion === 0) {
    const store = db.result.createObjectStore("items", {keyPath:"id", autoIncrement:true});
    addSampleData(store);
  } else {
    const store = event.target.transaction.objectStore("items");
    const count = store.count();
    count.onsuccess = () => {
      if (count.result === 0) addSampleData(store);
    };
  }
};
db.onblocked = () => alert("Close other tabs of this dashboard and refresh to finish the sample-data update.");
function restoreSampleData() {
  if (!confirm("Restore missing fictional sample entries? Your existing records will be kept.")) return;
  commitItems(store => {
    const request = store.getAll();
    request.onsuccess = () => addSampleData(store, request.result);
  });
}
db.onerror = () => alert("Enable browser storage to use this database.");
db.onsuccess = () => refresh();
const demoPaymentPage = "https://www.sapphirephysicaltherapy.com/pay-your-bill-1";
const isImportedDemoBill = r => r.t === 1 && r.sample === true && (r.provider === "Cedar Grove Medical (fictional demo)" || r.notes === "Imported from fictional sample email.");
function refresh() {
  let r = db.result.transaction("items").objectStore("items").getAll();
  r.onsuccess = () => {
    rows = r.result.map(r => isImportedDemoBill(r) && r.portal === "https://example.com/" ? {...r, portal: demoPaymentPage} : r);
    render();
  };
}
function commitItems(fn) {
  let tx = db.result.transaction("items", "readwrite");
  tx.oncomplete = () => {
    D.close();
    filter = q = picked = "";
    refresh();
  };
  tx.onabort = () => alert("Could not save. Check available browser storage.");
  fn(tx.objectStore("items"));
}
const active = (r) =>
    [1, 3, 4, 5].includes(r.t) &&
    r.date &&
    !["Completed", "Paid", "Inactive", "Cancelled"].includes(r.status),
  sorted = () =>
    rows.filter(active).sort((a, b) => a.date.localeCompare(b.date)),
  bills = () => sorted().filter((r) => r.t === 1),
  sum = () =>
    money(bills().reduce((s, r) => s + Math.round(100 * r.amount), 0) / 100);
function go(p) {
  page = p;
  q = filter = picked = "";
  month = day().slice(0, 7);
  document.body.classList.remove("open");
  D.close();
  render();
  scrollTo(0, 0);
}
function render() {
  $("aside").innerHTML =
    `<div class="brand">${I("heart-pulse")}<div>Miranda’s<small>Medical Database</small></div></div>${ico.map((n, i) => `${{ 0: "Overview", 1: "My health", 7: "Resources" }[i] ? `<label>${{ 0: "Overview", 1: "My health", 7: "Resources" }[i]}</label>` : ""}<button class="${page === i ? "selected" : ""}" onclick="go(${i})">${I(n)}${names[i]}</button>`).join("")}<button class="privacy" onclick="privacy()">${I("shield-check")}Stored locally</button>`;
  $("header").innerHTML =
    `<button class="mobile" aria-label="Menu" onclick="document.body.classList.toggle('open')">${I("menu")}</button><div class="search">${I("search")}<input type=search placeholder="Search records, bills, and more..." aria-label="Search" value="${esc(q)}" oninput="searchAll(this.value)"></div><button class="primary" onclick="edit(7)">${I("upload")}<span>Upload Document</span></button><button class="primary" style="white-space:nowrap;flex-shrink:0" onclick="quickAdd()">${I("plus")} Add New</button><button aria-label="Notifications" class="bell ${sorted().some((r) => r.date <= day(7)) ? "dot" : ""}" onclick="go(11)">${I("bell")}</button><button class="avatar" onclick="privacy()">M</button>`;
  content();
}
function searchAll(v) {
  q = v;
  page = v ? 10 : 0;
  filter = "";
  $("aside .selected")?.classList.remove("selected");
  content();
}
function content() {
  A.innerHTML = `<div class="heading"><h1>${names[page]}</h1>${page === 0 ? `<span>${I("calendar-days")}${fmt(day(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</span>` : page <= 7 ? `<button class="primary" onclick="edit(${page})">${I("plus")}${page === 7 ? "Upload Document" : "Add " + ["", "bill", "record", "appointment", "prescription", "referral", "provider"][page]}</button>` : ""}</div>`;
  if (page === 1) A.querySelector(".heading").insertAdjacentHTML("beforeend", `<button class="primary" onclick="importBillingEmail()">${I("receipt-text")} Import from Email</button>`);
  if (!page) return dashboard();
  if (page === 8) return calendar();
  let list =
    page === 11
      ? sorted()
      : rows.filter(
          (r) =>
            r.t !== 9 &&
            (page === 10 || page === r.t) &&
            Object.values(r)
              .concat(names[r.t], r.file?.name)
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
        );
  if (page !== 11)
    list.sort((a, b) =>
      page === 6
        ? a.title.localeCompare(b.title)
        : [2, 7].includes(page)
          ? b.date.localeCompare(a.date)
          : Number(!active(a)) - Number(!active(b)) ||
            String(a.date).localeCompare(b.date),
    );
  let options = [
    ...new Set(
      list
        .flatMap((r) => [r.category, r.provider, r.status, names[r.t], r.date])
        .filter(Boolean),
    ),
  ];
  A.innerHTML += `<div class="tools">${page === 1 ? "<b>" + sum() + " outstanding</b>" : ""}<select aria-label="Filter" onchange="filter=this.value;content()"><option value="">All items</option>${options.map((o) => `<option ${filter === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div><section>${show(list.filter((r) => !filter || [r.category, r.provider, r.status, names[r.t], r.date].includes(filter)))}</section>`;
}
function projectImpact() {
  const stats = [
    ["$17,590.10", "Total medical payments so far"],
    ["25", "Different medical providers"],
    ["7", "Different prescriptions"],
    ["11", "Separate healthcare websites"],
  ];
  return `<div style="margin:18px 0"><h3>My healthcare in numbers</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));gap:12px;margin:14px 0">${stats.map(([value,label]) => `<div style="background:#eef3eb;border:1px solid var(--line);border-radius:14px;padding:18px;min-width:0"><strong style="display:block;color:var(--green);font:600 clamp(22px,3vw,30px) lora;overflow-wrap:anywhere;margin-bottom:8px">${value}</strong><span>${label}</span></div>`).join("")}</div><small>Personal historical figures supplied by the project creator, separate from the demo's recorded payments.</small><h3>Why I came up with this</h3><p>I'm very disorganized and having to log into 11 different websites to pay bills and view medical documents is confusing. I also get lots of paperwork that I end up losing.</p></div>`;
}
function projectSolution() {
  return `<div style="margin:16px 0"><p>I added a file uploader so I can upload my documents, X-ray scans, orders and referrals.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px;margin:14px 0"><div style="background:#eef3eb;border-radius:12px;padding:16px"><h3>Document storage</h3><p>Upload, organize and retrieve PDFs and images, including scans, orders and referrals.</p></div><div style="background:#eef3eb;border-radius:12px;padding:16px"><h3>Appointments and deadlines</h3><p>Track medical visits, lab orders, prescriptions and reminders.</p></div><div style="background:#eef3eb;border-radius:12px;padding:16px"><h3>Payment tracking</h3><p>Import billing emails, review the extracted details, and track bills, payment history, and deadlines in one place.</p></div></div></div>`;
}
function saveText() {
  commitItems((s) =>
    document.querySelectorAll("textarea").forEach((e) => {
      let title = e.getAttribute("aria-label");
      s.put({
        ...rows.find((r) => r.t === 9 && r.title === title),
        title,
        t: 9,
        notes: e.value,
      });
    }),
  );
}
const panel = (title, p, html) =>
  `<section><div class="bar"><h2>${title}</h2><button onclick="go(${p})">View all ${I("arrow-right")}</button></div>${html}</section>`;
function dashboard() {
  A.innerHTML += `<div style="display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin:0 0 16px"><a class="primary" href="presentation.html" style="text-decoration:none">Presentation ${I("arrow-right")}</a></div>`;

  let due = sorted(),
    dashboardDue = due.filter(r => !isImportedDemoBill(r)),
    ap = due.filter((r) => r.t === 3 && r.date >= day()),
    docs = rows.filter((r) => r.t === 7).reverse(),
    paid = rows.filter((r) => r.t === 1 && r.status === "Paid").sort((a,b) => (b.paidDate || "").localeCompare(a.paidDate || "") || b.id - a.id);
  A.innerHTML += `<div class="stats">${[
    [
      1,
      "Outstanding bills",
      sum(),
      bills().length + " unpaid bills",
      "circle-dollar-sign",
    ],
    [
      11,
      "Upcoming deadlines",
      dashboardDue.filter((r) => r.date >= day() && r.date <= day(7)).length,
      "In the next 7 days",
      "clock-3",
    ],
    [
      3,
      "Appointments",
      ap.filter((r) => r.date <= day(30)).length,
      "In the next 30 days",
      "calendar-days",
    ],
  ]
    .map(
      ([p, n, v, l, i], k) =>
        `<button onclick="go(${p})">${botany(k)}<b>${I(i)}${n}</b><strong>${v}</strong><span>${l}</span></button>`,
    )
    .join(
      "",
    )}</div><div class="pair">${panel("Upcoming deadlines", 11, show(dashboardDue.slice(0, 4), "due"))}${`<section><div class="bar"><h2>Payment History</h2><button onclick="go(1);filter=\u0027Paid\u0027;content()">View all ${I("arrow-right")}</button></div>${show(paid.slice(0, 3), "history")}<div class="total">Total paid in recorded bills <b>${money(paid.reduce((total,r) => total + Math.round(Number(r.amount || 0)*100),0)/100)}</b></div></section>`}</div>${panel("Upcoming appointments &amp; bloodwork", 3, show(ap.slice(0, 4), "due"))}${panel("Recent documents", 7, show(docs.slice(0, 3)))}`;
  A.innerHTML += `<section><h2>The solution</h2>${projectSolution()}</section>`;
  A.innerHTML += `<section id="did-it-work"><h2>Did it work?</h2><h3>How it was used, and by whom:</h3><p>One of my friends was given a physical referral to an oral surgeon, so I had her test the website to see how easily she could add her paper.</p><h3>Did it fix the problem? How do you know:</h3><p>My friend was able to store her referral digitally instead of having to keep track of the physical document</p><h3>What you changed after testing:</h3><p>I added the patient portal links so users could access the relevant website directly from the dashboard instead of searching elsewhere.</p></section><footer style="justify-content:center">Miranda De La Cruz · BMIS 235</footer>`;
}
function flag(r) {
  if (!active(r)) return esc(r.status || "");
  return r.date < day()
    ? "<em>Overdue</em>"
    : r.date === day()
      ? "<em>Today</em>"
      : r.date <= day(7)
        ? "<em class=soon>Upcoming</em>"
        : esc(r.status);
}
function show(list, mode) {
  return (
    list
      .map((r) => {
        let bill = r.t === 1,
          d = r.date ? fmt(r.date) : "",
          due = mode === "due";
        return `<button class="row" onclick="view(${r.id})">${due ? `<div class=tile>${fmt(r.date, { month: "short" })}<b>${Number(r.date.slice(-2))}</b></div>` : `<div class="symbol s${r.t}">${I(bill ? (r.category === "Vision" ? "glasses" : r.category === "Lab work" ? "flask-conical" : "hospital") : r.file ? "file-text" : ico[r.t])}</div>`}<div class=detail><b>${esc(bill ? r.provider + (due ? " bill" : "") : r.title)}</b><small>${esc(due ? (bill ? r.title : r.provider) : bill ? (mode === "history" || r.status === "Paid" ? [r.title, r.paidDate ? "Paid " + fmt(r.paidDate) : "Payment date not recorded"].filter(Boolean).join(" · ") : "Due " + d) : [r.provider, r.category, page === 0 ? "" : d, r.time].filter(Boolean).join(" · "))}</small></div><div class=end>${bill && !due ? "<b>" + money(r.amount) + "</b>" : ""}${mode === "bill" && r.date >= day() ? "<em class=soon>Unpaid</em>" : page === 0 && r.file ? d : flag(r)}</div>${I("chevron-right")}</button>`;
      })
      .join("") || "<p>No items to show.</p>"
  );
}

function popup(title, html) {
  D.innerHTML = `<div class=bar><h2>${esc(title)}</h2><button aria-label="Close" onclick="D.close()">${I("x")}</button></div>${html}`;
  if (!D.open) D.showModal();
}
D.onclose = () => {
  if (url) URL.revokeObjectURL(url);
};
function privacy() {
  popup(
    "Miranda’s Medical Database",
    `<p>Records and files stay in this browser on this device. Anyone using this browser profile can see them. Clearing site data deletes them. Keep separate copies.</p><p>Sample entries are fictional. Most sample payment links lead to example.com; the imported demo bill links to a real clinic billing page for illustration only. Do not make a payment for a sample bill.</p><button onclick="if(confirm('Remove all fictional samples, including edited samples?'))commitItems(s=>rows.filter(r=>r.sample).forEach(r=>s.delete(r.id)))">Remove sample data</button> <button class="primary" onclick="restoreSampleData()">Restore sample data</button>`,
  );
}
const labels = {
  title: "Title",
  provider: "Provider",
  category: "Category",
  date: "Date",
  status: "Status",
  amount: "Amount ($)",
  paidDate: "Payment date (optional)",
  portal: "Payment portal",
  notes: "Notes",
  time: "Time",
  phone: "Phone",
  address: "Address",
  details: "Dosage or lens details",
};
function view(id) {
  let r = rows.find((x) => x.id === id);
  if (r.file) url = URL.createObjectURL(r.file);
  popup(
    r.title,
    `${r.sample ? "<p>Fictional sample</p>" : ""}${isImportedDemoBill(r) ? "<p><small>The payment link opens an unrelated real clinic’s public billing page for demonstration only. No payment is due.</small></p>" : ""}${r.file ? (r.file.type === "application/pdf" ? `<iframe title="PDF" src="${url}"></iframe>` : `<img src="${url}" alt="Document">`) : ""}${Object.keys(
      labels,
    )
      .filter((k) => k !== "title" && r[k])
      .map(
        (k) =>
          `<p><b>${labels[k]}</b> &nbsp; ${k === "portal" ? `<a href="${esc(r[k])}" target=_blank rel="noopener noreferrer">Open payment portal ↗</a>` : k === "amount" ? money(r[k]) : esc(r[k])}</p>`,
      )
      .join(
        "",
      )}${r.sourceEmail ? `<details style="margin:14px 0"><summary>Original billing email</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.sourceEmail)}</pre></details>` : ""}<footer><button onclick="if(confirm('Delete this item permanently?'))commitItems(s=>s.delete(${id}))">${I("trash-2")} Delete</button>${r.file ? `<a download="${esc(r.file.name)}" href="${url}">Download</a>` : ""}<button class=primary onclick="edit(${r.t},${id})">${I("pencil")} Edit</button></footer>`,
  );
}
function quickAdd() {
  const options = [
    [3, "calendar-days", "Appointment", "Appointment"],
    [3, "calendar-days", "Bloodwork or lab order", "Bloodwork"],
    [1, "receipt-text", "Medical bill"],
    [2, "folder-heart", "Medical record"],
    [4, "pill", "Prescription"],
    [5, "clipboard-list", "Referral"],
    [6, "stethoscope", "Medical provider"],
    [7, "upload", "Upload document"],
  ];
  popup("Add New", '<p>Choose what you want to add to your dashboard.</p>' +
    options.map(([t, icon, label, category]) =>
      `<button type="button" class="row" onclick="quickEdit(${t}, '${category || ""}')"><div class="symbol">${I(icon)}</div><div class="detail"><b>${label}</b></div>${I("chevron-right")}</button>`
    ).join(""));
}
function quickEdit(t, category) {
  edit(t);
  const field = D.querySelector('select[name="category"]');
  if (category && field) field.value = category;
}
function extractBillingEmail(raw) {
  const text=raw.replace(/\r\n?/g,"\n");
  const get=(re)=>text.match(re)?.[1]?.trim()||"";
  const from=get(/^From:[ \t]*(.+)$/im);
  const provider=get(/^(?:Provider|Medical provider|Facility|Practice|Hospital|Clinic):[ \t]*(.+)$/im) || (from.includes("<") ? from.split("<")[0].trim().replace(/^"|"$/g,"") : "");
  const title=get(/^Subject:[ \t]*(.+)$/im)||"Medical bill";
  const amt=get(/\b(?:amount due|balance due|patient balance|total due|outstanding balance|amount paid)[ \t]*:?[ \t]*\$[ \t]*([\d,]+(?:\.\d{2})?)/i);
  const amount=amt ? Number(amt.replace(/,/g,"")).toFixed(2) : "";
  function parseDate(v) {
    let m=v.match(/\b(\d{4})-(\d{2})-(\d{2})\b/),y,mo,d;
    if(m) [,y,mo,d]=m;
    else if((m=v.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/))) [,mo,d,y]=m;
    else if((m=v.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[ \t]+(\d{1,2})(?:st|nd|rd|th)?,?[ \t]+(\d{4})\b/i))) {
      y=m[3];d=m[2];mo=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m[1].slice(0,3).toLowerCase())+1;
    } else return "";
    const iso=String(y).padStart(4,"0")+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0");
    const dt=new Date(iso+"T12:00:00Z");
    return Number.isFinite(dt.getTime()) && dt.toISOString().slice(0,10)===iso ? iso : "";
  }
  const date=parseDate(get(/\b(?:payment due date|due date|payment deadline|pay by|due on|due by)[ \t]*:?[ \t]*([^\n]+)/i));
  const status=/^(?:payment status|status):[ \t]*paid\b/im.test(text)?"Paid":"Unpaid";
  const paidDate=status==="Paid"?parseDate(get(/^(?:payment date|paid on):[ \t]*(.+)$/im)):"";
  const portal=get(/^(?:payment portal|payment link):[ \t]*(https:\/\/[^\s<>]+)/im);
  return {title,provider,amount,date,status,paidDate,portal};
}

function demoBillingEmail() {
  return "From: Cedar Grove Medical (fictional demo) <billing@example.com>\nSubject: Physical therapy billing statement\nProvider: Cedar Grove Medical (fictional demo)\nAmount due: $142.50\nDue date: " + fmt(day(4), {month:"long",day:"numeric",year:"numeric"}) + "\nStatus: Unpaid\nPayment portal: " + demoPaymentPage + "\n\nThis is a fictional billing email for the class demonstration. The external clinic link is an illustration only; no payment is due.";
}

function reviewBillingEmail(raw, keepSource = true) {
  const sample = raw.trim() === demoBillingEmail().trim();
  const data = extractBillingEmail(raw);
  edit(1, undefined, {...data, sample, notes:sample?"Imported from fictional sample email.":"Imported from pasted email. Verify all billing details.", ...(keepSource?{sourceEmail:raw}:{})});
}
function importBillingEmail() {
  popup("Import from Email", `<p>Choose how to import a billing email.</p><section style="margin:12px 0;padding:16px;background:#eef3eb;border-radius:12px"><h3 style="margin-top:0">Gmail demo</h3><p>Connect to a simulated inbox with fictional messages. No actual Gmail account or sign-in is required.</p><button type="button" class="primary" onclick="connectDemoInbox()">Connect demo Gmail account</button></section><form id="email-import"><label>Or paste a billing email<textarea name="email" required rows="6" maxlength="40000" placeholder="Paste a billing email here"></textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" name="keepSource" style="width:auto"> Keep original email text with the bill</label><button type="button" onclick="this.form.elements.email.value=demoBillingEmail();this.form.elements.keepSource.checked=true">Load fictional sample email</button><p><small>Use fictional information for this public prototype. Review extracted fields before saving.</small></p><button class="primary" type="submit">Extract bill details</button></form>`);
  $("#email-import").onsubmit = e => {
    e.preventDefault();
    const raw = e.target.elements.email.value.trim();
    if(raw) reviewBillingEmail(raw,e.target.elements.keepSource.checked);
  };
}
function connectDemoInbox() {
  popup("Gmail demo inbox", `<div style="background:#eef3eb;border-radius:12px;padding:14px;margin:12px 0"><strong>Demo account connected</strong><p style="margin:6px 0">medical-demo@example.com</p><small>Simulated connection · No real email access</small></div><div class="bar"><h3>Inbox · 3 messages</h3><button type="button" onclick="importBillingEmail()">Disconnect</button></div><p><small>One billing email found. Select it to review and import.</small></p><button type="button" class="row" onclick="openDemoBillingMessage()"><div class="symbol">${I("receipt-text")}</div><div class="detail"><b>Cedar Grove Medical</b><small>Physical therapy billing statement · $142.50 due</small></div><span>View bill</span>${I("chevron-right")}</button><div class="row"><div class="symbol">${I("calendar-days")}</div><div class="detail"><b>Evergreen Labs</b><small>Appointment confirmation · Not a bill</small></div></div><div class="row"><div class="symbol">${I("info")}</div><div class="detail"><b>Willow Creek Clinic</b><small>Office hours update · Not a bill</small></div></div><p><small>All messages and the account are fictional examples.</small></p>`);
}
function openDemoBillingMessage() {
  popup("Physical therapy billing statement", `<p><small>Fictional email · From demo inbox</small></p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;background:#f4f6f1;padding:16px;border-radius:12px">${esc(demoBillingEmail())}</pre><footer><button type="button" onclick="connectDemoInbox()">Back to inbox</button><button type="button" class="primary" onclick="reviewBillingEmail(demoBillingEmail(),true)">Extract bill details</button></footer>`);
}

function edit(t, id, prefill) {
  let r = rows.find((x) => x.id === id) || { t, date: day(), ...prefill },
    fields =
      [
        "",
        "title provider amount date status paidDate portal",
        "title provider date category",
        "title provider category date time status",
        "title provider category details date status",
        "title provider category date status",
        "title provider category phone address",
        "title provider category date",
      ][t] + " notes";
  let choices = {
    status: [
      null,
      ["Unpaid", "Paid"],
      null,
      ["Scheduled", "Completed", "Cancelled"],
      ["Active", "Inactive"],
      ["Pending", "Completed"],
    ][t],
    category:
      t === 3
        ? ["Appointment", "Bloodwork"]
        : t === 4
          ? ["Medication", "Glasses"]
          : null,
  };
  popup(
    id ? "Edit item" : prefill ? "Review imported bill" : t === 7 ? "Upload Document" : names[t],
    `<form>${prefill ? `<p>Review the extracted details and fill in missing fields. Confirm the amount, status, deadline and payment link before saving. ${prefill.sample ? "Fictional demo email." : "Information stays in this browser."}</p>` : ""}${t === 7 ? `<label>${id ? "Replace file (optional)" : "PDF, JPG or PNG"}<input type=file name=file accept=".pdf,.jpg,.jpeg,.png" ${id ? "" : "required"} onchange="if(!this.form.elements.title.value)this.form.elements.title.value=this.files[0]?.name||''"></label>` : ""}${fields
      .split(" ")
      .map(
        (k) =>
          `<label>${k === "date" ? { 1: "Due date", 4: "Refill or expiration date", 5: "Deadline" }[t] || "Date" : k === "title" && t === 6 ? "Name" : k === "provider" && t === 6 ? "Practice" : labels[k]}${choices[k] ? `<select name=${k}>${choices[k].map((v) => `<option ${v === r[k] ? "selected" : ""}>${v}</option>`).join("")}</select>` : k === "notes" ? `<textarea name=notes>${esc(r.notes)}</textarea>` : `<input name=${k} type=${{ amount: "number", date: "date", paidDate: "date", time: "time", portal: "url" }[k] || "text"} ${k === "amount" ? "min=0.01 step=0.01 required" : k === "portal" ? 'placeholder="https://" pattern="https://.+"' : k === "title" || k === "date" || (k === "provider" && t === 1) ? "required" : ""} value="${esc(r[k])}">`}</label>`,
      )
      .join("")}<button class=primary>${prefill ? "Review & Add to Medical Bills" : "Save"}</button></form>`,
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(e.target));
    if (!data.title.trim()) return alert("Enter a title.");
    if (t === 1 && data.status !== "Paid") data.paidDate = "";
    if (data.file) {
      if (!data.file.name) delete data.file;
      else {
        let f = data.file,
          h = Array.from(
            new Uint8Array(await f.slice(0, 5).arrayBuffer()),
          ).join(",");
        if (
          !f.size ||
          !h.startsWith(
            {
              "image/png": "137,80,78,71",
              "image/jpeg": "255,216,255",
              "application/pdf": "37,80,68,70,45",
            }[f.type],
          )
        )
          return alert("Choose a valid PDF, JPG or PNG.");
      }
    }
    if (data.portal) {
      try {
        if (new URL(data.portal).protocol !== "https:") throw Error();
      } catch {
        return alert("Use a valid HTTPS link.");
      }
    }
    if (t === 1 && !data.provider.trim()) return alert("Enter a provider.");
    if (prefill && rows.some(x => x.t === 1 && x.provider === data.provider && Number(x.amount) === Number(data.amount) && x.date === data.date && x.title === data.title) && !confirm("A similar bill is already saved. Add another?")) return;
    if (prefill) page = 1;
    commitItems((s) =>
      s.put({ ...r, ...data, ...(data.file ? { sample: false } : {}) }),
    );
  };
}
function shift(n) {
  month = day(
    0,
    new Date(+month.slice(0, 4), +month.slice(5) - 1 + n, 1),
  ).slice(0, 7);
  picked = "";
  content();
}
function calendar() {
  let start = month + "-01",
    date = new Date(start + "T12:00"),
    list = sorted().filter((r) => r.date.startsWith(month));
  A.innerHTML += `<section><div class=bar><button aria-label="Previous month" onclick="shift(-1)">${I("chevron-left")}</button><h2>${fmt(start, { month: "long", year: "numeric" })}</h2><button aria-label="Next month" onclick="shift(1)">${I("chevron-right")}</button></div><div class=grid>${[..."SMTWTFS"].map((x) => "<b>" + x + "</b>").join("")}${"<i></i>".repeat(date.getDay())}${Array.from(
    { length: 31 },
    (_, i) => day(i, new Date(date)),
  )
    .filter((s) => s.startsWith(month))
    .map(
      (s) =>
        `<button class="${s === picked ? "selected" : ""} ${s === day() ? "today" : ""} ${list.some((r) => r.date === s) ? "dot" : ""}" onclick="picked=picked==='${s}'?'':'${s}';content()">${+s.slice(-2)}</button>`,
    )
    .join(
      "",
    )}</div></section><section><h2>${picked ? fmt(picked) : "Monthly deadlines"}</h2>${show(
    list.filter((r) => !picked || r.date === picked),
    "due",
  )}</section>`;
}
setInterval(() => {
  if (today !== day() && !D.open && page !== 9) {
    today = day();
    render();
  }
}, 30000);
function botany(k) {
  let a = "",
    colors = [
      ["#537c61", "#789974", "#97af87"],
      ["#a27648", "#bf9456", "#dbb579"],
      ["#766693", "#9582ae", "#b59fc8"],
    ][k];
  for (let j = 0; j < 4; j++) {
    let x = 22 + j * 28,
      y = [58, 22, 44, 10][j],
      dx = 88 - x;
    a += `<path d="M88 170 Q${x + 8} 95 ${x} ${y}" stroke="${colors[0]}" fill="none" stroke-width="1.4"/>`;
    for (let i = 0; i < 9; i++) {
      let t = i / 10,
        X = x + 16 * t + (dx - 16) * t * t,
        Y = y + (95 - y) * 2 * t + (y - 20) * t * t,
        w = k === 2 && i < 5 ? 5 : k ? 7 : 12,
        h = k === 2 && i < 5 ? 15 : 24 + i;
      a += `<g transform="translate(${X} ${Y}) rotate(${(i % 2 ? 1 : -1) * (32 + i * 3) - 15})" opacity=".84"><path fill="${colors[(i + j) % 3]}" d="M0 0 Q${-w * 1.6} ${-h * 0.6} 0 -${h} Q${w * 1.4} ${-h * 0.55} 0 0"/><path stroke="#fff" opacity=".45" d="M0 0L0 -${h * 0.83}"/></g>`;
    }
    if (k === 1) {
      for (let i = 0; i < 12; i++)
        a += `<ellipse transform="translate(${x} ${y}) rotate(${30 * i})" cy="-12" rx="4.5" ry="11" fill="#fffcf0"/>`;
      a += `<circle cx="${x}" cy="${y}" r="7" fill="#cd903b"/>`;
    }
  }
  return `<svg class=art viewBox="-10 -20 150 180">${a}</svg>`;
}

document.addEventListener("click", (e) => {
  if (
    document.body.classList.contains("open") &&
    !e.target.closest("aside,.mobile")
  )
    document.body.classList.remove("open");
});
