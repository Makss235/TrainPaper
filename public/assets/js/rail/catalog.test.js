import assert from "node:assert/strict";
import test from "node:test";
import { access, readFile } from "node:fs/promises";
import { parseJsonc } from "../../../engine/core/data.js";
import { TrainCatalog } from "./catalog.js";
import { demoBoard } from "../lib/demo.js";
import { city } from "../lib/names.js";

const data = async file => parseJsonc(await readFile(new URL("../../"+file,import.meta.url), "utf8"));
test("Каталог выбирает спрайты по номеру, типу и порядку правил", async () => {
  const catalog = Object.assign(new TrainCatalog(), await data("data/trains.jsonc"));
  assert.equal(catalog.typeFor({number:"005"}), "fpk-double");
  assert.equal(catalog.typeFor({number:"104А"}), "fpk-double");
  assert.equal(catalog.typeFor({number:"751А"}), "emu-fast");
  assert.equal(catalog.typeFor({number:"7599", type:"long"}), "fpk-long");
  assert.equal(catalog.typeFor({number:"6001", type:"suburban"}), "emu-fast");
  assert.equal(catalog.typeFor({number:"751А"}, [{number:"^751А$", use:"special"}]), "special");
  assert.equal(catalog.typeFor({number:"6507"}), "emu-fast");
  assert.equal(catalog.typeFor({number:"6713А"}), "emu-ep2d");
  assert.equal(catalog.typeFor({number:"7511", type:"suburban"}), "emu-es2g");
  assert.equal(catalog.typeFor({number:"7599", type:"suburban"}), "emu-ep2d");
  const scene = await data("scenes/flat.jsonc");
  const train = scene.objects.find(o => o.components.some(c => c.type === "FlatTrain"));
  const sizes = await data("img/sprites/sprites.json");
  for (const type of Object.values(catalog.types)) {
    for (const [role, file] of Object.entries(type.sprites || {})) {
      const layer = train.children.find(o => o.tags?.includes("sprite:"+role));
      const sprite = layer.components.find(c => c.type === "Sprite");
      assert.deepEqual(sizes[file.split("/").pop().replace(".svg", "")].size, sprite.size);
      assert.match(await readFile(new URL("../../"+file,import.meta.url), "utf8"), /^<svg/);
    }
  }
});

test("Ласточка собирается из пяти вагонов кабинами наружу, все файлы модели на месте", async () => {
  const catalog = Object.assign(new TrainCatalog(), await data("data/trains.jsonc"));
  const { aliases } = await data("models/index.jsonc");
  const cars = catalog.consist("emu-es2g");
  assert.equal(cars.length, 5);
  assert.equal(cars[0].flip, false);
  assert.equal(cars[4].flip, true);
  for (const {model} of cars) await access(new URL("../../models/" + aliases[model], import.meta.url));
});

test("Демо не подставляет один город на обоих концах маршрута", () => {
  for (const name of ["Москва Октябрьская", "Санкт-Петербург-Главный"]) {
    for (const t of demoBoard({name}, 1800000000000).trains) assert.notEqual(city(t.from), city(t.to));
  }
});
