/* 曲の一覧。1 曲ずつの譜面は songs/ にある */
import * as F from './songs/field.mjs'; import * as S from './songs/scene.mjs'; import * as D from './songs/dungeon.mjs'; import * as B from './songs/fight.mjs'; import * as C from './songs/colo.mjs';
export const SONGS = { title: S.title, day: F.day, night: F.night, sakura: F.sakura, snow: F.snow, battle: B.battle, boss: B.boss, gacha: S.gacha, cradle: S.cradle, dungeon: D.dungeon, crystal: D.crystal, engine: D.engine, deep: D.deep, lord: B.lord, finale: B.finale, colo: C.colo, duel: C.duel, champ: C.champ };
