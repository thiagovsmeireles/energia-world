/**
 * Exporta a arte procedural para a pasta assets/ do repositório (PNG + mapas Tiled), para edição por artistas.
 *
 * Uso (da raiz):  npm run assets:export -w @energia/game [-- --force]
 *
 * - PNGs: assets/characters, assets/npcs, assets/vehicles, assets/objects/**, assets/tilesets
 * - Mapas Tiled: assets/maps/<regiao>.json (referenciam ../tilesets/energia_tiles.png)
 * - Sem --force, arquivos já existentes são PRESERVADOS (podem ter sido editados por um artista).
 *   Com --force, são sobrescritos pela arte gerada.
 * Qualquer arquivo presente em assets/ SUBSTITUI o gerador correspondente no jogo (ver docs/technical/game.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAllMaps } from '@energia/game-core';
import { rasterToPng } from '../src/art/adapters/png';
import { buildManifest } from '../src/art/manifest';

const here = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(here, '../../../assets');
const force = process.argv.includes('--force');

let written = 0, kept = 0;

function writeFile(rel: string, data: Buffer | string) {
  const abs = path.join(assetsDir, ...rel.split('/'));
  if (!force && fs.existsSync(abs)) { kept++; return; }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, data);
  written++;
}

for (const spec of buildManifest()) writeFile(spec.file, rasterToPng(spec.generate()));

const maps = buildAllMaps();
for (const [region, map] of Object.entries(maps)) writeFile(`maps/${region}.json`, JSON.stringify(map, null, 2) + '\n');

fs.mkdirSync(path.join(assetsDir, 'audio'), { recursive: true });
const readme = path.join(assetsDir, 'audio', 'README.txt');
if (!fs.existsSync(readme)) {
  fs.writeFileSync(readme, 'Coloque aqui arquivos de audio (.ogg/.mp3/.wav) para SUBSTITUIR os sons sintetizados.\nEfeitos: step, interact, success, error, levelup, notify, door, ui.\nMusica em loop por regiao: music_vila, music_rede, music_campo, music_subestacao, music_cidade.\n');
}

console.log(`assets:export — ${written} arquivo(s) escrito(s), ${kept} preservado(s)${force ? '' : ' (use --force para sobrescrever)'} em ${assetsDir}`);
