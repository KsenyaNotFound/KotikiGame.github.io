"use strict";

const formations = [
  ["1111111", "1111111", "1111111", "0011100"],
  ["1100011", "1110111", "1111111", "0111110", "0011100"],
  ["1000001", "1100011", "1110111", "1111111", "0111110"],
  ["0011100", "0111110", "1111111", "0111110", "0011100"],
  ["1010101", "0101010", "1010101", "0101010", "1010101"],
  ["0111110", "1100011", "1000001", "1100011", "0111110"],
  ["1110000", "0111000", "0011100", "0001110", "0000111"],
  ["1100011", "1100011", "0011100", "1100011", "1100011"],
  ["0011100", "0111110", "1101011", "1111111", "0111110", "0100010"],
  ["1111111", "0101010", "1111111", "0101010", "1111111", "0101010"],
];

const difficulty = {
  easy: { name: "Лёгкий", strong: .12, steel: 0, gaps: .3, minBlocks: 8, maxRows: 4, speed: .88 },
  medium: { name: "Средний", strong: .28, steel: .27, gaps: .12, minBlocks: 13, maxRows: 5, speed: 1 },
  hard: { name: "Сложный", strong: .52, steel: .55, gaps: .05, minBlocks: 17, maxRows: 6, speed: 1.12 },
  expert: { name: "Очень сложный", strong: .72, steel: .8, gaps: 0, minBlocks: 24, maxRows: 6, speed: 1.22 },
};

function levelRandom(number) {
  let seed = number * 48271;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const introductions = [
  { rank: "easy", rows: ["...N...", "..NBN..", ".NNNNN."] },
  { rank: "medium", rows: ["NSSBSSN", "SNBNBNS", "NISNSIN", ".NNBNN."] },
  { rank: "medium", rows: ["SSBBBSS", "SNNBNNS", "BINSNIB", "NSSBSSN"] },
];
const difficultyOrder = ["easy", "medium", "medium", "hard", "easy", "hard", "medium", "easy", "hard", "expert"];

function makeLevel(index) {
  const rank = difficultyOrder[index % difficultyOrder.length];
  const settings = difficulty[rank];
  const random = levelRandom(index + 1);
  const formationsBySize = rank === "expert" ? formations.filter((shape) => shape.length === 6) : formations;
  const shape = formationsBySize[Math.floor(random() * formationsBySize.length)];
  let rows = shape.slice(0, settings.maxRows);
  if (random() < .5) rows = rows.map((row) => [...row].reverse().join(""));
  if (random() < .5) rows.reverse();

  const cells = rows.map((row, y) => Array.from(row, (cell, x) => {
    if (cell === "0" || random() < settings.gaps) return ".";
    // Разделяем стальные блоки промежутками, чтобы шар мог пройти.
    if (y % 2 === 1 && x % 2 === 0 && random() < settings.steel) return "I";
    const roll = random();
    if (roll > .89) return "B";
    if (roll < settings.strong) return "S";
    return "N";
  }));

  const count = cells.flat().filter((cell) => /[NSB]/.test(cell)).length;
  const openings = cells.flatMap((row, y) => row.flatMap((cell, x) => cell === "." ? [[x, y]] : []));
  for (let blocks = count; blocks < settings.minBlocks && openings.length; blocks++) {
    const [[x, y]] = openings.splice(Math.floor(random() * openings.length), 1);
    cells[y][x] = rank === "expert" ? "S" : "N";
  }
  return { rank, rows: cells.map((row) => row.join("")) };
}

const sixSevenLevel = {
  rank: "medium",
  theme: "six-seven",
  rows: [
    "SSS.BBB",
    "N.....N",
    "NBN..N.",
    "N.N.N..",
    "SSS.N..",
  ],
};

const levels = Array.from({ length: 100 }, (_, index) => {
  if (index === 66) return sixSevenLevel;
  return introductions[index] ?? makeLevel(index);
});
