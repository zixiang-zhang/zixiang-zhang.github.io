/* 嫦娥奔月动态层：静态 WebP 资产（assets/change-moon.webp）+ 轻柔金色星尘。
   位置由 CSS fixed 对位在弯月左下方，昼夜显隐由 --sky-t 实时驱动。 */
(function () {
  var sky = document.getElementById("change-sky");
  var img = document.getElementById("change-img");
  if (!sky || !img) return;

  if (!img.getAttribute("src")) {
    img.src = "assets/change-moon.webp";
  }

  // Use DocumentFragment to mount sparkles in a single DOM reflow
  var frag = document.createDocumentFragment();
  for (var i = 0; i < 18; i++) {
    var s = document.createElement("span");
    s.className = "change-spark";
    var size = (2.8 + Math.random() * 5.2).toFixed(1);
    s.style.width = size + "px";
    s.style.height = size + "px";
    s.style.left = (8 + Math.random() * 72) + "%";
    s.style.top = (14 + Math.random() * 68) + "%";
    s.style.setProperty("--d", (3.6 + Math.random() * 3.8).toFixed(1) + "s");
    s.style.setProperty("--dx", (-16 - Math.random() * 38).toFixed(0) + "px");
    s.style.setProperty("--dy", (10 + Math.random() * 26).toFixed(0) + "px");
    s.style.animationDelay = (-Math.random() * 6).toFixed(1) + "s";
    frag.appendChild(s);
  }
  sky.appendChild(frag);
})();
