// 成都矢量原稿。网页按场景直接加载，小游戏保留本地位图。
export const chengduArt = {};
function save(name, w, h, body) {
  // 复用相同建筑和灯笼，避免戏台地图重复解析数千个窗格。
  if (name === "cd_stage" || name === "cd_home") {
    let defs = "";
    for (const [key, group] of Object.entries({ house, windows, roof, lantern })) {
      if (!body.includes(group)) continue;
      defs += `<g id="${key}">${group}</g>`;
      body = body.replaceAll(group, `<use xlink:href="#${key}"/>`);
    }
    body = "<defs>" + defs + "</defs>" + body;
  }
  chengduArt["./sprites/" + name + ".png"] =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}
const repeat = (n, cb) => Array.from({ length: n }, (_, i) => cb(i)).join("");
const g = (x, y, s, body, r = 0) =>
  `<g transform="translate(${x},${y}) rotate(${r}) scale(${s})">${body}</g>`;
const p = (color, d, edge = "none", w = 1) =>
  `<path fill="#${color}" stroke="${edge === "none" ? edge : "#" + edge}" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`;
const b = (color, x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#${color}"/>`;
const c = (color, x, y, rx, ry = rx) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#${color}"/>`;
const ink = "251429",
  gold = "ffc553",
  light = "fff0a4",
  rust = "8e2734",
  red = "ea4131",
  teal = "28968b";
const mirror = (s) => s + '<g transform="scale(-1 1)">' + s + "</g>";
const lantern =
  b(ink, -1, -90, 2, 85) +
  b(gold, -3, 16, 6, 19) +
  b(red, -2, 22, 4, 10) +
  c(rust, 0, 0, 16, 18) +
  c(red, 0, -2, 14, 16) +
  c("ff8534", 0, -3, 10, 13) +
  c(gold, 0, -3, 5, 13) +
  b(gold, -8, 14, 16, 4) +
  b(gold, -8, -20, 16, 4);
const roof = mirror(
  p(ink, "M0 -62 L112 -62 Q154 -23 224 -41 L198 -13 L186 -10 L184 0 H0 Z") +
    p("3c3751", "M0 -59 H112 Q165 -19 213 -36 Q181 -9 0 -12 Z") +
    p("797192", "M0 -65 H114 Q152 -31 225 -45 Q191 -27 157 -38 L110 -57 H0Z") +
    p(gold, "M0 -16 Q159 -10 213 -33 Q148 -4 0 -12Z") +
    repeat(14, (i) =>
      p("28233a", `M${i * 8} -55 l${i * 4} ${42 - i / 2} l-4 0Z`),
    ) +
    c(gold, 111, -65, 5),
);
const windows = repeat(10, (i) =>
  g(
    -170 + i * 34,
    2,
    1,
    b(ink, 0, 0, 32, 58) +
      b("ea7933", 3, 4, 26, 48) +
      b(gold, 6, 8, 20, 34) +
      repeat(3, (j) => b(rust, 8 + j * 8, 3, 2, 50)) +
      b(rust, 3, 20, 26, 3) +
      b(rust, 3, 37, 26, 3),
  ),
);
const house =
  b("662137", -182, -92, 364, 178) +
  g(0, -79, 0.91, roof) +
  g(0, -75, 1, windows) +
  windows +
  roof +
  mirror(
    b(rust, 157, 0, 15, 88) +
      b(red, 159, 1, 5, 78) +
      b(gold, 154, 4, 21, 6) +
      b(ink, 154, 74, 21, 10) +
      g(136, 34, 0.82, lantern),
  ) +
  b(ink, -184, 84, 368, 9);
const mask =
  c(ink, 0, 0, 46, 48) +
  p("ffedca", "M-39 -21 Q0 -58 39 -21 L37 16 Q0 76 -37 16Z") +
  p("cc2123", "M0 -40 L22 -32 L10 -5 L21 27 L0 42 L-21 27 L-10 -5 L-22 -32Z") +
  mirror(
    p(ink, "M5 4 Q10 -15 38 -18 L28 -5 L40 -7 Q25 26 5 4Z") +
      p("fffbea", "M10 5 Q18 -2 30 -2 Q24 11 10 5Z") +
      c(ink, 20, 3, 4) +
      p(teal, "M27 12 L39 1 L29 22 L16 26Z") +
      p(gold, "M4 -10 L17 -31 L29 -28Z"),
  ) +
  p(ink, "M-15 23 Q0 16 15 23 Q0 39 -15 23Z") +
  p(light, "M-10 23 L10 23 Q0 28 -10 23Z") +
  c(gold, 0, -23, 5);
const theater =
  house +
  g(0, -130, 0.62, roof) +
  b(ink, -104, -4, 208, 81) +
  b("5b1b32", -98, 0, 196, 74) +
  mirror(
    p(rust, "M0 0 Q28 41 79 39 L60 77 H108 V0 Z") +
      p("d03a2b", "M24 0 Q41 28 100 32 Q58 40 24 0 M73 40 L92 40 L82 75 H65Z") +
      b(gold, 69, 36, 35, 4) +
      g(117, 20, 0.72, lantern),
  ) +
  g(0, 30, 0.72, mask) +
  b(gold, -159, 75, 318, 5) +
  repeat(3, (j) => b("74515b", -100 - j * 8, 83 + j * 7, 200 + j * 16, 5));
let map =
  b("211a36", 0, 0, 1536, 972) +
  c("f6bc72", 768, 89, 60) +
  c("ffe7a5", 768, 82, 52);
map += repeat(14, (i) => g(i * 123, 128 + 23 * (i % 3), 0.67, house));
map += repeat(5, (i) =>
  g(768 + (i - 2) * 340, 202, 1, i === 2 ? theater : house),
);
map +=
  b("68404a", 0, 310, 1536, 662) +
  repeat(25, (j) =>
    g(
      0,
      310 + j * 27,
      1,
      repeat(20, (i) =>
        b(
          ["704950", "734c50", "704850", "6c444b", "754c50"][
            (i * j + j + i) % 5
          ],
          i * 82 - (j % 2) * 41,
          0,
          81,
          26,
        ),
      ),
    ),
  );
map += g(
  768,
  382,
  1,
  mirror(
    repeat(3, (j) =>
      g(
        0,
        j * 194,
        1,
        b("341e30", 563, -100, 208, 195) +
          g(697, -42, 0.8, windows, 90) +
          g(634, -50, 1.1, roof, -90) +
          g(577, 18, 1.15, lantern) +
          g(578, 110, 1, lantern),
      ),
    ),
  ),
);
map += g(
  768,
  550,
  1,
  '<g opacity=".26">' +
    c("c2844d", 0, 0, 135) +
    c("704850", 0, 0, 132) +
    c("c2844d", 0, 0, 121) +
    c("704850", 0, 0, 118) +
    repeat(12, (i) =>
      g(0, 0, 1, p("ca8f62", "M0 -98 Q26 -67 0 -46 Q-26 -67 0 -98Z"), i * 30),
    ) +
    c("ca8f62", 0, 0, 24) +
    "</g>",
);
map += repeat(5, (i) => g(768 + (i - 2) * 324, 954, 0.9, house));
map += g(
  768,
  0,
  1,
  mirror(
    repeat(7, (i) =>
      g(208 + i * 62, 225 + Math.round(Math.sin(i * 0.53) * 39), 0.65, lantern),
    ),
  ),
);
let actor =
  p(rust, "M0 31 Q-63 44 -68 94 L0 87 L68 94 Q63 44 0 31", ink, 6) +
  mirror(
    g(
      0,
      0,
      1,
      c(ink, 19, 82, 17, 11) +
        p(teal, "M0 26 L32 38 L39 73 L0 81Z", ink, 4) +
        p(gold, "M0 40 L29 46 L0 70Z") +
        c(ink, 48, 50, 17) +
        c("fff4cf", 48, 49, 13) +
        c(gold, 48, 49, 7),
    ),
  ) +
  c(ink, 0, -20, 58) +
  mirror(
    p(gold, "M35 -36 L73 -65 L66 -38 L80 -41 L45 -1Z", ink, 4) +
      c(red, 64, -56, 10) +
      c(teal, 60, -29, 7) +
      b(gold, 51, -10, 7, 39) +
      c(red, 55, 16, 8),
  ) +
  mask +
  repeat(7, (i) =>
    g(
      0,
      0,
      1,
      c(ink, 0, -62, 14) +
        c(gold, 0, -62, 11) +
        c(i === 3 ? red : teal, 0, -62, 8) +
        c(light, -2, -65, 3),
      i * 19 - 57,
    ),
  );
const bowl =
  p("ffd490", "M-53 0 Q-44 52 0 49 Q44 52 53 0Z", ink, 5) +
  c(ink, 0, 0, 56, 26) +
  c("ffedc1", 0, -1, 51, 23) +
  c("ac3022", 0, 0, 46, 18) +
  p(rust, "M-45 22 Q0 51 45 22 Q0 61 -45 22Z");
const dumpling =
  p("ffdd88", "M-27 8 Q-23 -19 1 -17 Q26 -17 28 8 Q0 17 -27 8Z", ink, 3) +
  p("fff7c4", "M-21 4 Q-13 -13 -7 -7 L-8 3 L0 -12 L5 3 L11 -9 L20 4Z");
const ball =
  c(ink, 0, 0, 21) +
  c("dd7528", 0, 0, 18) +
  c("ffbe45", -2, -3, 15) +
  c(light, -6, -9, 5) +
  p(rust, "M-15 -2 L12 9 L8 12 L-16 3Z");
const dishes = [
  repeat(3, (j) =>
    g(
      j * 19 - 23,
      0,
      0.93,
      b(ink, -5, -56, 10, 116) +
        b(gold, -3, -54, 6, 112) +
        repeat(3, (i) =>
          g(
            0,
            -39 + i * 25,
            1,
            c(ink, 0, 0, 15, 14) +
              c([red, teal, "e77c25"][i], 0, 0, 12, 11) +
              c(gold, -4, -4, 5, 3),
          ),
        ),
      j * 18 - 3,
    ),
  ),
  bowl +
    g(-20, -13, 0.96, dumpling, -27) +
    g(13, -21, 1, dumpling, 16) +
    g(7, 0, 1, dumpling, -10),
  bowl +
    repeat(6, (i) =>
      g(
        ((i % 3) - 1) * 23,
        -26 + Math.floor(i / 3) * 24,
        0.7,
        i % 2 ? ball : dumpling,
        i * 27,
      ),
    ) +
    repeat(6, (i) =>
      g(i * 13 - 31, (-i % 3) * 11, 1, b("62bf49", 0, 0, 11, 6), 30),
    ),
  bowl + g(0, -28, 1.2, ball) + g(-21, -1, 1.1, ball) + g(21, -1, 1.1, ball),
];
let scene =
  b("211a36", 0, 0, 576, 1024) +
  c("f09c50", 368, 354, 198) +
  c("ffda86", 368, 354, 186) +
  c("ffebae", 368, 354, 160);
scene += repeat(45, (i) =>
  c("ffc861", (i * 71) % 576, (i * 113) % 418, 1 + (i % 3)),
);
scene +=
  g(66, 495, 1.08, house) +
  g(526, 488, 1.03, house) +
  g(220, 550, 1.12, theater);
scene +=
  b("573245", 0, 654, 576, 380) +
  repeat(10, (i) => b("643545", 0, 660 + i * 38, 576, 3));
scene += g(
  288,
  0,
  1,
  mirror(
    g(367, 320, 1.48, roof, -86) +
      g(264, 198, 2.9, lantern) +
      g(181, 298, 1.8, lantern) +
      g(228, 353, 1.3, lantern),
  ),
);
scene += g(427, 493, 1, c("35152a", 0, 186, 147, 20) + g(0, 0, 1.88, actor, 8));
scene +=
  g(460, 744, 1.94, dishes[0], -42) +
  g(482, 754, 1.52, bowl) +
  g(331, 774, 1.3, dishes[1], 7);
scene += repeat(9, (i) =>
  g(0, 850 + i * 21, 1, b("431828", 0, 0, 576, 20) + b("8b3430", 0, 2, 576, 3)),
);
save("cd_home", 576, 1024, scene);
save(
  "cd_jade",
  192,
  192,
  g(
    96,
    92,
    0.99,
    actor
      .replaceAll("#cc2123", "#149597")
      .replaceAll("#8e2734", "#095963")
      .replaceAll("#ea4131", "#28bebb"),
  ),
);
save("cd_master", 192, 192, g(96, 92, 0.99, actor));
save("cd_stage", 1536, 972, map);
dishes.forEach((dish, i) =>
  save("icons/cd_" + i, 112, 112, g(56, 56, 0.85, dish)),
);
