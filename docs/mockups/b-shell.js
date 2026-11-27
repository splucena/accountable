function shellNav(current) {
  const items = [["dashboard", "Dashboard"], ["pipeline", "Pipeline"], ["deals", "Deals"], ["contacts", "Contacts"], ["orgs", "Organizations"]];
  document.getElementById("rail").innerHTML =
    `<div class="mark">A</div>` +
    items.map(([k, l]) => `<a href="#" class="${k === current ? "on" : ""}">${icon(k, 21)}<span>${l}</span></a>`).join("");
}
