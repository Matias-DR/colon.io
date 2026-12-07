import "./atlas-launch.css";

if (new URLSearchParams(window.location.search).get("board") === "atlas") {
  import("./atlas-view.mjs").then(({ mountAtlas }) => mountAtlas());
} else {
  import("./app.mjs");
}
