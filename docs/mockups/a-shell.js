function shellNav(current) {
  const items = [["dashboard", "Dashboard"], ["pipeline", "Pipeline"], ["deals", "Deals"], ["contacts", "Contacts"], ["orgs", "Organizations"]];
  document.getElementById("side").innerHTML =
    `<div class="brand"><span class="mark">A</span>Accountable</div>
     <div class="nav">${items.map(([k, l]) => `<a href="#" class="${k === current ? "on" : ""}">${icon(k, 19)}${l}</a>`).join("")}</div>`;
}
