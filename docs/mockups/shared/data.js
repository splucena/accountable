// Sample data shared by all three mockups, so every direction shows the same figures.
// "Today" is Friday 27 November 2026.
(function () {
  const stages = [
    { key: "new", name: "New", color: "#06D6A0", ink: "#073B4C", text: "#037A5C", tint: "#E3FAF3", prob: 10 },
    { key: "qualified", name: "Qualified", color: "#FFC145", ink: "#073B4C", text: "#8A5A00", tint: "#FFF5DE", prob: 25 },
    { key: "proposal", name: "Proposal", color: "#F78C6B", ink: "#073B4C", text: "#B4532F", tint: "#FEEDE7", prob: 50 },
    { key: "negotiation", name: "Negotiation", color: "#118AB2", ink: "#FFFFFF", text: "#0B6A8A", tint: "#E2F1F6", prob: 75, deep: "#0B6A8A" },
    { key: "won", name: "Won", color: "#073B4C", ink: "#CDD8DB", text: "#073B4C", tint: "#E1E8EA", prob: 100 },
    { key: "lost", name: "Lost", color: "#9FB0B5", ink: "#073B4C", text: "#5B6E74", tint: "#EEF1F2", prob: 0 },
  ];

  const cards = {
    new: [
      { name: "Fleet tracking pilot", org: "Halvorsen Logistics", contact: "Priya Raman", value: 24000, prob: 10, close: "15 Jan 2027" },
      { name: "Website rebuild", org: "Cedar & Pine Interiors", contact: "Elena Ortiz", value: 18500, prob: 10, close: "30 Jan 2027" },
      { name: "Payroll module", org: "Brightwater Dental", contact: "Marcus Bell", value: 9800, prob: 10, close: "18 Dec 2026" },
      { name: "Staff training package", org: "Lumen Health", contact: "Sam Whitfield", value: 12000, prob: 10, close: "10 Feb 2027" },
      { name: "Inventory audit", org: "Oakridge Hardware", contact: "Dev Patel", value: 7500, prob: 10, close: "20 Nov 2026", late: true },
    ],
    qualified: [
      { name: "Annual support contract", org: "Northgate Credit Union", contact: "Tomás Nguyen", value: 42000, prob: 25, close: "8 Jan 2027" },
      { name: "Cold chain sensors", org: "Halvorsen Logistics", contact: "Priya Raman", value: 36500, prob: 25, close: "22 Dec 2026" },
      { name: "Clinic scheduling", org: "Lumen Health", contact: "Sam Whitfield", value: 28000, prob: 25, close: "18 Nov 2026", late: true },
      { name: "Showroom displays", org: "Cedar & Pine Interiors", contact: "Elena Ortiz", value: 15000, prob: 25, close: "20 Jan 2027" },
    ],
    proposal: [
      { name: "Plant maintenance software", org: "Kestrel Engineering", contact: "Grace Okafor", value: 64000, prob: 50, close: "15 Dec 2026" },
      { name: "Branch kiosks", org: "Northgate Credit Union", contact: "Tomás Nguyen", value: 48000, prob: 50, close: "30 Dec 2026" },
      { name: "Second site rollout", org: "Brightwater Dental", contact: "Marcus Bell", value: 22500, prob: 40, close: "24 Nov 2026", late: true },
      { name: "E-commerce integration", org: "Oakridge Hardware", contact: "Dev Patel", value: 31000, prob: 50, close: "12 Jan 2027" },
    ],
    negotiation: [
      { name: "Engineering suite renewal", org: "Kestrel Engineering", contact: "Grace Okafor", value: 86000, prob: 75, close: "5 Dec 2026" },
      { name: "Data warehouse", org: "Lumen Health", contact: "Sam Whitfield", value: 54000, prob: 75, close: "11 Dec 2026" },
      { name: "Route planning licences", org: "Halvorsen Logistics", contact: "Priya Raman", value: 39500, prob: 75, close: "25 Nov 2026", late: true },
    ],
    won: [
      { name: "Brand refresh", org: "Cedar & Pine Interiors", contact: "Elena Ortiz", value: 21000, prob: 100, close: "24 Nov 2026" },
      { name: "Card terminals", org: "Northgate Credit Union", contact: "Tomás Nguyen", value: 34000, prob: 100, close: "19 Nov 2026" },
      { name: "Hygiene supplies contract", org: "Brightwater Dental", contact: "Marcus Bell", value: 6000, prob: 100, close: "12 Nov 2026" },
      { name: "Safety inspections", org: "Kestrel Engineering", contact: "Grace Okafor", value: 18000, prob: 100, close: "4 Nov 2026" },
    ],
    lost: [
      { name: "Telehealth pilot", org: "Lumen Health", contact: "Sam Whitfield", value: 26000, prob: 0, close: "21 Nov 2026", lostFrom: "Proposal" },
      { name: "Warehouse robotics", org: "Halvorsen Logistics", contact: "Priya Raman", value: 58000, prob: 0, close: "6 Nov 2026", lostFrom: "Negotiation" },
      { name: "Dental imaging", org: "Brightwater Dental", contact: "Marcus Bell", value: 14000, prob: 0, close: "28 Oct 2026", lostFrom: "Qualified" },
    ],
  };

  // Won and Lost columns count every closed deal, though only the latest cards are shown.
  const closedTotals = { won: { count: 68, value: 756000 }, lost: { count: 21, value: 262000 } };

  const columns = stages.map((s) => {
    const list = cards[s.key];
    let count, value, expected;
    if (closedTotals[s.key]) {
      count = closedTotals[s.key].count;
      value = closedTotals[s.key].value;
      expected = Math.round((value * s.prob) / 100);
    } else {
      count = list.length;
      value = list.reduce((a, c) => a + c.value, 0);
      expected = Math.round(list.reduce((a, c) => a + (c.value * c.prob) / 100, 0));
    }
    return { ...s, cards: list, count, value, expected, open: !closedTotals[s.key] };
  });
  const openCols = columns.filter((c) => c.open);
  const openValue = openCols.reduce((a, c) => a + c.value, 0);
  const openExpected = openCols.reduce((a, c) => a + c.expected, 0);
  const openCount = openCols.reduce((a, c) => a + c.count, 0);
  const lateCount = openCols.reduce((a, c) => a + c.cards.filter((d) => d.late).length, 0);

  const months = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  const revenue = [42000, 38000, 51000, 47000, 63000, 58000, 71000, 66000, 79000, 74000, 88000, 79000];
  const wonCount = [4, 3, 5, 4, 6, 5, 7, 6, 7, 6, 8, 7];

  window.MOCK = {
    todayLong: "Friday 27 November 2026",
    stages,
    columns,
    openValue,
    openExpected,
    openCount,
    lateCount,
    months,
    revenue,
    wonCount,
    kpis: {
      openValue,
      openExpected,
      wonThisMonth: revenue[11],
      wonLastMonth: revenue[10],
      dealsWonThisMonth: wonCount[11],
      dealsWonLastMonth: wonCount[10],
    },
    // Value of deals created in the last 12 months that reached at least each stage.
    funnel: [
      { name: "New", value: 1540000, color: "#06D6A0" },
      { name: "Qualified", value: 1180000, color: "#FFC145" },
      { name: "Proposal", value: 910000, color: "#F78C6B" },
      { name: "Negotiation", value: 720000, color: "#118AB2" },
      { name: "Won", value: 560000, color: "#073B4C" },
    ],
    lost: [
      { from: "New", value: 38000 },
      { from: "Qualified", value: 64000 },
      { from: "Proposal", value: 92000 },
      { from: "Negotiation", value: 68000 },
    ],
    followups: [
      { state: "overdue", due: "24 Nov", label: "3 days overdue", text: "Send revised quote", who: "Priya Raman", where: "Route planning licences", type: "email" },
      { state: "overdue", due: "25 Nov", label: "2 days overdue", text: "Call back about onboarding dates", who: "Marcus Bell", where: "Brightwater Dental", type: "call" },
      { state: "today", due: "27 Nov", label: "Due today", text: "Confirm pilot scope and start date", who: "Elena Ortiz", where: "Website rebuild", type: "call" },
      { state: "upcoming", due: "30 Nov", label: "Mon 30 Nov", text: "Demo for the finance team", who: "Tomás Nguyen", where: "Branch kiosks", type: "note" },
      { state: "upcoming", due: "2 Dec", label: "Wed 2 Dec", text: "Check contract redlines", who: "Grace Okafor", where: "Engineering suite renewal", type: "email" },
      { state: "upcoming", due: "3 Dec", label: "Thu 3 Dec", text: "Quarterly check-in", who: "Sam Whitfield", where: "Lumen Health", type: "call" },
    ],
    activity: [
      { type: "system", text: "Moved from Proposal to Negotiation", where: "Engineering suite renewal", when: "Today, 11:20" },
      { type: "call", text: "Talked through volume pricing for 40 vehicles", where: "Priya Raman · Halvorsen Logistics", when: "Today, 09:45" },
      { type: "system", text: "Status changed from Qualified to Customer, after Brand refresh was won", where: "Elena Ortiz", when: "Tue, 16:05" },
      { type: "system", text: "Moved from Negotiation to Won", where: "Brand refresh", when: "Tue, 16:05" },
      { type: "email", text: "Sent the kiosk proposal and pricing sheet", where: "Tomás Nguyen · Northgate Credit Union", when: "Mon, 14:30" },
      { type: "note", text: "Budget for the data warehouse approved for Q1", where: "Data warehouse", when: "Mon, 10:12" },
    ],
  };

  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  window.money = (n) => usd.format(n);
  window.moneyShort = (n) => {
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 2).replace(/0$/, "") + "M";
    if (n >= 1e3) return "$" + Math.round(n / 1e3) + "k";
    return usd.format(n);
  };
  window.pctChange = (a, b) => Math.round(((a - b) / b) * 100);
})();
