// Each illustration is keyed by the same English description used by the
// answer sheet, so reshuffling choices can never detach a picture from its key.
const ink = "#24394b", sky = "#aaD9ea", gold = "#ffd490", leaf = "#8dd3b8", red = "#ed896a";
const path = (d: string, fill = "none") => `<path d="${d}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill = "white") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const box = (x: number, y: number, w: number, h: number, r = 3, fill = "white") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const move = (x: number, y: number, scale: number, item: string) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${item}</g>`;
const text = (value: string, x: number, y: number, size: number) =>
  `<text x="${x}" y="${y}" font-family="sans-serif" text-anchor="middle" font-size="${size}" font-weight="bold" fill="${ink}" stroke="none">${value}</text>`;
const svg = (content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60" viewBox="0 0 100 60" stroke="${ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none">${content}</svg>`;

function clock(hour: number, half = false) {
  const ticks = Array.from({ length: 12 }, (_, i) =>
    `<path transform="rotate(${i * 30} 50 30)" d="M50 7v${i % 3 ? 1 : 3}"/>`).join("");
  return circle(50, 30, 27, sky) + circle(50, 30, 24) + ticks +
    `<path stroke-width="4" transform="rotate(${hour * 30 + (half ? 15 : 0)} 50 30)" d="M50 30V16"/>` +
    path(half ? "M50 30v19" : "M50 30V11") + circle(50, 30, 2, ink);
}
function volume(kind: "+" | "-" | "mute") {
  return path("M12 21H25L44 7V53L25 39H12Z", sky) + path("M25 21V39") +
    (kind === "mute" ? path("M58 18L82 42M58 42L82 18") :
      path("M51 21Q60 30 51 39M57 14Q73 30 57 46M73 30H91" + (kind === "+" ? "M82 21V39" : "")));
}
const lunch = (icon: string) => box(38, 4, 24, 14) + box(16, 11, 68, 44, 8, gold) + box(19, 14, 62, 38, 7) + icon;
const bus = box(9, 9, 82, 37, 7, gold) + box(15, 15, 48, 15) + path("M31 15v15M47 15v15") +
  box(70, 15, 15, 31) + circle(27, 46, 7, ink) + circle(27, 46, 3) + circle(65, 46, 7, ink) + circle(65, 46, 3);
const shop = box(19, 23, 62, 30, 0, gold) + box(29, 32, 14, 21, 0) + box(51, 32, 22, 13, 0, sky) +
  path("M15 21L22 7H78L85 21Z", red) + [15,29,43,57,71].map((x,i) =>
    path(`M${x} 21h14v2a7 6 0 0 1-14 0Z`, i % 2 ? "white" : red)).join("");
const fish = path("M29 31Q46 10 65 31Q46 52 29 31L20 40V22Z", sky) + circle(55, 30, 1, ink);
const calendar = (year: number) => box(16, 9, 68, 44, 4) + box(16, 9, 68, 12, 3, red) +
  path("M30 4V14M70 4V14") + text(String(year), 50, 45, 21);
const walk = circle(54, 9, 5, gold) + path("M34 30L41 21L52 18L59 28L68 29M52 18L46 33L59 40L62 54M46 33L40 45L28 51");
const train = box(27, 4, 46, 41, 9, leaf) + box(33, 10, 34, 15, 2) + circle(38, 35, 3) + circle(62, 35, 3) +
  path("M37 45L25 56M63 45L75 56M33 50H67M27 55H73");
const car = path("M10 44V31L25 26L35 13H67L78 26L90 31V44Z", sky) +
  path("M26 26L36 13H66L77 26ZM51 14V26", "white") + circle(28, 44, 8, ink) + circle(72, 44, 8, ink);
const bike = circle(24, 39, 14) + circle(76, 39, 14) + path("M76 39L62 9H73M66 18L48 39H24L40 18H66M48 39L37 12H30H44");
const bouquet = path("M29 23L50 55L71 23Z", sky) + [[32,22],[49,14],[68,22]].map(([x,y]) =>
  move(x, y, 1, path("M-4 -5C-4 -15 8 -11 5 -4C16 -6 13 9 5 5C8 15 -6 15 -5 5C-15 9 -15 -7 -4 -5Z",red)+circle(0,0,3,gold))).join("");
const cake = box(20,25,60,26,3,gold) + path("M14 52H86M20 34Q25 42 32 34Q38 42 44 34Q50 42 56 34Q62 42 68 34Q75 42 80 34") +
  [34,50,66].map(x=>box(x-2,14,4,11,1,sky)+path(`M${x} 3q7 9 0 9q-7 0 0-9Z`,red)).join("");
const fruit = circle(39,29,12,red)+circle(60,30,11,gold)+circle(49,38,10,leaf)+path("M39 17Q36 10 27 11Q29 18 39 17M60 19L65 12")+
  path("M16 35H84Q81 53 67 53H33Q19 53 16 35Z", sky);
const withBin = (place: string) => move(-6,5,.8,place)+path("M73 31H92L90 53H75ZM71 30H94M78 26H87M79 36V48M85 36V48",leaf);
const person = circle(0,-7,4,gold)+path("M-6 6Q-6 -1 0 -1Q6 -1 6 6V10H-6Z",sky);
const bag = path("M-5 -4V-7a5 5 0 0 1 10 0V-4")+box(-9,-4,18,15,3,gold);
function count(icon: string, n: number) {
  const cols = n > 4 ? n / 2 : n;
  return Array.from({length:n},(_,i)=>move(50+22*(i%cols-(cols-1)/2),n>4?(i<cols ? 16:43):30,1,icon)).join("");
}
const sheets = (n:number) => path("M14 7H37L48 18V52H14ZM37 7V18H48", sky) +
  path("M21 25H41M21 32H41M21 39H41") + text("×"+n,72,39,21);
const bin = (item: string) => box(20,9,60,44,3,sky) + box(26,13,48,35,2) + item;
const camera = (price:number) => box(5,23,47,29,4,sky) + path("M16 23L20 16H35L39 23Z",sky) +
  circle(28,37,10)+circle(28,37,6,ink)+path("M43 29H47M48 22L59 10") + box(54,5,43,22,4,gold) + text("¥"+price,75,21,15);
const phone = (symbol:string) => box(28,3,44,54,5,sky) + box(31,9,38,39,2) + circle(50,52,1,ink) + symbol;
const palette = path("M49 6C9 6 13 54 52 54C64 54 66 47 60 42C46 27 90 46 81 24Q74 6 49 6Z",gold) +
  circle(37,21,5,red)+circle(55,16,4,sky)+circle(32,35,4,leaf)+circle(46,43,4);
const music = path("M39 42V13L71 5V33M39 21L71 13",ink) +
  path("M39 42a10 7 0 1 1-20 4a10 7 0 1 1 20-4M71 33a10 7 0 1 1-20 4a10 7 0 1 1 20-4",ink);
const photo = box(16,8,68,45,3) + circle(65,20,6,gold) + path("M21 45L39 23L51 37L59 30L79 45Z",leaf);
const suitcase = (item:string) => box(17,6,66,33,6,gold)+box(21,10,58,26,3)+item+
  box(11,36,78,18,4,gold)+box(42,42,16,7,2);
const book = path("M24 33V14Q38 9 50 16Q62 9 76 14V33Q61 29 50 35Q39 29 24 33ZM50 16V34",sky);
const shirt = path("M39 12L27 19L33 27L39 23V35H61V23L67 27L73 19L61 12Q50 23 39 12Z",red);

const figures: Record<string,Record<string,string>> = {
  "1.6": {"At half past three.":clock(3,true),"At three.":clock(3),"At four.":clock(4)},
  "1.9": {"Turn the music down.":volume("-"),"Turn the music off.":volume("mute"),"Turn the music up.":volume("+")},
  "2.6": {
    "The one with a fish.":lunch(move(9,3,.95,fish)),
    "The one with a cat.":lunch(path("M34 31L32 19L43 25Q50 22 57 25L68 19L66 33Q68 46 50 46Q32 46 34 31Z",gold)+path("M41 33H43M57 33H59M48 38H52M28 35L39 37M72 35L61 37")),
    "The one with a bird.":lunch(path("M31 31L39 28Q42 13 54 25Q57 32 70 27Q67 45 47 43Q36 41 39 33Z",leaf)+circle(45,27,1,ink)+path("M47 33Q51 43 61 34"))
  },
  "2.7": {"On the bus.":bus,"In the shop.":shop,"At the cinema.":box(15,6,70,47,3,ink)+box(26,10,48,39)+path("M44 19L59 29L44 40Z",red)+[14,24,34,44].map(y=>box(18,y,6,6,1)+box(76,y,6,6,1)).join("")},
  "3.6": {"In 1970.":calendar(1970),"In 1967.":calendar(1967),"In 1977.":calendar(1977)},
  "3.7": {"A new lamp.":path("M26 51H73M50 51V30M25 31H75L65 8H35Z",gold)+path("M67 31V41")+circle(67,42,2,red),"A cave.":path("M9 51L20 25L42 6L65 9L82 32L91 51Z","#d5d9de")+path("M30 51Q47 2 70 51Z",ink),"A small fish.":move(-15,-12,1.4,fish)},
  "4.9": {"By car.":car,"By train.":train,"On foot.":walk},
  "4.10": {"The flowers.":bouquet,"The fruit.":fruit,"The cake.":cake},
  "5.6": {"The one near the bridge.":withBin(path("M10 39Q50 -7 90 39V48Q50 6 10 48Z",gold)+path("M10 54H90M10 36V23Q50 -17 90 23V36M28 23V11M50 17V4M72 23V11")),"The one outside the shop.":withBin(shop),"The one by the bus stop.":withBin(move(8,18,.62,bus)+path("M82 8V54")+box(70,3,24,20,3,sky)+text("BUS",82,17,10))},
  "5.7": {"Six.":count(person,6),"Eight.":count(person,8),"Four.":count(person,4)},
  "6.6": {"Three.":sheets(3),"Six.":sheets(6),"Twelve.":sheets(12)},
  "6.9": {"On foot.":walk,"By bike.":bike,"By bus.":bus},
  "7.6": {"Three.":count(bag,3),"Four.":count(bag,4),"Eight.":count(bag,8)},
  "7.7": {"In the box for glass.":bin(path("M45 17H55V25L60 30V43H40V30L45 25ZM45 22H55",leaf)),
    "In the box for paper.":bin(path("M40 18H54L60 24V43H40ZM54 18V24H60M44 29H56M44 34H56M44 39H52")),
    "In the box for metal.":bin(box(40,18,20,25,4,"#bdc8d2")+path("M41 22H59M41 39H59M43 28H57M43 33H57"))},
  "8.7": {"Fifty yuan.":camera(50),"Fifteen yuan.":camera(15),"Sixty-five yuan.":camera(65)},
  "8.10": {"The sound stopped.":phone(move(29,16,.43,volume("mute"))),"The picture disappeared.":phone(move(26,13,.48,photo)+path("M35 42L65 15")),"The phone ran out of power.":phone(box(37,22,25,13,1)+path("M63 26V31M41 26V31"))},
  "9.6": {"The art show.":palette,"The singing lesson.":music,"The garden walk.":move(18,1,1,walk)+move(-9,5,.78,bouquet)+path("M9 53Q25 47 41 53")},
  "9.8": {"Her paper pictures.":photo,"A computer.":box(14,5,72,41,4,sky)+box(18,9,64,33)+path("M48 46V53M52 46V53M34 54H66"),"Her father's phone.":phone(path("M38 20L46 12M38 28L52 14"))},
  "10.8": {"Keeping books.":suitcase(book),"Carrying clothes.":suitcase(shirt),"Growing flowers.":suitcase(move(24,8,.52,bouquet))},
  "10.10": {"The chess club.":path("M30 6H39V16H46V6H54V16H61V6H70V22L63 28V42L71 51H29L37 42V28L30 22ZM37 28H63M37 42H63",gold),
    "The running club.":circle(65,9,5,gold)+path("M29 20H11M25 30H6M34 26L44 15L59 19L68 29L80 19M59 19L45 32L63 40L53 55M45 32L34 43L17 39"),"The art club.":palette}
};

export function listeningPictures(paper: number, question: number, options: string[]) {
  const set = figures[paper + "." + question];
  if (!set) return;
  return options.map(option => {
    if (!set[option]) throw new Error("Illustration missing for " + option);
    return svg(set[option]);
  });
}

// Reuse the exam drawing conventions for the focused listening drills.
const june = (day: number) => box(22,5,56,50,5) + box(22,5,56,18,3,gold) +
  path("M34 3V9M66 3V9") + text("JUNE",50,19,12) + text(String(day),50,48,25);
const minutes = (n: number) => circle(50,33,24,sky) + box(44,1,12,6,2,gold) +
  path("M66 15L72 9M69 6L75 12") + text(String(n),50,34,22) + text("min",50,47,12);
const focusArt: Record<string,string> = {
  "10 June": june(10), "12 June": june(12), "14 June": june(14),
  "On his phone.": phone(circle(45,31,9,red)+circle(55,31,9,red)+path("M50 26Q46 15 58 16Q58 23 50 23",leaf)),
  "He takes a bus to the market.": move(2,7,.57,bus)+move(50,13,.49,shop),
  "He walks to the market.": move(-13,2,.95,walk)+move(38,7,.7,shop),
  "She made a bag.": path("M37 23V16A13 13 0 0 1 63 16V23") + path("M24 19H76L82 54H18Z",gold)+circle(37,26,2)+circle(63,26,2),
  "She made a ball.": circle(50,30,26,red)+path("M24 30H76M50 4V56M32 12Q54 30 32 48M68 12Q46 30 68 48"),
  "She made a dress.": path("M34 5H42Q50 19 58 5H66L77 16L68 24L62 19L61 26L77 53Q50 59 23 53L39 26L38 19L32 24L23 16Z",sky)+box(37,23,26,6,2,gold),
  "Thirty minutes.": minutes(30), "Twenty minutes.": minutes(20), "Ten minutes.": minutes(10),
};
export function focusPictures(options?: string[]) {
  if (!options?.length || !options.every(value=>Object.hasOwn(focusArt,value))) return;
  return options.map(option=>svg(focusArt[option]));
}
