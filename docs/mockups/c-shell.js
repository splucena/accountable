function shellNav(current) {
  const items = [["dashboard", "Dashboard"], ["pipeline", "Pipeline"], ["deals", "Deals"], ["contacts", "Contacts"], ["orgs", "Organizations"]];
  document.getElementById("nav").innerHTML =
    `<div class="brand"><span class="mark">A</span>Accountable</div>` +
    items.map(([k, l]) => `<a href="#" class="${k === current ? "on" : ""}">${icon(k, 17)}${l}</a>`).join("") +
    `<span class="spacer"></span><div class="search">${icon("search", 16)}Search</div>`;
}
