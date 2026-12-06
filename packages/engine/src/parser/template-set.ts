/**
 * The committed template set of the default compiler (W3b, W3 gap 1): every file under parser/templates/, imported statically so the engine stays I/O-free.
 *
 * Order: the files in PATH order, the order the coverage tools read them in (packages/cards/src/coverage/templates.ts#loadTemplates); a test of the
 * cards package (test/coverage/template-set.test.ts) fails when a file is added, removed or reordered without this module. The order matters: the chart
 * breaks ties by load order (design 6.3) and the G10 retry of parser/parse.ts leaves out the LATEST-loaded template first.
 *
 * Add a new template file here (and nowhere else): `cards/compile.ts#defaultCompileSources` (what a decklist card gets) and `defaultParseOptions` parse with
 * `TEMPLATE_SET`; `BOOTSTRAP_TEMPLATES` stays the WP17 seed set for tests that pin it.
 */
import type { Template } from './types';
import ability from './templates/ability.json';
import bootstrap from './templates/bootstrap.json';
import condition from './templates/condition.json';
import cost from './templates/cost.json';
import duration from './templates/duration.json';
import attach from './templates/effect/attach.json';
import cards from './templates/effect/cards.json';
import choice from './templates/effect/choice.json';
import continuous from './templates/effect/continuous.json';
import copy from './templates/effect/copy.json';
import costmod from './templates/effect/costmod.json';
import counters from './templates/effect/counters.json';
import damage from './templates/effect/damage.json';
import delayed from './templates/effect/delayed.json';
import destroy from './templates/effect/destroy.json';
import flow from './templates/effect/flow.json';
import life from './templates/effect/life.json';
import mana from './templates/effect/mana.json';
import move from './templates/effect/move.json';
import reflexive from './templates/effect/reflexive.json';
import replace from './templates/effect/replace.json';
import restrict from './templates/effect/restrict.json';
import rider from './templates/effect/rider.json';
import search from './templates/effect/search.json';
import shield from './templates/effect/shield.json';
import tokens from './templates/effect/tokens.json';
import keyword from './templates/keyword.json';
import staticTemplates from './templates/static.json';
import trigger from './templates/trigger.json';
import cloudC1 from './templates/zz-cloud/c1.json';
import cloudC10 from './templates/zz-cloud/c10.json';
import cloudC2 from './templates/zz-cloud/c2.json';
import cloudC3 from './templates/zz-cloud/c3.json';
import cloudC4 from './templates/zz-cloud/c4.json';
import cloudC5 from './templates/zz-cloud/c5.json';
import cloudC6 from './templates/zz-cloud/c6.json';
import cloudC7 from './templates/zz-cloud/c7.json';
import cloudC8 from './templates/zz-cloud/c8.json';
import cloudC9 from './templates/zz-cloud/c9.json';
import cloudCmd1 from './templates/zz-cloud/cmd1.json';
import cloudCmd2 from './templates/zz-cloud/cmd2.json';
import cloudCmd3 from './templates/zz-cloud/cmd3.json';
import cloudCmd5 from './templates/zz-cloud/cmd5.json';
import cloudEdhB42 from './templates/zz-cloud/edh-b-42.json'; // edh-b-42
import cloudEdhB5 from './templates/zz-cloud/edh-b-5.json';
import cloudEdhC24 from './templates/zz-cloud/edh-c-24.json';
import cloudEdhC11 from './templates/zz-cloud/edh-c-11.json';
import cloudFixDungeonRooms from './templates/zz-cloud/fix-dungeon-rooms.json'; // fix-dungeon-rooms
import cloudLook3 from './templates/zz-cloud/look3.json';
import cloudNauDune1 from './templates/zz-cloud/nau-dune-1.json';
import cloudNau1 from './templates/zz-cloud/nau-1.json';
import cloudP2AttackBlock1 from './templates/zz-cloud/p2-attack-block-1.json';
import cloudP2AttackBlock2 from './templates/zz-cloud/p2-attack-block-2.json';
import cloudP2CDieroll1 from './templates/zz-cloud/p2-c-dieroll-1.json';
import cloudP2Coinflip1 from './templates/zz-cloud/p2-coinflip-1.json';
import cloudP2Coinflip2 from './templates/zz-cloud/p2-coinflip-2.json';
import cloudP2Coinflip3 from './templates/zz-cloud/p2-coinflip-3.json';
import cloudP2CombatFlow1 from './templates/zz-cloud/p2-combat-flow-1.json';
import cloudP2CombatFlow2 from './templates/zz-cloud/p2-combat-flow-2.json';
import cloudPcPlayers1 from './templates/zz-cloud/pc-players-1.json';
import cloudR3Choose from './templates/zz-cloud/r3-choose.json';
import cloudR3Copy from './templates/zz-cloud/r3-copy.json';
import cloudR3Cost from './templates/zz-cloud/r3-cost.json';
import cloudR3Dig from './templates/zz-cloud/r3-dig.json';
import cloudR3Fx from './templates/zz-cloud/r3-fx.json';
import cloudR3Mech from './templates/zz-cloud/r3-mech.json';
import cloudR3Moved from './templates/zz-cloud/r3-moved.json';
import cloudR3Refs from './templates/zz-cloud/r3-refs.json';
import cloudR3Repl from './templates/zz-cloud/r3-repl.json';
import cloudR3Static from './templates/zz-cloud/r3-static.json';
import cloudR3Trig from './templates/zz-cloud/r3-trig.json';
import cloudR4Copy from './templates/zz-cloud/r4-copy.json';
import cloudStdFreecast5 from './templates/zz-cloud/std-freecast-5.json';
import cloudR4Cost from './templates/zz-cloud/r4-cost.json';
import cloudR4Dig from './templates/zz-cloud/r4-dig.json';
import cloudR4Fxb from './templates/zz-cloud/r4-fxb.json';
import cloudR4Fxz from './templates/zz-cloud/r4-fxz.json';
import cloudR4Mech from './templates/zz-cloud/r4-mech.json';
import cloudR4Moved from './templates/zz-cloud/r4-moved.json';
import cloudR4Refs from './templates/zz-cloud/r4-refs.json';
import cloudR4Repl from './templates/zz-cloud/r4-repl.json';
import cloudR4Static from './templates/zz-cloud/r4-static.json';
import cloudR4Trig from './templates/zz-cloud/r4-trig.json';
import cloudR5Cost from './templates/zz-cloud/r5-cost.json';
import cloudR5Dig from './templates/zz-cloud/r5-dig.json';
import cloudR5Fxb from './templates/zz-cloud/r5-fxb.json';
import cloudR5Fxz from './templates/zz-cloud/r5-fxz.json';
import cloudR5Mech from './templates/zz-cloud/r5-mech.json';
import cloudR5Moved from './templates/zz-cloud/r5-moved.json';
import cloudR5Refs from './templates/zz-cloud/r5-refs.json';
import cloudR5Repl from './templates/zz-cloud/r5-repl.json';
import cloudR5Static from './templates/zz-cloud/r5-static.json';
import cloudR5Trig from './templates/zz-cloud/r5-trig.json';
import cloudStdBlb from './templates/zz-cloud/std-blb.json';
import cloudStdCardcopy1 from './templates/zz-cloud/std-cardcopy-1.json';
import cloudStdCardcopy2 from './templates/zz-cloud/std-cardcopy-2.json';
import cloudStdCardcopy3 from './templates/zz-cloud/std-cardcopy-3.json';
import cloudStdCardcopy5 from './templates/zz-cloud/std-cardcopy-5.json';
import cloudStdCardcopy9 from './templates/zz-cloud/std-cardcopy-9.json';
import cloudStdCombat1 from './templates/zz-cloud/std-combat-1.json';
import cloudStdCombat2 from './templates/zz-cloud/std-combat-2.json'; // std-combat-2
import cloudStdCombat5 from './templates/zz-cloud/std-combat-5.json';
import cloudStdControl1 from './templates/zz-cloud/std-control-1.json';
import cloudStdControl3 from './templates/zz-cloud/std-control-3.json';
import cloudStdCopy1 from './templates/zz-cloud/std-copy-1.json';
import cloudStdCopy2 from './templates/zz-cloud/std-copy-2.json';
import cloudStdCopy3 from './templates/zz-cloud/std-copy-3.json';
import cloudStdCopy4 from './templates/zz-cloud/std-copy-4.json';
import cloudStdCopy6 from './templates/zz-cloud/std-copy-6.json';
import cloudStdCosts1 from './templates/zz-cloud/std-costs-1.json';
import cloudStdCosts2 from './templates/zz-cloud/std-costs-2.json';
import cloudStdCraft1 from './templates/zz-cloud/std-craft-1.json';
import cloudStdCraft2 from './templates/zz-cloud/std-craft-2.json';
import cloudStdDft from './templates/zz-cloud/std-dft.json';
import cloudStdDsk from './templates/zz-cloud/std-dsk.json';
import cloudStdEcl from './templates/zz-cloud/std-ecl.json';
import cloudStdEoe from './templates/zz-cloud/std-eoe.json';
import cloudStdExilePlay11 from './templates/zz-cloud/std-exile-play-1-1.json';
import cloudStdExilePlay12 from './templates/zz-cloud/std-exile-play-1-2.json';
import cloudStdExilePlay21 from './templates/zz-cloud/std-exile-play-2-1.json';
import cloudStdExilePlay22 from './templates/zz-cloud/std-exile-play-2-2.json';
import cloudStdExilePlay23 from './templates/zz-cloud/std-exile-play-2-3.json';
import cloudStdExilePlay24 from './templates/zz-cloud/std-exile-play-2-4.json';
import cloudStdFdn from './templates/zz-cloud/std-fdn.json';
import cloudStdFin from './templates/zz-cloud/std-fin.json';
import cloudStdFra from './templates/zz-cloud/std-fra.json';
import cloudStdFreecast1 from './templates/zz-cloud/std-freecast-1.json';
import cloudStdFreecast2 from './templates/zz-cloud/std-freecast-2.json';
import cloudStdFreecast3 from './templates/zz-cloud/std-freecast-3.json';
import cloudStdFreecast4 from './templates/zz-cloud/std-freecast-4.json';
import cloudStdHob from './templates/zz-cloud/std-hob.json';
import cloudStdLci from './templates/zz-cloud/std-lci.json';
import cloudStdLibrary1 from './templates/zz-cloud/std-library-1.json';
import cloudStdLibrary2 from './templates/zz-cloud/std-library-2.json';
import cloudStdLibrary3 from './templates/zz-cloud/std-library-3.json';
import cloudStdLibrary4 from './templates/zz-cloud/std-library-4.json';
import cloudStdMana1 from './templates/zz-cloud/std-mana-1.json';
import cloudStdMana12 from './templates/zz-cloud/std-mana-12.json';
import cloudStdMana2 from './templates/zz-cloud/std-mana-2.json';
import cloudStdMisc from './templates/zz-cloud/std-misc.json';
import cloudStdMkm from './templates/zz-cloud/std-mkm.json';
import cloudStdMsh from './templates/zz-cloud/std-msh.json';
import cloudStdOtj from './templates/zz-cloud/std-otj.json';
import cloudStdR10 from './templates/zz-cloud/std-r10.json';
import cloudStdR6 from './templates/zz-cloud/std-r6.json';
import cloudStdR9 from './templates/zz-cloud/std-r9.json';
import cloudStdR9b from './templates/zz-cloud/std-r9b.json';
import cloudStdRD from './templates/zz-cloud/std-rD.json';
import cloudStdRa from './templates/zz-cloud/std-ra.json';
import cloudStdRb from './templates/zz-cloud/std-rb.json';
import cloudStdRc from './templates/zz-cloud/std-rc.json';
import cloudStdRe from './templates/zz-cloud/std-re.json';
import cloudStdRf from './templates/zz-cloud/std-rf.json';
import cloudStdRg from './templates/zz-cloud/std-rg.json';
import cloudStdRh from './templates/zz-cloud/std-rh.json';
import cloudStdRi from './templates/zz-cloud/std-ri.json';
import cloudStdRj from './templates/zz-cloud/std-rj.json';
import cloudStdRl from './templates/zz-cloud/std-rl.json';
import cloudStdRm from './templates/zz-cloud/std-rm.json';
import cloudStdRn from './templates/zz-cloud/std-rn.json';
import cloudStdRo from './templates/zz-cloud/std-ro.json';
import cloudStdRp from './templates/zz-cloud/std-rp.json';
import cloudStdRq from './templates/zz-cloud/std-rq.json';
import cloudStdRr from './templates/zz-cloud/std-rr.json';
import cloudStdRs from './templates/zz-cloud/std-rs.json';
import cloudStdRt from './templates/zz-cloud/std-rt.json';
import cloudStdRu from './templates/zz-cloud/std-ru.json';
import cloudStdRw6 from './templates/zz-cloud/std-rw6.json';
import cloudStdRw7 from './templates/zz-cloud/std-rw7.json';
import cloudStdRw8 from './templates/zz-cloud/std-rw8.json';
import cloudStdRw9 from './templates/zz-cloud/std-rw9.json';
import cloudStdRx1 from './templates/zz-cloud/std-rx1.json';
import cloudStdRx10 from './templates/zz-cloud/std-rx10.json';
import cloudStdRx11 from './templates/zz-cloud/std-rx11.json';
import cloudStdRx12 from './templates/zz-cloud/std-rx12.json';
import cloudStdRx13 from './templates/zz-cloud/std-rx13.json';
import cloudStdRx14 from './templates/zz-cloud/std-rx14.json';
import cloudStdRx15 from './templates/zz-cloud/std-rx15.json';
import cloudStdRx16 from './templates/zz-cloud/std-rx16.json';
import cloudStdRx18 from './templates/zz-cloud/std-rx18.json';
import cloudStdRx19 from './templates/zz-cloud/std-rx19.json';
import cloudStdRx2 from './templates/zz-cloud/std-rx2.json';
import cloudStdRx20 from './templates/zz-cloud/std-rx20.json';
import cloudStdRx21 from './templates/zz-cloud/std-rx21.json';
import cloudStdRx22 from './templates/zz-cloud/std-rx22.json';
import cloudStdRx23 from './templates/zz-cloud/std-rx23.json';
import cloudStdRx24 from './templates/zz-cloud/std-rx24.json';
import cloudStdRx25 from './templates/zz-cloud/std-rx25.json';
import cloudStdRx26 from './templates/zz-cloud/std-rx26.json';
import cloudStdRx27 from './templates/zz-cloud/std-rx27.json';
import cloudStdRx28 from './templates/zz-cloud/std-rx28.json';
import cloudStdRx29 from './templates/zz-cloud/std-rx29.json';
import cloudStdRx3 from './templates/zz-cloud/std-rx3.json';
import cloudStdRx30 from './templates/zz-cloud/std-rx30.json';
import cloudStdRx31 from './templates/zz-cloud/std-rx31.json';
import cloudStdRx32 from './templates/zz-cloud/std-rx32.json';
import cloudStdRx33 from './templates/zz-cloud/std-rx33.json';
import cloudStdRx34 from './templates/zz-cloud/std-rx34.json';
import cloudStdRx35 from './templates/zz-cloud/std-rx35.json';
import cloudStdRx5 from './templates/zz-cloud/std-rx5.json';
import cloudStdRx6 from './templates/zz-cloud/std-rx6.json';
import cloudStdRx7 from './templates/zz-cloud/std-rx7.json';
import cloudStdRx8 from './templates/zz-cloud/std-rx8.json';
import cloudStdRx9 from './templates/zz-cloud/std-rx9.json';
import cloudStdRy10 from './templates/zz-cloud/std-ry10.json';
import cloudStdRy3 from './templates/zz-cloud/std-ry3.json';
import cloudStdRy4 from './templates/zz-cloud/std-ry4.json';
import cloudStdRy5 from './templates/zz-cloud/std-ry5.json';
import cloudStdRy6 from './templates/zz-cloud/std-ry6.json';
import cloudStdRy8 from './templates/zz-cloud/std-ry8.json';
import cloudStdSos from './templates/zz-cloud/std-sos.json';
import cloudStdSpm from './templates/zz-cloud/std-spm.json';
import cloudStdTdm from './templates/zz-cloud/std-tdm.json';
import cloudStdTla from './templates/zz-cloud/std-tla.json';
import cloudStdTmt from './templates/zz-cloud/std-tmt.json';
import cloudStdTypechange1 from './templates/zz-cloud/std-typechange-1.json';
import cloudStdTypechange2 from './templates/zz-cloud/std-typechange-2.json';
import cloudStdWoe from './templates/zz-cloud/std-woe.json';
import cloudTrek4 from './templates/zz-cloud/trek-4.json';
import cloudTrek6 from './templates/zz-cloud/trek-6.json';
import fast1T4 from './templates/zz-fast1/t4.json';
import fast1T5 from './templates/zz-fast1/t5.json';
import fast1T6 from './templates/zz-fast1/t6.json';
import fast2T10 from './templates/zz-fast2/t10.json';
import fast2T7 from './templates/zz-fast2/t7.json';
import fast2T8 from './templates/zz-fast2/t8.json';
import fast2T9 from './templates/zz-fast2/t9.json';
import fast3T11 from './templates/zz-fast3/t11.json';
import fast3T12 from './templates/zz-fast3/t12.json';
import fast3T13 from './templates/zz-fast3/t13.json';
import fast3T14 from './templates/zz-fast3/t14.json';
import fast3T15 from './templates/zz-fast3/t15.json';
import fast3T16 from './templates/zz-fast3/t16.json';
import fast3T17 from './templates/zz-fast3/t17.json';
import fast3T18 from './templates/zz-fast3/t18.json';
import fast4Mx2 from './templates/zz-fast4/mx2.json';
import fast4T19 from './templates/zz-fast4/t19.json';
import fast4T20 from './templates/zz-fast4/t20.json';
import fast4T21 from './templates/zz-fast4/t21.json';
import fast4T22 from './templates/zz-fast4/t22.json';
import fast4T23 from './templates/zz-fast4/t23.json';
import fast4T24 from './templates/zz-fast4/t24.json';
import fast4T25 from './templates/zz-fast4/t25.json';
import fast4T26 from './templates/zz-fast4/t26.json';
import fast4T27 from './templates/zz-fast4/t27.json';
import fast4T28 from './templates/zz-fast4/t28.json';
import fast4T29 from './templates/zz-fast4/t29.json';
import fast4T30 from './templates/zz-fast4/t30.json';
import fast4T31 from './templates/zz-fast4/t31.json';
import fast4T32 from './templates/zz-fast4/t32.json';
import fast4T33 from './templates/zz-fast4/t33.json';
import fast4T34 from './templates/zz-fast4/t34.json';
import fast5Mx3 from './templates/zz-fast5/mx3.json';
import fast5Mx4 from './templates/zz-fast5/mx4.json';
import fast5Mx5 from './templates/zz-fast5/mx5.json';
import fast5Mx6 from './templates/zz-fast5/mx6.json';
import fast5Mx7 from './templates/zz-fast5/mx7.json';
import fast5T35 from './templates/zz-fast5/t35.json';
import fast5T36 from './templates/zz-fast5/t36.json';
import fast5T37 from './templates/zz-fast5/t37.json';
import fast5T38 from './templates/zz-fast5/t38.json';
import fast5T39 from './templates/zz-fast5/t39.json';
import fast5T40 from './templates/zz-fast5/t40.json';
import fast5T41 from './templates/zz-fast5/t41.json';
import fast5T42 from './templates/zz-fast5/t42.json';
import fast5T43 from './templates/zz-fast5/t43.json';
import fast5T44 from './templates/zz-fast5/t44.json';
import fast5T45 from './templates/zz-fast5/t45.json';
import fast5T46 from './templates/zz-fast5/t46.json';
import fast5T47 from './templates/zz-fast5/t47.json';
import fast5T48 from './templates/zz-fast5/t48.json';
import fast5T49 from './templates/zz-fast5/t49.json';
import fast5T50 from './templates/zz-fast5/t50.json';
import fast5T51 from './templates/zz-fast5/t51.json';
import fast5T52 from './templates/zz-fast5/t52.json';
import fast5T53 from './templates/zz-fast5/t53.json';
import fast5T54 from './templates/zz-fast5/t54.json';
import fast5T55 from './templates/zz-fast5/t55.json';
import fast5T56 from './templates/zz-fast5/t56.json';
import fast5T57 from './templates/zz-fast5/t57.json';
import fast5T58 from './templates/zz-fast5/t58.json';
import fast5T59 from './templates/zz-fast5/t59.json';
import fast5T60 from './templates/zz-fast5/t60.json';
import fast5T61 from './templates/zz-fast5/t61.json';
import fast5T62 from './templates/zz-fast5/t62.json';
import fast5T63 from './templates/zz-fast5/t63.json';
import fast5T64 from './templates/zz-fast5/t64.json';
import fast5T65 from './templates/zz-fast5/t65.json';
import fast5T66 from './templates/zz-fast5/t66.json';
import fast5T67 from './templates/zz-fast5/t67.json';
import fast5T68 from './templates/zz-fast5/t68.json';
import fast5T69 from './templates/zz-fast5/t69.json';
import fast5T70 from './templates/zz-fast5/t70.json';
import fast5T71 from './templates/zz-fast5/t71.json';
import fast5T72 from './templates/zz-fast5/t72.json';
import fast5T74 from './templates/zz-fast5/t74.json';
import fast5T75 from './templates/zz-fast5/t75.json';
import fast5T76 from './templates/zz-fast5/t76.json';
import fast5T77 from './templates/zz-fast5/t77.json';
import fast5T78 from './templates/zz-fast5/t78.json';
import fast5xE1 from './templates/zz-fast5x/e1.json';
import fast5xE10 from './templates/zz-fast5x/e10.json';
import fast5xE11 from './templates/zz-fast5x/e11.json';
import fast5xE12 from './templates/zz-fast5x/e12.json';
import fast5xE13 from './templates/zz-fast5x/e13.json';
import fast5xE14 from './templates/zz-fast5x/e14.json';
import fast5xE15 from './templates/zz-fast5x/e15.json';
import fast5xE16 from './templates/zz-fast5x/e16.json';
import fast5xE17 from './templates/zz-fast5x/e17.json';
import fast5xE18 from './templates/zz-fast5x/e18.json';
import fast5xE19 from './templates/zz-fast5x/e19.json';
import fast5xE2 from './templates/zz-fast5x/e2.json';
import fast5xE20 from './templates/zz-fast5x/e20.json';
import fast5xE21 from './templates/zz-fast5x/e21.json';
import fast5xE22 from './templates/zz-fast5x/e22.json';
import fast5xE23 from './templates/zz-fast5x/e23.json';
import fast5xE24 from './templates/zz-fast5x/e24.json';
import fast5xE25 from './templates/zz-fast5x/e25.json';
import fast5xE26 from './templates/zz-fast5x/e26.json';
import fast5xE27 from './templates/zz-fast5x/e27.json';
import fast5xE28 from './templates/zz-fast5x/e28.json';
import fast5xE29 from './templates/zz-fast5x/e29.json';
import fast5xE3 from './templates/zz-fast5x/e3.json';
import fast5xE3xp from './templates/zz-fast5x/e3xp.json';
import fast5xE4 from './templates/zz-fast5x/e4.json';
import fast5xE6 from './templates/zz-fast5x/e6.json';
import fast5xE7 from './templates/zz-fast5x/e7.json';
import fast5xE8 from './templates/zz-fast5x/e8.json';
import fast5xE9 from './templates/zz-fast5x/e9.json';
import fast5xGy1 from './templates/zz-fast5x/gy1.json';
import m11Cmdf from './templates/zz-m11/cmdf.json';
import m11Commander from './templates/zz-m11/commander.json';
import m12Goad from './templates/zz-m12/goad.json';
import m12Players from './templates/zz-m12/players.json';
import m12Vote from './templates/zz-m12/vote.json';
import zzM6Copy from './templates/zz-m6/copy.json';
import m6Costs from './templates/zz-m6/costs.json';
import m6Dfc from './templates/zz-m6/dfc.json';
import m6Face from './templates/zz-m6/face.json';
import m6Gate from './templates/zz-m6/gate.json';
import m6Layouts from './templates/zz-m6/layouts.json';
import m6Merge from './templates/zz-m6/merge.json';
import m6Replace from './templates/zz-m6/replace.json';
import m6Requirements from './templates/zz-m6/requirements.json';
import m6Text from './templates/zz-m6/text.json';
import m6Triggers from './templates/zz-m6/triggers.json';
import zzPushK1 from './templates/zz-push/k1.json';
import pushT1 from './templates/zz-push/t1.json';
import pushT2 from './templates/zz-push/t2.json';
import pushT3 from './templates/zz-push/t3.json';
import cloudP2CopyPerm1 from './templates/zz-cloud/p2-copy-perm-1.json';
import cloudP2CopySpell1 from './templates/zz-cloud/p2-copy-spell-1.json';
import cloudP2CopySpell3 from './templates/zz-cloud/p2-copy-spell-3.json';
import cloudP2CostParts1 from './templates/zz-cloud/p2-cost-parts-1.json';
import cloudP2CostStatics1 from './templates/zz-cloud/p2-cost-statics-1.json';
import cloudP2CostStatics2 from './templates/zz-cloud/p2-cost-statics-2.json';
import cloudP2CountersMove1 from './templates/zz-cloud/p2-counters-move-1.json';
import cloudP2CountersMove3 from './templates/zz-cloud/p2-counters-move-3.json';
import cloudP2CountersMove4 from './templates/zz-cloud/p2-counters-move-4.json';
import cloudP2CountersState1 from './templates/zz-cloud/p2-counters-state-1.json';
import cloudP2CountersState2 from './templates/zz-cloud/p2-counters-state-2.json';
import cloudP2Damage1 from './templates/zz-cloud/p2-damage-1.json';
import cloudP2Damage2 from './templates/zz-cloud/p2-damage-2.json';
import cloudP2Damage3 from './templates/zz-cloud/p2-damage-3.json';
import cloudP2Dig1 from './templates/zz-cloud/p2-dig-1.json';
import cloudP2ExilePlay1 from './templates/zz-cloud/p2-exile-play-1.json';
import cloudP2Graveyard1 from './templates/zz-cloud/p2-graveyard-1.json';
import cloudP2Graveyard2 from './templates/zz-cloud/p2-graveyard-2.json';
import cloudP2GroupActions1 from './templates/zz-cloud/p2-group-actions-1.json';
import cloudP2GroupActions2 from './templates/zz-cloud/p2-group-actions-2.json';
import cloudP2Mana1 from './templates/zz-cloud/p2-mana-1.json';
import cloudP2Mana2 from './templates/zz-cloud/p2-mana-2.json';
import cloudP2Misc1 from './templates/zz-cloud/p2-misc-1.json';
import cloudP2Misc2 from './templates/zz-cloud/p2-misc-2.json';
import cloudP2Modal1 from './templates/zz-cloud/p2-modal-1.json';
import cloudP2PlayerRules1 from './templates/zz-cloud/p2-player-rules-1.json';
import cloudP2PlayerRules2 from './templates/zz-cloud/p2-player-rules-2.json';
import cloudP2PlayerRules3 from './templates/zz-cloud/p2-player-rules-3.json';
import cloudP2Pt1 from './templates/zz-cloud/p2-pt-1.json';
import cloudP2Pt2 from './templates/zz-cloud/p2-pt-2.json';
import cloudP2Pt3 from './templates/zz-cloud/p2-pt-3.json';
import cloudP2Refs1 from './templates/zz-cloud/p2-refs-1.json';
import cloudP2Refs2 from './templates/zz-cloud/p2-refs-2.json';
import cloudP2Refs3 from './templates/zz-cloud/p2-refs-3.json';
import cloudP2ReplaceDamage1 from './templates/zz-cloud/p2-replace-damage-1.json';
import cloudP2ReplaceDamage2 from './templates/zz-cloud/p2-replace-damage-2.json';
import cloudP2ReplaceDamage3 from './templates/zz-cloud/p2-replace-damage-3.json';
import cloudP2ReplaceDamage4 from './templates/zz-cloud/p2-replace-damage-4.json';
import cloudP2ReplaceEvents1 from './templates/zz-cloud/p2-replace-events-1.json';
import cloudP2ReplaceEvents2 from './templates/zz-cloud/p2-replace-events-2.json';
import cloudP2ReplaceEvents3 from './templates/zz-cloud/p2-replace-events-3.json';
import cloudP2Typechange1 from './templates/zz-cloud/p2-typechange-1.json';
import cloudP2Typechange2 from './templates/zz-cloud/p2-typechange-2.json';
import cloudP2Typechange3 from './templates/zz-cloud/p2-typechange-3.json';
import cloudP2Typechange4 from './templates/zz-cloud/p2-typechange-4.json';
import cloudPcStatics2 from './templates/zz-cloud/pc-statics-2.json';
import cloudP2ZoneMoves1 from './templates/zz-cloud/p2-zone-moves-1.json';
import cloudPcCombat1 from './templates/zz-cloud/pc-combat-1.json';
import cloudPcCombat2 from './templates/zz-cloud/pc-combat-2.json';
import cloudPcCombat4 from './templates/zz-cloud/pc-combat-4.json';
import cloudPcCounters1 from './templates/zz-cloud/pc-counters-1.json';
import cloudPcCounters2 from './templates/zz-cloud/pc-counters-2.json';
import cloudPcCounters3 from './templates/zz-cloud/pc-counters-3.json';
import cloudPcExilePlay1 from './templates/zz-cloud/pc-exile-play-1.json';
import cloudPcExilePlay2 from './templates/zz-cloud/pc-exile-play-2.json';
import cloudPcExilePlay3 from './templates/zz-cloud/pc-exile-play-3.json';
import cloudPcExilePlay4 from './templates/zz-cloud/pc-exile-play-4.json';
import cloudPcKeywordsMana1 from './templates/zz-cloud/pc-keywords-mana-1.json';
import cloudPcKeywordsMana2 from './templates/zz-cloud/pc-keywords-mana-2.json';
import cloudPcKeywordsMana3 from './templates/zz-cloud/pc-keywords-mana-3.json';
import cloudPcPlayers2 from './templates/zz-cloud/pc-players-2.json';
import cloudPcPlayers3 from './templates/zz-cloud/pc-players-3.json';
import cloudPcStatics1 from './templates/zz-cloud/pc-statics-1.json';
import cloudPcTokens1 from './templates/zz-cloud/pc-tokens-1.json';
import cloudPcTokens2 from './templates/zz-cloud/pc-tokens-2.json';
import cloudPcZones1 from './templates/zz-cloud/pc-zones-1.json';
import cloudPcZones2 from './templates/zz-cloud/pc-zones-2.json';
import cloudPcZones3 from './templates/zz-cloud/pc-zones-3.json';
import cloudStdCardcopy13 from './templates/zz-cloud/std-cardcopy-13.json';
import cloudStdCardcopy7 from './templates/zz-cloud/std-cardcopy-7.json';
import cloudStdExilePlay13 from './templates/zz-cloud/std-exile-play-1-3.json';
import cloudTrek1 from './templates/zz-cloud/trek-1.json';
import cloudTrek11 from './templates/zz-cloud/trek-11.json';
import cloudTrek12 from './templates/zz-cloud/trek-12.json';
import cloudTrek15 from './templates/zz-cloud/trek-15.json';
import cloudTrek2 from './templates/zz-cloud/trek-2.json';
import cloudTrek20 from './templates/zz-cloud/trek-20.json';
import cloudTrek21 from './templates/zz-cloud/trek-21.json';
import cloudTrek3 from './templates/zz-cloud/trek-3.json';
import cloudTrek5 from './templates/zz-cloud/trek-5.json';
import cloudTrek7 from './templates/zz-cloud/trek-7.json';
import cloudTrek8 from './templates/zz-cloud/trek-8.json';
import cloudTrek9 from './templates/zz-cloud/trek-9.json';
import cloudEdhB1 from './templates/zz-cloud/edh-b-1.json';
import cloudEdhB11 from './templates/zz-cloud/edh-b-11.json';
import cloudEdhB12 from './templates/zz-cloud/edh-b-12.json';
import cloudEdhB13 from './templates/zz-cloud/edh-b-13.json';
import cloudEdhB14 from './templates/zz-cloud/edh-b-14.json';
import cloudEdhB16 from './templates/zz-cloud/edh-b-16.json'; // edh-b-16
import cloudEdhB17 from './templates/zz-cloud/edh-b-17.json'; // edh-b-17
import cloudEdhB19 from './templates/zz-cloud/edh-b-19.json'; // edh-b-19
import cloudEdhB2 from './templates/zz-cloud/edh-b-2.json';
import cloudEdhB21 from './templates/zz-cloud/edh-b-21.json'; // edh-b-21
import cloudEdhB22 from './templates/zz-cloud/edh-b-22.json'; // edh-b-22
import cloudEdhB24 from './templates/zz-cloud/edh-b-24.json'; // edh-b-24
import cloudEdhB26 from './templates/zz-cloud/edh-b-26.json'; // edh-b-26
import cloudEdhB27 from './templates/zz-cloud/edh-b-27.json'; // edh-b-27
import cloudEdhB29 from './templates/zz-cloud/edh-b-29.json'; // edh-b-29
import cloudEdhB3 from './templates/zz-cloud/edh-b-3.json';
import cloudEdhB31 from './templates/zz-cloud/edh-b-31.json';
import cloudEdhB32 from './templates/zz-cloud/edh-b-32.json'; // edh-b-32
import cloudEdhB34 from './templates/zz-cloud/edh-b-34.json'; // edh-b-34
import cloudEdhB36 from './templates/zz-cloud/edh-b-36.json';
import cloudEdhB37 from './templates/zz-cloud/edh-b-37.json'; // edh-b-37
import cloudEdhB39 from './templates/zz-cloud/edh-b-39.json'; // edh-b-39
import cloudEdhB4 from './templates/zz-cloud/edh-b-4.json';
import cloudEdhB41 from './templates/zz-cloud/edh-b-41.json';
import cloudEdhB44 from './templates/zz-cloud/edh-b-44.json';
import cloudEdhB46 from './templates/zz-cloud/edh-b-46.json';
import cloudEdhB49 from './templates/zz-cloud/edh-b-49.json';
import cloudEdhB54 from './templates/zz-cloud/edh-b-54.json';
import cloudEdhB59 from './templates/zz-cloud/edh-b-59.json';
import cloudEdhB6 from './templates/zz-cloud/edh-b-6.json';
import cloudEdhB64 from './templates/zz-cloud/edh-b-64.json';
import cloudEdhB7 from './templates/zz-cloud/edh-b-7.json';
import cloudEdhB8 from './templates/zz-cloud/edh-b-8.json';
import cloudEdhB9 from './templates/zz-cloud/edh-b-9.json';
import cloudEdhC1 from './templates/zz-cloud/edh-c-1.json';
import cloudEdhC10 from './templates/zz-cloud/edh-c-10.json';
import cloudEdhC101 from './templates/zz-cloud/edh-c-101.json';
import cloudEdhC102 from './templates/zz-cloud/edh-c-102.json';
import cloudEdhC103 from './templates/zz-cloud/edh-c-103.json';
import cloudEdhC104 from './templates/zz-cloud/edh-c-104.json';
import cloudEdhC105 from './templates/zz-cloud/edh-c-105.json';
import cloudEdhC106 from './templates/zz-cloud/edh-c-106.json';
import cloudEdhC107 from './templates/zz-cloud/edh-c-107.json';
import cloudEdhC108 from './templates/zz-cloud/edh-c-108.json';
import cloudEdhC109 from './templates/zz-cloud/edh-c-109.json';
import cloudEdhC110 from './templates/zz-cloud/edh-c-110.json';
import cloudEdhC111 from './templates/zz-cloud/edh-c-111.json';
import cloudEdhC112 from './templates/zz-cloud/edh-c-112.json';
import cloudEdhC113 from './templates/zz-cloud/edh-c-113.json';
import cloudEdhC114 from './templates/zz-cloud/edh-c-114.json';
import cloudEdhC12 from './templates/zz-cloud/edh-c-12.json';
import cloudEdhC13 from './templates/zz-cloud/edh-c-13.json';
import cloudEdhC14 from './templates/zz-cloud/edh-c-14.json';
import cloudEdhC15 from './templates/zz-cloud/edh-c-15.json';
import cloudEdhC16 from './templates/zz-cloud/edh-c-16.json';
import cloudEdhC17 from './templates/zz-cloud/edh-c-17.json';
import cloudEdhC18 from './templates/zz-cloud/edh-c-18.json';
import cloudEdhC19 from './templates/zz-cloud/edh-c-19.json';
import cloudEdhC27 from './templates/zz-cloud/edh-c-27.json';
import cloudEdhC2 from './templates/zz-cloud/edh-c-2.json';
import cloudEdhC20 from './templates/zz-cloud/edh-c-20.json';
import cloudEdhC21 from './templates/zz-cloud/edh-c-21.json';
import cloudEdhC22 from './templates/zz-cloud/edh-c-22.json';
import cloudEdhC23 from './templates/zz-cloud/edh-c-23.json';
import cloudEdhC25 from './templates/zz-cloud/edh-c-25.json';
import cloudEdhC26 from './templates/zz-cloud/edh-c-26.json';
import cloudEdhC80 from './templates/zz-cloud/edh-c-80.json';
import cloudEdhC28 from './templates/zz-cloud/edh-c-28.json';
import cloudEdhC29 from './templates/zz-cloud/edh-c-29.json';
import cloudEdhC3 from './templates/zz-cloud/edh-c-3.json';
import cloudEdhC30 from './templates/zz-cloud/edh-c-30.json';
import cloudEdhC31 from './templates/zz-cloud/edh-c-31.json';
import cloudEdhC32 from './templates/zz-cloud/edh-c-32.json';
import cloudEdhC33 from './templates/zz-cloud/edh-c-33.json';
import cloudEdhC34 from './templates/zz-cloud/edh-c-34.json';
import cloudEdhC35 from './templates/zz-cloud/edh-c-35.json';
import cloudEdhC100 from './templates/zz-cloud/edh-c-100.json';
import cloudEdhC36 from './templates/zz-cloud/edh-c-36.json';
import cloudEdhC37 from './templates/zz-cloud/edh-c-37.json';
import cloudEdhC38 from './templates/zz-cloud/edh-c-38.json';
import cloudEdhC39 from './templates/zz-cloud/edh-c-39.json';
import cloudEdhC4 from './templates/zz-cloud/edh-c-4.json';
import cloudEdhC40 from './templates/zz-cloud/edh-c-40.json';
import cloudEdhC41 from './templates/zz-cloud/edh-c-41.json';
import cloudEdhC42 from './templates/zz-cloud/edh-c-42.json';
import cloudEdhC43 from './templates/zz-cloud/edh-c-43.json';
import cloudEdhC44 from './templates/zz-cloud/edh-c-44.json';
import cloudEdhC45 from './templates/zz-cloud/edh-c-45.json';
import cloudEdhC46 from './templates/zz-cloud/edh-c-46.json';
import cloudEdhC47 from './templates/zz-cloud/edh-c-47.json';
import cloudEdhC48 from './templates/zz-cloud/edh-c-48.json';
import cloudEdhC49 from './templates/zz-cloud/edh-c-49.json';
import cloudEdhC5 from './templates/zz-cloud/edh-c-5.json';
import cloudEdhC50 from './templates/zz-cloud/edh-c-50.json';
import cloudEdhC51 from './templates/zz-cloud/edh-c-51.json';
import cloudEdhC52 from './templates/zz-cloud/edh-c-52.json';
import cloudEdhC53 from './templates/zz-cloud/edh-c-53.json';
import cloudEdhC55 from './templates/zz-cloud/edh-c-55.json';
import cloudEdhC56 from './templates/zz-cloud/edh-c-56.json';
import cloudEdhC57 from './templates/zz-cloud/edh-c-57.json';
import cloudEdhC58 from './templates/zz-cloud/edh-c-58.json';
import cloudEdhC59 from './templates/zz-cloud/edh-c-59.json';
import cloudEdhC6 from './templates/zz-cloud/edh-c-6.json';
import cloudEdhC60 from './templates/zz-cloud/edh-c-60.json';
import cloudEdhC61 from './templates/zz-cloud/edh-c-61.json';
import cloudEdhC62 from './templates/zz-cloud/edh-c-62.json';
import cloudEdhC63 from './templates/zz-cloud/edh-c-63.json';
import cloudEdhC64 from './templates/zz-cloud/edh-c-64.json';
import cloudEdhC65 from './templates/zz-cloud/edh-c-65.json';
import cloudEdhC66 from './templates/zz-cloud/edh-c-66.json';
import cloudEdhC67 from './templates/zz-cloud/edh-c-67.json';
import cloudEdhC68 from './templates/zz-cloud/edh-c-68.json';
import cloudEdhC69 from './templates/zz-cloud/edh-c-69.json';
import cloudEdhC70 from './templates/zz-cloud/edh-c-70.json';
import cloudEdhC71 from './templates/zz-cloud/edh-c-71.json';
import cloudEdhC72 from './templates/zz-cloud/edh-c-72.json';
import cloudEdhC73 from './templates/zz-cloud/edh-c-73.json';
import cloudEdhC74 from './templates/zz-cloud/edh-c-74.json';
import cloudEdhC75 from './templates/zz-cloud/edh-c-75.json';
import cloudEdhC76 from './templates/zz-cloud/edh-c-76.json';
import cloudEdhC77 from './templates/zz-cloud/edh-c-77.json';
import cloudEdhC78 from './templates/zz-cloud/edh-c-78.json';
import cloudEdhC79 from './templates/zz-cloud/edh-c-79.json';
import cloudEdhC8 from './templates/zz-cloud/edh-c-8.json';
import cloudEdhC81 from './templates/zz-cloud/edh-c-81.json';
import cloudEdhC82 from './templates/zz-cloud/edh-c-82.json';
import cloudEdhC83 from './templates/zz-cloud/edh-c-83.json';
import cloudEdhC84 from './templates/zz-cloud/edh-c-84.json';
import cloudEdhC85 from './templates/zz-cloud/edh-c-85.json';
import cloudEdhC86 from './templates/zz-cloud/edh-c-86.json';
import cloudEdhC87 from './templates/zz-cloud/edh-c-87.json';
import cloudEdhC88 from './templates/zz-cloud/edh-c-88.json';
import cloudEdhC89 from './templates/zz-cloud/edh-c-89.json';
import cloudEdhC9 from './templates/zz-cloud/edh-c-9.json';
import cloudEdhC90 from './templates/zz-cloud/edh-c-90.json';
import cloudEdhC91 from './templates/zz-cloud/edh-c-91.json';
import cloudEdhC92 from './templates/zz-cloud/edh-c-92.json';
import cloudEdhC93 from './templates/zz-cloud/edh-c-93.json';
import cloudEdhC94 from './templates/zz-cloud/edh-c-94.json';
import cloudEdhC95 from './templates/zz-cloud/edh-c-95.json';
import cloudEdhC96 from './templates/zz-cloud/edh-c-96.json';
import cloudEdhC97 from './templates/zz-cloud/edh-c-97.json';
import cloudEdhC98 from './templates/zz-cloud/edh-c-98.json';
import cloudEdhC99 from './templates/zz-cloud/edh-c-99.json';
import cloudEdhCast1 from './templates/zz-cloud/edh-cast-1.json';
import cloudEdhCast10 from './templates/zz-cloud/edh-cast-10.json';
import cloudEdhCast11 from './templates/zz-cloud/edh-cast-11.json';
import cloudEdhCast12 from './templates/zz-cloud/edh-cast-12.json';
import cloudEdhCast13 from './templates/zz-cloud/edh-cast-13.json';
import cloudEdhCast14 from './templates/zz-cloud/edh-cast-14.json';
import cloudEdhCast15 from './templates/zz-cloud/edh-cast-15.json';
import cloudEdhCast2 from './templates/zz-cloud/edh-cast-2.json';
import cloudEdhCast3 from './templates/zz-cloud/edh-cast-3.json';
import cloudEdhCast4 from './templates/zz-cloud/edh-cast-4.json';
import cloudEdhCast5 from './templates/zz-cloud/edh-cast-5.json';
import cloudEdhCast6 from './templates/zz-cloud/edh-cast-6.json';
import cloudEdhCast7 from './templates/zz-cloud/edh-cast-7.json';
import cloudEdhCast8 from './templates/zz-cloud/edh-cast-8.json';
import cloudEdhCast9 from './templates/zz-cloud/edh-cast-9.json';
import cloudEdhCombat1 from './templates/zz-cloud/edh-combat-1.json';
import cloudEdhCombat2 from './templates/zz-cloud/edh-combat-2.json';
import cloudEdhCombat3 from './templates/zz-cloud/edh-combat-3.json';
import cloudEdhCombat4 from './templates/zz-cloud/edh-combat-4.json';
import cloudEdhCombat5 from './templates/zz-cloud/edh-combat-5.json';
import cloudEdhCombat6 from './templates/zz-cloud/edh-combat-6.json';
import cloudEdhCombat7 from './templates/zz-cloud/edh-combat-7.json';
import cloudEdhD1 from './templates/zz-cloud/edh-d-1.json';
import cloudEdhD10 from './templates/zz-cloud/edh-d-10.json';
import cloudEdhD100 from './templates/zz-cloud/edh-d-100.json'; // edh-d-100
import cloudEdhD101 from './templates/zz-cloud/edh-d-101.json'; // edh-d-101
import cloudEdhD102 from './templates/zz-cloud/edh-d-102.json'; // edh-d-102
import cloudEdhD103 from './templates/zz-cloud/edh-d-103.json'; // edh-d-103
import cloudEdhD104 from './templates/zz-cloud/edh-d-104.json'; // edh-d-104
import cloudEdhD105 from './templates/zz-cloud/edh-d-105.json'; // edh-d-105
import cloudEdhD106 from './templates/zz-cloud/edh-d-106.json'; // edh-d-106
import cloudEdhD107 from './templates/zz-cloud/edh-d-107.json'; // edh-d-107
import cloudEdhD108 from './templates/zz-cloud/edh-d-108.json'; // edh-d-108
import cloudEdhD109 from './templates/zz-cloud/edh-d-109.json'; // edh-d-109
import cloudEdhD11 from './templates/zz-cloud/edh-d-11.json';
import cloudEdhD110 from './templates/zz-cloud/edh-d-110.json'; // edh-d-110
import cloudEdhD111 from './templates/zz-cloud/edh-d-111.json'; // edh-d-111
import cloudEdhD112 from './templates/zz-cloud/edh-d-112.json'; // edh-d-112
import cloudEdhD113 from './templates/zz-cloud/edh-d-113.json'; // edh-d-113
import cloudEdhD115 from './templates/zz-cloud/edh-d-115.json'; // edh-d-115
import cloudEdhD116 from './templates/zz-cloud/edh-d-116.json'; // edh-d-116
import cloudEdhD118 from './templates/zz-cloud/edh-d-118.json'; // edh-d-118
import cloudEdhD119 from './templates/zz-cloud/edh-d-119.json'; // edh-d-119
import cloudEdhD2 from './templates/zz-cloud/edh-d-2.json';
import cloudEdhD3 from './templates/zz-cloud/edh-d-3.json';
import cloudEdhD4 from './templates/zz-cloud/edh-d-4.json';
import cloudEdhD5 from './templates/zz-cloud/edh-d-5.json';
import cloudEdhD6 from './templates/zz-cloud/edh-d-6.json';
import cloudEdhD60 from './templates/zz-cloud/edh-d-60.json';
import cloudEdhD7 from './templates/zz-cloud/edh-d-7.json';
import cloudEdhD8 from './templates/zz-cloud/edh-d-8.json';
import cloudEdhD9 from './templates/zz-cloud/edh-d-9.json';
import cloudEdhD12 from './templates/zz-cloud/edh-d-12.json'; // edh-d-12
import cloudEdhD120 from './templates/zz-cloud/edh-d-120.json'; // edh-d-120
import cloudEdhD121 from './templates/zz-cloud/edh-d-121.json'; // edh-d-121
import cloudEdhD13 from './templates/zz-cloud/edh-d-13.json';
import cloudEdhD14 from './templates/zz-cloud/edh-d-14.json';
import cloudEdhD15 from './templates/zz-cloud/edh-d-15.json';
import cloudEdhD26 from './templates/zz-cloud/edh-d-26.json';
import cloudEdhD25 from './templates/zz-cloud/edh-d-25.json';
import cloudEdhD16 from './templates/zz-cloud/edh-d-16.json';
import cloudEdhD17 from './templates/zz-cloud/edh-d-17.json'; // edh-d-17
import cloudEdhD19 from './templates/zz-cloud/edh-d-19.json';
import cloudEdhD31 from './templates/zz-cloud/edh-d-31.json';
import cloudEdhD20 from './templates/zz-cloud/edh-d-20.json';
import cloudEdhD21 from './templates/zz-cloud/edh-d-21.json';
import cloudEdhD22 from './templates/zz-cloud/edh-d-22.json';
import cloudEdhD23 from './templates/zz-cloud/edh-d-23.json';
import cloudEdhD24 from './templates/zz-cloud/edh-d-24.json';
import cloudEdhD27 from './templates/zz-cloud/edh-d-27.json'; // edh-d-27 (lane vote, second pass)
import cloudEdhD28 from './templates/zz-cloud/edh-d-28.json';
import cloudEdhD29 from './templates/zz-cloud/edh-d-29.json';
import cloudEdhD30 from './templates/zz-cloud/edh-d-30.json';
import cloudEdhD32 from './templates/zz-cloud/edh-d-32.json';
import cloudEdhD33 from './templates/zz-cloud/edh-d-33.json';
import cloudEdhD34 from './templates/zz-cloud/edh-d-34.json';
import cloudEdhD35 from './templates/zz-cloud/edh-d-35.json';
import cloudEdhD36 from './templates/zz-cloud/edh-d-36.json';
import cloudEdhD37 from './templates/zz-cloud/edh-d-37.json'; // edh-d-37 (lane lands)
import cloudEdhD38 from './templates/zz-cloud/edh-d-38.json';
import cloudEdhD39 from './templates/zz-cloud/edh-d-39.json'; // edh-d-39
import cloudEdhD40 from './templates/zz-cloud/edh-d-40.json';
import cloudEdhD41 from './templates/zz-cloud/edh-d-41.json';
import cloudEdhD42 from './templates/zz-cloud/edh-d-42.json'; // edh-d-42 (lane tokens, second pass)
import cloudEdhD43 from './templates/zz-cloud/edh-d-43.json';
import cloudEdhD44 from './templates/zz-cloud/edh-d-44.json';
import cloudEdhD45 from './templates/zz-cloud/edh-d-45.json';
import cloudEdhD46 from './templates/zz-cloud/edh-d-46.json';
import cloudEdhD47 from './templates/zz-cloud/edh-d-47.json';
import cloudEdhD48 from './templates/zz-cloud/edh-d-48.json';
import cloudEdhD49 from './templates/zz-cloud/edh-d-49.json'; // edh-d-49
import cloudEdhD50 from './templates/zz-cloud/edh-d-50.json'; // edh-d-50 (lane next-cast)
import cloudEdhD51 from './templates/zz-cloud/edh-d-51.json';
import cloudEdhD52 from './templates/zz-cloud/edh-d-52.json'; // edh-d-52 (lane d-rank-2)
import cloudEdhD53 from './templates/zz-cloud/edh-d-53.json';
import cloudEdhD54 from './templates/zz-cloud/edh-d-54.json';
import cloudEdhD55 from './templates/zz-cloud/edh-d-55.json'; // edh-d-55 (lane d-rank-5)
import cloudEdhD56 from './templates/zz-cloud/edh-d-56.json'; // edh-d-56 (lane d-leftovers-4)
import cloudEdhD57 from './templates/zz-cloud/edh-d-57.json';
import cloudEdhD58 from './templates/zz-cloud/edh-d-58.json'; // edh-d-58 (Commander group D, lane exile-play fourth pass; code edhd58)
import cloudEdhD59 from './templates/zz-cloud/edh-d-59.json'; // edh-d-59
import cloudEdhD61 from './templates/zz-cloud/edh-d-61.json';
import cloudEdhD62 from './templates/zz-cloud/edh-d-62.json'; // edh-d-62 (lane commander, third pass)
import cloudEdhD63 from './templates/zz-cloud/edh-d-63.json'; // edh-d-63 (lane group-choices)
import cloudEdhD64 from './templates/zz-cloud/edh-d-64.json'; // edh-d-64 (lane each-player, fourth pass)
import cloudEdhD66 from './templates/zz-cloud/edh-d-66.json'; // edh-d-66 (lane stack-marks, concept round)
import cloudEdhD67 from './templates/zz-cloud/edh-d-67.json'; // edh-d-67 (lane prevent-r2)
import cloudEdhD68 from './templates/zz-cloud/edh-d-68.json';
import cloudEdhD69 from './templates/zz-cloud/edh-d-69.json';
import cloudEdhD70 from './templates/zz-cloud/edh-d-70.json';
import cloudEdhD71 from './templates/zz-cloud/edh-d-71.json'; // edh-d-71 (concept lane turns-phases)
import cloudEdhD72 from './templates/zz-cloud/edh-d-72.json'; // edh-d-72 (lane chosen-qualities)
import cloudEdhD73 from './templates/zz-cloud/edh-d-73.json';
import cloudEdhD74 from './templates/zz-cloud/edh-d-74.json'; // edh-d-74 (lane pay-or-else; code edhd74)
import cloudEdhD75 from './templates/zz-cloud/edh-d-75.json';
import cloudEdhD76 from './templates/zz-cloud/edh-d-76.json'; // edh-d-76 (concept lane graveyard-cast)
import cloudEdhD77 from './templates/zz-cloud/edh-d-77.json'; // edh-d-77 (lane exile-links, concept round)
import cloudEdhD78 from './templates/zz-cloud/edh-d-78.json'; // edh-d-78 (lane must-finish-5000, handed over by A)
import cloudEdhD79 from './templates/zz-cloud/edh-d-79.json';
import cloudEdhD80 from './templates/zz-cloud/edh-d-80.json'; // edh-d-80 (lane must-finish-5000)
import cloudEdhD84 from './templates/zz-cloud/edh-d-84.json';
import cloudEdhD85 from './templates/zz-cloud/edh-d-85.json'; // edh-d-85 (Commander group D, EDHREC ranks 5,001-10,000, group combat)
import cloudEdhD86 from './templates/zz-cloud/edh-d-86.json'; // edh-d-86 (Commander group D, band 5,001-10,000, group combat)
import cloudEdhD87 from './templates/zz-cloud/edh-d-87.json'; // edh-d-87 (Commander group D, band 5,001-10,000, group combat; code edhd87)
import cloudEdhD88 from './templates/zz-cloud/edh-d-88.json'; // edh-d-88
import cloudEdhD89 from './templates/zz-cloud/edh-d-89.json'; // edh-d-89 (Commander group D, band 5,001-10,000, group combat)
import cloudEdhD90 from './templates/zz-cloud/edh-d-90.json';
import cloudEdhD91 from './templates/zz-cloud/edh-d-91.json';
import cloudEdhD92 from './templates/zz-cloud/edh-d-92.json'; // edh-d-92
import cloudEdhD93 from './templates/zz-cloud/edh-d-93.json'; // edh-d-93
import cloudEdhD94 from './templates/zz-cloud/edh-d-94.json'; // edh-d-94
import cloudEdhD95 from './templates/zz-cloud/edh-d-95.json'; // edh-d-95
import cloudEdhD96 from './templates/zz-cloud/edh-d-96.json'; // edh-d-96
import cloudEdhD97 from './templates/zz-cloud/edh-d-97.json'; // edh-d-97
import cloudEdhD98 from './templates/zz-cloud/edh-d-98.json'; // edh-d-98
import cloudEdhD99 from './templates/zz-cloud/edh-d-99.json'; // edh-d-99
import cloudEdhE132 from './templates/zz-cloud/edh-e-132.json'; // edh-e-132 (Commander group E; code edhe132)
import cloudEdhE1 from './templates/zz-cloud/edh-e-1.json'; // edh-e-1
import cloudEdhE10 from './templates/zz-cloud/edh-e-10.json'; // edh-e-10
import cloudEdhE142 from './templates/zz-cloud/edh-e-142.json'; // edh-e-142 (Commander group E, round edh-e-142; code edhe142)
import cloudEdhE100 from './templates/zz-cloud/edh-e-100.json'; // edh-e-100
import cloudEdhE101 from './templates/zz-cloud/edh-e-101.json'; // edh-e-101 (group E, 2026-11-08 list; code edhe101)
import cloudEdhE104 from './templates/zz-cloud/edh-e-104.json'; // edh-e-104 (Commander group E; code edhe104)
import cloudEdhE105 from './templates/zz-cloud/edh-e-105.json'; // edh-e-105 (Commander group E; code edhe105)
import cloudEdhE106 from './templates/zz-cloud/edh-e-106.json'; // edh-e-106 (Commander group E; code edhe106)
import cloudEdhE107 from './templates/zz-cloud/edh-e-107.json'; // edh-e-107 (Commander group E, reveal/cost/protection; code edhe107)
import cloudEdhE108 from './templates/zz-cloud/edh-e-108.json'; // edh-e-108 (Commander group E, code edhe108)
import cloudEdhE109 from './templates/zz-cloud/edh-e-109.json'; // edh-e-109 (Commander group E; code edhe109)
import cloudEdhE11 from './templates/zz-cloud/edh-e-11.json'; // edh-e-11
import cloudEdhE111 from './templates/zz-cloud/edh-e-111.json'; // edh-e-111 (Commander group E, unclaimed cards of edh-e-94/95; code edhe111)
import cloudEdhE112 from './templates/zz-cloud/edh-e-112.json'; // edh-e-112 (Commander group E, ranks 30,001+; code edhe112)
import cloudEdhE114 from './templates/zz-cloud/edh-e-114.json'; // edh-e-114 (Commander group E, reveal-until puts)
import cloudEdhE115 from './templates/zz-cloud/edh-e-115.json'; // edh-e-115
import cloudEdhE117 from './templates/zz-cloud/edh-e-117.json'; // edh-e-117 (Commander group E; code edhe117)
import cloudEdhMk1 from './templates/zz-cloud/edh-mana-keywords-1.json';
import cloudEdhMk10 from './templates/zz-cloud/edh-mana-keywords-10.json';
import cloudEdhMk11 from './templates/zz-cloud/edh-mana-keywords-11.json';
import cloudEdhMk12 from './templates/zz-cloud/edh-mana-keywords-12.json';
import cloudEdhMk2 from './templates/zz-cloud/edh-mana-keywords-2.json';
import cloudEdhMk3 from './templates/zz-cloud/edh-mana-keywords-3.json';
import cloudEdhMk4 from './templates/zz-cloud/edh-mana-keywords-4.json';
import cloudEdhMk5 from './templates/zz-cloud/edh-mana-keywords-5.json';
import cloudEdhMk6 from './templates/zz-cloud/edh-mana-keywords-6.json';
import cloudEdhMk7 from './templates/zz-cloud/edh-mana-keywords-7.json';
import cloudEdhMk8 from './templates/zz-cloud/edh-mana-keywords-8.json';
import cloudEdhMk9 from './templates/zz-cloud/edh-mana-keywords-9.json';
import cloudEdhMisc1 from './templates/zz-cloud/edh-misc-1.json';
import cloudEdhMisc2 from './templates/zz-cloud/edh-misc-2.json';
import cloudEdhMisc3 from './templates/zz-cloud/edh-misc-3.json';
import cloudEdhMisc4 from './templates/zz-cloud/edh-misc-4.json';
import cloudEdhMisc5 from './templates/zz-cloud/edh-misc-5.json';
import cloudEdhMisc6 from './templates/zz-cloud/edh-misc-6.json';
import cloudEdhN15 from './templates/zz-cloud/edh-n-15.json'; // edh-n-15 (code edhn15)
import cloudEdhNext1 from './templates/zz-cloud/edh-next-1.json';
import cloudEdhNext10 from './templates/zz-cloud/edh-next-10.json';
import cloudEdhNext100 from './templates/zz-cloud/edh-next-100.json'; // edh-next-100
import cloudEdhNext101 from './templates/zz-cloud/edh-next-101.json';
import cloudEdhNext108 from './templates/zz-cloud/edh-next-108.json';
import cloudEdhNext102 from './templates/zz-cloud/edh-next-102.json';
import cloudEdhNext103 from './templates/zz-cloud/edh-next-103.json';
import cloudEdhNext109 from './templates/zz-cloud/edh-next-109.json';
import cloudEdhNext11 from './templates/zz-cloud/edh-next-11.json'; // edh-next-11
import cloudEdhNext12 from './templates/zz-cloud/edh-next-12.json';
import cloudEdhNext121 from './templates/zz-cloud/edh-next-121.json'; // edh-next-121
import cloudEdhNext128 from './templates/zz-cloud/edh-next-128.json'; // edh-next-128
import cloudEdhNext13 from './templates/zz-cloud/edh-next-13.json';
import cloudEdhNext18 from './templates/zz-cloud/edh-next-18.json';
import cloudEdhNext19 from './templates/zz-cloud/edh-next-19.json';
import cloudEdhNext14 from './templates/zz-cloud/edh-next-14.json';
import cloudEdhNext15 from './templates/zz-cloud/edh-next-15.json';
import cloudEdhNext16 from './templates/zz-cloud/edh-next-16.json';
import cloudEdhNext17 from './templates/zz-cloud/edh-next-17.json';
import cloudEdhNext2 from './templates/zz-cloud/edh-next-2.json';
import cloudEdhNext20 from './templates/zz-cloud/edh-next-20.json';
import cloudEdhNext21 from './templates/zz-cloud/edh-next-21.json';
import cloudEdhNext22 from './templates/zz-cloud/edh-next-22.json';
import cloudEdhNext23 from './templates/zz-cloud/edh-next-23.json';
import cloudEdhNext24 from './templates/zz-cloud/edh-next-24.json';
import cloudEdhNext25 from './templates/zz-cloud/edh-next-25.json';
import cloudEdhNext26 from './templates/zz-cloud/edh-next-26.json';
import cloudEdhNext27 from './templates/zz-cloud/edh-next-27.json';
import cloudEdhNext3 from './templates/zz-cloud/edh-next-3.json';
import cloudEdhNext30 from './templates/zz-cloud/edh-next-30.json';
import cloudEdhNext31 from './templates/zz-cloud/edh-next-31.json';
import cloudEdhNext32 from './templates/zz-cloud/edh-next-32.json';
import cloudEdhNext33 from './templates/zz-cloud/edh-next-33.json';
import cloudEdhNext34 from './templates/zz-cloud/edh-next-34.json';
import cloudEdhNext35 from './templates/zz-cloud/edh-next-35.json';
import cloudEdhNext36 from './templates/zz-cloud/edh-next-36.json';
import cloudEdhNext37 from './templates/zz-cloud/edh-next-37.json';
import cloudEdhNext38 from './templates/zz-cloud/edh-next-38.json';
import cloudEdhNext39 from './templates/zz-cloud/edh-next-39.json';
import cloudEdhNext4 from './templates/zz-cloud/edh-next-4.json';
import cloudEdhNext42 from './templates/zz-cloud/edh-next-42.json';
import cloudEdhNext40 from './templates/zz-cloud/edh-next-40.json';
import cloudEdhNext41 from './templates/zz-cloud/edh-next-41.json';
import cloudEdhNext43 from './templates/zz-cloud/edh-next-43.json';
import cloudEdhNext44 from './templates/zz-cloud/edh-next-44.json';
import cloudEdhNext45 from './templates/zz-cloud/edh-next-45.json';
import cloudEdhNext46 from './templates/zz-cloud/edh-next-46.json';
import cloudEdhNext53 from './templates/zz-cloud/edh-next-53.json';
import cloudEdhNext48 from './templates/zz-cloud/edh-next-48.json';
import cloudEdhNext49 from './templates/zz-cloud/edh-next-49.json';
import cloudEdhNext5 from './templates/zz-cloud/edh-next-5.json';
import cloudEdhNext50 from './templates/zz-cloud/edh-next-50.json';
import cloudEdhNext51 from './templates/zz-cloud/edh-next-51.json';
import cloudEdhNext52 from './templates/zz-cloud/edh-next-52.json';
import cloudEdhNext54 from './templates/zz-cloud/edh-next-54.json';
import cloudEdhNext55 from './templates/zz-cloud/edh-next-55.json';
import cloudEdhNext56 from './templates/zz-cloud/edh-next-56.json';
import cloudEdhNext57 from './templates/zz-cloud/edh-next-57.json';
import cloudEdhNext58 from './templates/zz-cloud/edh-next-58.json';
import cloudEdhNext59 from './templates/zz-cloud/edh-next-59.json';
import cloudEdhNext6 from './templates/zz-cloud/edh-next-6.json';
import cloudEdhNext60 from './templates/zz-cloud/edh-next-60.json';
import cloudEdhNext61 from './templates/zz-cloud/edh-next-61.json';
import cloudEdhNext62 from './templates/zz-cloud/edh-next-62.json';
import cloudEdhNext73 from './templates/zz-cloud/edh-next-73.json';
import cloudEdhNext63 from './templates/zz-cloud/edh-next-63.json';
import cloudEdhNext64 from './templates/zz-cloud/edh-next-64.json';
import cloudEdhNext65 from './templates/zz-cloud/edh-next-65.json';
import cloudEdhNext74 from './templates/zz-cloud/edh-next-74.json';
import cloudEdhNext66 from './templates/zz-cloud/edh-next-66.json';
import cloudEdhNext67 from './templates/zz-cloud/edh-next-67.json';
import cloudEdhNext68 from './templates/zz-cloud/edh-next-68.json';
import cloudEdhNext69 from './templates/zz-cloud/edh-next-69.json';
import cloudEdhNext7 from './templates/zz-cloud/edh-next-7.json';
import cloudEdhNext70 from './templates/zz-cloud/edh-next-70.json';
import cloudEdhNext71 from './templates/zz-cloud/edh-next-71.json';
import cloudEdhNext72 from './templates/zz-cloud/edh-next-72.json';
import cloudEdhNext75 from './templates/zz-cloud/edh-next-75.json';
import cloudEdhNext76 from './templates/zz-cloud/edh-next-76.json';
import cloudEdhNext78 from './templates/zz-cloud/edh-next-78.json';
import cloudEdhNext79 from './templates/zz-cloud/edh-next-79.json';
import cloudEdhNext84 from './templates/zz-cloud/edh-next-84.json';
import cloudEdhNext8 from './templates/zz-cloud/edh-next-8.json';
import cloudEdhNext9 from './templates/zz-cloud/edh-next-9.json';
import cloudEdhNext90 from './templates/zz-cloud/edh-next-90.json';
import cloudEdhNext80 from './templates/zz-cloud/edh-next-80.json';
import cloudEdhNext81 from './templates/zz-cloud/edh-next-81.json';
import cloudEdhNext82 from './templates/zz-cloud/edh-next-82.json';
import cloudEdhNext83 from './templates/zz-cloud/edh-next-83.json';
import cloudEdhNext85 from './templates/zz-cloud/edh-next-85.json';
import cloudEdhNext86 from './templates/zz-cloud/edh-next-86.json';
import cloudEdhNext89 from './templates/zz-cloud/edh-next-89.json';
import cloudEdhNext92 from './templates/zz-cloud/edh-next-92.json';
import cloudEdhNext93 from './templates/zz-cloud/edh-next-93.json';
import cloudEdhNext94 from './templates/zz-cloud/edh-next-94.json';
import cloudEdhNext95 from './templates/zz-cloud/edh-next-95.json';
import cloudEdhNext96 from './templates/zz-cloud/edh-next-96.json';
import cloudEdhNext104 from './templates/zz-cloud/edh-next-104.json';
import cloudEdhNext111 from './templates/zz-cloud/edh-next-111.json';
import cloudEdhNext105 from './templates/zz-cloud/edh-next-105.json';
import cloudEdhNext106 from './templates/zz-cloud/edh-next-106.json';
import cloudEdhNext126 from './templates/zz-cloud/edh-next-126.json'; // edh-next-126
import cloudEdhNext131 from './templates/zz-cloud/edh-next-131.json'; // edh-next-131
import cloudEdhNext110 from './templates/zz-cloud/edh-next-110.json'; // edh-next-110
import cloudEdhNext113 from './templates/zz-cloud/edh-next-113.json';
import cloudEdhNext114 from './templates/zz-cloud/edh-next-114.json';
import cloudEdhNext115 from './templates/zz-cloud/edh-next-115.json'; // edh-next-115 (third pass top-rank-t3; code edhn115)
import cloudEdhNext116 from './templates/zz-cloud/edh-next-116.json';
import cloudEdhNext117 from './templates/zz-cloud/edh-next-117.json'; // edh-next-117
import cloudEdhNext118 from './templates/zz-cloud/edh-next-118.json';
import cloudEdhNext97 from './templates/zz-cloud/edh-next-97.json';
import cloudEdhNext98 from './templates/zz-cloud/edh-next-98.json';
import cloudEdhNext99 from './templates/zz-cloud/edh-next-99.json';
import cloudEdhPm1 from './templates/zz-cloud/edh-perms-1.json';
import cloudEdhPm10 from './templates/zz-cloud/edh-perms-10.json';
import cloudEdhPm11 from './templates/zz-cloud/edh-perms-11.json';
import cloudEdhPm12 from './templates/zz-cloud/edh-perms-12.json';
import cloudEdhPm13 from './templates/zz-cloud/edh-perms-13.json';
import cloudEdhPm14 from './templates/zz-cloud/edh-perms-14.json';
import cloudEdhPm15 from './templates/zz-cloud/edh-perms-15.json';
import cloudEdhPm16 from './templates/zz-cloud/edh-perms-16.json';
import cloudEdhPm17 from './templates/zz-cloud/edh-perms-17.json';
import cloudEdhPm18 from './templates/zz-cloud/edh-perms-18.json';
import cloudEdhPm20 from './templates/zz-cloud/edh-perms-20.json';
import cloudEdhPm22 from './templates/zz-cloud/edh-perms-22.json';
import cloudEdhPm2 from './templates/zz-cloud/edh-perms-2.json';
import cloudEdhPm21 from './templates/zz-cloud/edh-perms-21.json';
import cloudEdhPm23 from './templates/zz-cloud/edh-perms-23.json';
import cloudEdhPm24 from './templates/zz-cloud/edh-perms-24.json';
import cloudEdhPm3 from './templates/zz-cloud/edh-perms-3.json';
import cloudEdhPm4 from './templates/zz-cloud/edh-perms-4.json';
import cloudEdhPm5 from './templates/zz-cloud/edh-perms-5.json';
import cloudEdhPm6 from './templates/zz-cloud/edh-perms-6.json';
import cloudEdhPm7 from './templates/zz-cloud/edh-perms-7.json';
import cloudEdhPm8 from './templates/zz-cloud/edh-perms-8.json';
import cloudEdhPm9 from './templates/zz-cloud/edh-perms-9.json';
import cloudEdhPlayers1 from './templates/zz-cloud/edh-players-1.json';
import cloudEdhPlayers10 from './templates/zz-cloud/edh-players-10.json';
import cloudEdhPlayers11 from './templates/zz-cloud/edh-players-11.json';
import cloudEdhPlayers12 from './templates/zz-cloud/edh-players-12.json';
import cloudEdhPlayers13 from './templates/zz-cloud/edh-players-13.json';
import cloudEdhPlayers14 from './templates/zz-cloud/edh-players-14.json';
import cloudEdhPlayers15 from './templates/zz-cloud/edh-players-15.json';
import cloudEdhPlayers16 from './templates/zz-cloud/edh-players-16.json';
import cloudEdhPlayers17 from './templates/zz-cloud/edh-players-17.json';
import cloudEdhPlayers18 from './templates/zz-cloud/edh-players-18.json';
import cloudEdhPlayers19 from './templates/zz-cloud/edh-players-19.json';
import cloudEdhPlayers2 from './templates/zz-cloud/edh-players-2.json';
import cloudEdhPlayers20 from './templates/zz-cloud/edh-players-20.json';
import cloudEdhPlayers21 from './templates/zz-cloud/edh-players-21.json';
import cloudEdhPlayers22 from './templates/zz-cloud/edh-players-22.json';
import cloudEdhPlayers23 from './templates/zz-cloud/edh-players-23.json';
import cloudEdhPlayers3 from './templates/zz-cloud/edh-players-3.json';
import cloudEdhPlayers4 from './templates/zz-cloud/edh-players-4.json';
import cloudEdhPlayers5 from './templates/zz-cloud/edh-players-5.json';
import cloudEdhPlayers6 from './templates/zz-cloud/edh-players-6.json';
import cloudEdhPlayers7 from './templates/zz-cloud/edh-players-7.json';
import cloudEdhPlayers8 from './templates/zz-cloud/edh-players-8.json';
import cloudEdhPlayers9 from './templates/zz-cloud/edh-players-9.json';
import cloudEdhReplace1 from './templates/zz-cloud/edh-replace-1.json';
import cloudEdhReplace2 from './templates/zz-cloud/edh-replace-2.json';
import cloudEdhReplace3 from './templates/zz-cloud/edh-replace-3.json';
import cloudEdhReplace4 from './templates/zz-cloud/edh-replace-4.json';
import cloudEdhReplace5 from './templates/zz-cloud/edh-replace-5.json';
import cloudEdhReplace6 from './templates/zz-cloud/edh-replace-6.json';
import cloudEdhReplace7 from './templates/zz-cloud/edh-replace-7.json';
import cloudEdhTop1 from './templates/zz-cloud/edh-top-1.json';
import cloudEdhTop10 from './templates/zz-cloud/edh-top-10.json';
import cloudEdhTop13 from './templates/zz-cloud/edh-top-13.json';
import cloudEdhTop14 from './templates/zz-cloud/edh-top-14.json';
import cloudEdhTop15 from './templates/zz-cloud/edh-top-15.json';
import cloudEdhTop16 from './templates/zz-cloud/edh-top-16.json';
import cloudEdhTop2 from './templates/zz-cloud/edh-top-2.json';
import cloudEdhTop3 from './templates/zz-cloud/edh-top-3.json';
import cloudEdhTop4 from './templates/zz-cloud/edh-top-4.json';
import cloudEdhTop5 from './templates/zz-cloud/edh-top-5.json';
import cloudEdhTop6 from './templates/zz-cloud/edh-top-6.json';
import cloudEdhTop7 from './templates/zz-cloud/edh-top-7.json';
import cloudEdhTop8 from './templates/zz-cloud/edh-top-8.json';
import cloudEdhTop9 from './templates/zz-cloud/edh-top-9.json';
import cloudEdhZones1 from './templates/zz-cloud/edh-zones-1.json';
import cloudEdhZones10 from './templates/zz-cloud/edh-zones-10.json';
import cloudEdhZones11 from './templates/zz-cloud/edh-zones-11.json';
import cloudEdhZones12 from './templates/zz-cloud/edh-zones-12.json';
import cloudEdhZones13 from './templates/zz-cloud/edh-zones-13.json';
import cloudEdhZones14 from './templates/zz-cloud/edh-zones-14.json';
import cloudEdhZones15 from './templates/zz-cloud/edh-zones-15.json';
import cloudEdhZones16 from './templates/zz-cloud/edh-zones-16.json';
import cloudEdhZones17 from './templates/zz-cloud/edh-zones-17.json';
import cloudEdhZones21 from './templates/zz-cloud/edh-zones-21.json';
import cloudEdhZones18 from './templates/zz-cloud/edh-zones-18.json';
import cloudEdhZones19 from './templates/zz-cloud/edh-zones-19.json';
import cloudEdhZones2 from './templates/zz-cloud/edh-zones-2.json';
import cloudEdhZones22 from './templates/zz-cloud/edh-zones-22.json';
import cloudEdhZones24 from './templates/zz-cloud/edh-zones-24.json';
import cloudEdhZones26 from './templates/zz-cloud/edh-zones-26.json';
import cloudEdhZones20 from './templates/zz-cloud/edh-zones-20.json';
import cloudEdhZones25 from './templates/zz-cloud/edh-zones-25.json';
import cloudEdhZones27 from './templates/zz-cloud/edh-zones-27.json';
import cloudEdhZones3 from './templates/zz-cloud/edh-zones-3.json';
import cloudEdhZones4 from './templates/zz-cloud/edh-zones-4.json';
import cloudEdhZones5 from './templates/zz-cloud/edh-zones-5.json';
import cloudEdhZones6 from './templates/zz-cloud/edh-zones-6.json';
import cloudEdhZones7 from './templates/zz-cloud/edh-zones-7.json';
import cloudEdhZones8 from './templates/zz-cloud/edh-zones-8.json';
import cloudEdhZones9 from './templates/zz-cloud/edh-zones-9.json';
import cloudP2ZoneMoves2 from './templates/zz-cloud/p2-zone-moves-2.json';
import cloudTrek13 from './templates/zz-cloud/trek-13.json';
import cloudTrek14 from './templates/zz-cloud/trek-14.json';
import cloudTrek16 from './templates/zz-cloud/trek-16.json';
import cloudTrek17 from './templates/zz-cloud/trek-17.json';
import cloudTrek18 from './templates/zz-cloud/trek-18.json';
import cloudTrek19 from './templates/zz-cloud/trek-19.json';
import cloudTrek22 from './templates/zz-cloud/trek-22.json'; // trek-22
import cloudTrek23 from './templates/zz-cloud/trek-23.json'; // trek-23
import cloudEdhNext119 from './templates/zz-cloud/edh-next-119.json'; // edh-next-119
import cloudEdhNext120 from './templates/zz-cloud/edh-next-120.json'; // edh-next-120
import cloudEdhNext122 from './templates/zz-cloud/edh-next-122.json'; // edh-next-122
import cloudEdhNext123 from './templates/zz-cloud/edh-next-123.json';
import cloudEdhNext124 from './templates/zz-cloud/edh-next-124.json';
import cloudEdhNext125 from './templates/zz-cloud/edh-next-125.json'; // edh-next-125
import cloudEdhNext127 from './templates/zz-cloud/edh-next-127.json'; // edh-next-127
import cloudEdhNext129 from './templates/zz-cloud/edh-next-129.json'; // edh-next-129
import cloudEdhNext130 from './templates/zz-cloud/edh-next-130.json'; // edh-next-130
import cloudEdhNext132 from './templates/zz-cloud/edh-next-132.json'; // edh-next-132
import cloudEdhNext133 from './templates/zz-cloud/edh-next-133.json'; // edh-next-133
import cloudEdhNext134 from './templates/zz-cloud/edh-next-134.json'; // edh-next-134
import cloudEdhNext135 from './templates/zz-cloud/edh-next-135.json'; // edh-next-135
import cloudEdhNext136 from './templates/zz-cloud/edh-next-136.json'; // edh-next-136
import cloudEdhNext137 from './templates/zz-cloud/edh-next-137.json';
import cloudEdhNext138 from './templates/zz-cloud/edh-next-138.json'; // edh-next-138
import cloudEdhNext139 from './templates/zz-cloud/edh-next-139.json'; // edh-next-139
import cloudEdhNext140 from './templates/zz-cloud/edh-next-140.json'; // edh-next-140
import cloudEdhNext141 from './templates/zz-cloud/edh-next-141.json'; // edh-next-141
import cloudEdhNext142 from './templates/zz-cloud/edh-next-142.json'; // edh-next-142
import cloudEdhNext143 from './templates/zz-cloud/edh-next-143.json'; // edh-next-143
import cloudEdhNext144 from './templates/zz-cloud/edh-next-144.json'; // edh-next-144
import cloudEdhNext145 from './templates/zz-cloud/edh-next-145.json'; // edh-next-145
import cloudEdhNext146 from './templates/zz-cloud/edh-next-146.json'; // edh-next-146
import cloudEdhNext147 from './templates/zz-cloud/edh-next-147.json'; // edh-next-147
import cloudEdhE118 from './templates/zz-cloud/edh-e-118.json'; // edh-e-118 (Commander group E, mixed list; code edhe118)
import cloudEdhE113 from './templates/zz-cloud/edh-e-113.json'; // edh-e-113
import cloudEdhE119 from './templates/zz-cloud/edh-e-119.json'; // edh-e-119 (Commander group E; code edhe119)
import cloudEdhE12 from './templates/zz-cloud/edh-e-12.json'; // edh-e-12
import cloudEdhE121 from './templates/zz-cloud/edh-e-121.json'; // edh-e-121
import cloudEdhE123 from './templates/zz-cloud/edh-e-123.json'; // edh-e-123
import cloudEdhE124 from './templates/zz-cloud/edh-e-124.json'; // edh-e-124 (Commander group E; code edhe124)
import cloudEdhE126 from './templates/zz-cloud/edh-e-126.json'; // edh-e-126
import cloudEdhE13 from './templates/zz-cloud/edh-e-13.json'; // edh-e-13
import cloudEdhE120 from './templates/zz-cloud/edh-e-120.json'; // edh-e-120 (Commander group E, unclaimed 83/84/85)
import cloudEdhE130 from './templates/zz-cloud/edh-e-130.json'; // edh-e-130
import cloudEdhE135 from './templates/zz-cloud/edh-e-135.json'; // edh-e-135
import cloudEdhE137 from './templates/zz-cloud/edh-e-137.json'; // edh-e-137 (Commander group E; code edhe137)
import cloudEdhE139 from './templates/zz-cloud/edh-e-139.json'; // edh-e-139 (Commander group E, round edh-e-139; code edhe139)
import cloudEdhE14 from './templates/zz-cloud/edh-e-14.json'; // edh-e-14
import cloudEdhE140 from './templates/zz-cloud/edh-e-140.json'; // edh-e-140 (Commander group E, unclaimed cards of edh-e-123/133/134; code edhe140)
import cloudEdhE141 from './templates/zz-cloud/edh-e-141.json'; // edh-e-141 (Commander group E; code edhe141)
import cloudEdhE143 from './templates/zz-cloud/edh-e-143.json'; // edh-e-143 (Commander group E; code edhe143)
import cloudEdhE144 from './templates/zz-cloud/edh-e-144.json'; // edh-e-144
import cloudEdhE149 from './templates/zz-cloud/edh-e-149.json'; // edh-e-149 (Commander group E; code edhe149)
import cloudEdhE145 from './templates/zz-cloud/edh-e-145.json'; // edh-e-145 (Commander group E, round edh-e-145; code edhe145)
import cloudEdhE147 from './templates/zz-cloud/edh-e-147.json'; // edh-e-147 (Commander group E; code edhe147)
import cloudEdhE148 from './templates/zz-cloud/edh-e-148.json'; // edh-e-148 (Commander group E, round edh-e-148; code edhe148)
import cloudEdhE151 from './templates/zz-cloud/edh-e-151.json'; // edh-e-151 (Commander group E, round edh-e-151; code edhe151)
import cloudEdhE155 from './templates/zz-cloud/edh-e-155.json'; // edh-e-155 (Commander group E, round edh-e-155; code edhe155)
import cloudEdhE16 from './templates/zz-cloud/edh-e-16.json'; // edh-e-16
import cloudEdhE18 from './templates/zz-cloud/edh-e-18.json'; // edh-e-18 (Commander group E, group replace-prevent; code edhe18)
import cloudEdhE131 from './templates/zz-cloud/edh-e-131.json'; // edh-e-131 (Commander group E, round edh-e-131; code edhe131)
import cloudEdhE94 from './templates/zz-cloud/edh-e-94.json'; // edh-e-94 (Commander group E, round edh-e-94; code edhe94)
import cloudEdhE134 from './templates/zz-cloud/edh-e-134.json'; // edh-e-134 (Commander group E, round edh-e-134; code edhe134)
import cloudEdhE138 from './templates/zz-cloud/edh-e-138.json'; // edh-e-138 (Commander group E, round edh-e-138; code edhe138)
import cloudEdhE19 from './templates/zz-cloud/edh-e-19.json';
import cloudEdhE102 from './templates/zz-cloud/edh-e-102.json'; // edh-e-102 (Commander group E, damage shields; code edhe102)
import cloudEdhE20 from './templates/zz-cloud/edh-e-20.json'; // edh-e-20 (Commander group E, group combat)
import cloudEdhE21 from './templates/zz-cloud/edh-e-21.json'; // edh-e-21 (Commander group E, group mana)
import cloudEdhE22 from './templates/zz-cloud/edh-e-22.json'; // edh-e-22 (Commander group E, type-change group)
import cloudEdhE23 from './templates/zz-cloud/edh-e-23.json'; // edh-e-23 (Commander group E, group attach; code edhe23)
import cloudEdhE66 from './templates/zz-cloud/edh-e-66.json'; // edh-e-66 (Commander group E, groups library; tokens; counters; code edhe66)
import cloudEdhE24 from './templates/zz-cloud/edh-e-24.json'; // edh-e-24
import cloudEdhE125 from './templates/zz-cloud/edh-e-125.json'; // edh-e-125 (Commander group E; code edhe125)
import cloudEdhE25 from './templates/zz-cloud/edh-e-25.json'; // edh-e-25
import cloudEdhE26 from './templates/zz-cloud/edh-e-26.json'; // edh-e-26 (Commander group E, hand and draw wordings)
import cloudEdhE28 from './templates/zz-cloud/edh-e-28.json'; // edhe28
import cloudEdhE29 from './templates/zz-cloud/edh-e-29.json'; // edh-e-29 (Commander group E, rest 1/2)
import cloudEdhE60 from './templates/zz-cloud/edh-e-60.json'; // edh-e-60 (Commander group E, rest 2/3; code edhe60)
import cloudEdhE3 from './templates/zz-cloud/edh-e-3.json'; // edh-e-3
import cloudEdhE30 from './templates/zz-cloud/edh-e-30.json'; // edh-e-30
import cloudEdhE32 from './templates/zz-cloud/edh-e-32.json'; // edh-e-32
import cloudEdhE33 from './templates/zz-cloud/edh-e-33.json'; // edh-e-33 (Commander group E, group control; code edhe33)
import cloudEdhE34 from './templates/zz-cloud/edh-e-34.json'; // edh-e-34
import cloudEdhE35 from './templates/zz-cloud/edh-e-35.json'; // edh-e-35 (group E, group vote-secret)
import cloudEdhE36 from './templates/zz-cloud/edh-e-36.json'; // edh-e-36
import cloudEdhE37 from './templates/zz-cloud/edh-e-37.json'; // edh-e-37
import cloudEdhE38 from './templates/zz-cloud/edh-e-38.json'; // edh-e-38
import cloudEdhE39 from './templates/zz-cloud/edh-e-39.json'; // edh-e-39
import cloudEdhE4 from './templates/zz-cloud/edh-e-4.json'; // edh-e-4
import cloudEdhE40 from './templates/zz-cloud/edh-e-40.json'; // edh-e-40
import cloudEdhE41 from './templates/zz-cloud/edh-e-41.json'; // edh-e-41
import cloudEdhE63 from './templates/zz-cloud/edh-e-63.json'; // edh-e-63
import cloudEdhE42 from './templates/zz-cloud/edh-e-42.json'; // edh-e-42
import cloudEdhE43 from './templates/zz-cloud/edh-e-43.json'; // edh-e-43
import cloudEdhE44 from './templates/zz-cloud/edh-e-44.json'; // edh-e-44
import cloudEdhE45 from './templates/zz-cloud/edh-e-45.json'; // edh-e-45
import cloudEdhE46 from './templates/zz-cloud/edh-e-46.json'; // edh-e-46
import cloudEdhE47 from './templates/zz-cloud/edh-e-47.json'; // edh-e-47
import cloudEdhE48 from './templates/zz-cloud/edh-e-48.json'; // edh-e-48
import cloudEdhE49 from './templates/zz-cloud/edh-e-49.json'; // edh-e-49
import cloudEdhE71 from './templates/zz-cloud/edh-e-71.json'; // edh-e-71
import cloudEdhE5 from './templates/zz-cloud/edh-e-5.json'; // edh-e-5
import cloudEdhE51 from './templates/zz-cloud/edh-e-51.json'; // edh-e-51
import cloudEdhE52 from './templates/zz-cloud/edh-e-52.json'; // edh-e-52 (Commander group E, type-change second batch)
import cloudEdhE53 from './templates/zz-cloud/edh-e-53.json'; // edh-e-53
import cloudEdhE54 from './templates/zz-cloud/edh-e-54.json'; // edh-e-54 (Commander group E, players-life second batch; code edhe54)
import cloudEdhE55 from './templates/zz-cloud/edh-e-55.json'; // edh-e-55
import cloudEdhE56 from './templates/zz-cloud/edh-e-56.json'; // edh-e-56
import cloudEdhE57 from './templates/zz-cloud/edh-e-57.json'; // edh-e-57
import cloudEdhE58 from './templates/zz-cloud/edh-e-58.json'; // edh-e-58 (Commander group E, second batch, group enters-leaves; code edhe58)
import cloudEdhE59 from './templates/zz-cloud/edh-e-59.json'; // edh-e-59
import cloudEdhE62 from './templates/zz-cloud/edh-e-62.json'; // edh-e-62
import cloudEdhE64 from './templates/zz-cloud/edh-e-64.json'; // edh-e-64
import cloudEdhE6 from './templates/zz-cloud/edh-e-6.json'; // edh-e-6
import cloudEdhE61 from './templates/zz-cloud/edh-e-61.json'; // edh-e-61
import cloudEdhE68 from './templates/zz-cloud/edh-e-68.json'; // edh-e-68 (Commander group E, groups counters/cost/replace-prevent/combat; code edhe68)
import cloudEdhE69 from './templates/zz-cloud/edh-e-69.json'; // edh-e-69
import cloudEdhE70 from './templates/zz-cloud/edh-e-70.json'; // edh-e-70 (Commander group E, Auras; code edhe70)
import cloudEdhE73 from './templates/zz-cloud/edh-e-73.json'; // edh-e-73
import cloudEdhE76 from './templates/zz-cloud/edh-e-76.json'; // edh-e-76 (group E, less common paper cards; code edhe76)
import cloudEdhE86 from './templates/zz-cloud/edh-e-86.json';
import cloudEdhE72 from './templates/zz-cloud/edh-e-72.json'; // edh-e-72
import cloudEdhE8 from './templates/zz-cloud/edh-e-8.json'; // edh-e-8
import cloudEdhE88 from './templates/zz-cloud/edh-e-88.json'; // edh-e-88
import cloudEdhE67 from './templates/zz-cloud/edh-e-67.json'; // edh-e-67
import cloudEdhE82 from './templates/zz-cloud/edh-e-82.json'; // edh-e-82
import cloudEdhE83 from './templates/zz-cloud/edh-e-83.json'; // edh-e-83
import cloudEdhE85 from './templates/zz-cloud/edh-e-85.json'; // edh-e-85
import cloudEdhE87 from './templates/zz-cloud/edh-e-87.json'; // edh-e-87
import cloudEdhE9 from './templates/zz-cloud/edh-e-9.json'; // edh-e-9 (Commander group E, library 1/3)
import cloudEdhE91 from './templates/zz-cloud/edh-e-91.json'; // edh-e-91 (Commander group E, players-life third pass)
import cloudEdhE99 from './templates/zz-cloud/edh-e-99.json'; // edh-e-99
import cloudEdhF64 from './templates/zz-cloud/edh-f-64.json'; // edh-f-64
import cloudEdhF4 from './templates/zz-cloud/edh-f-4.json'; // edh-f-4
import cloudEdhE65 from './templates/zz-cloud/edh-e-65.json'; // edh-e-65 (Commander group E, graveyard/library; code edhe65)
import cloudEdhE116 from './templates/zz-cloud/edh-e-116.json'; // edh-e-116
import cloudEdhE74 from './templates/zz-cloud/edh-e-74.json'; // edh-e-74 (Commander group E, unranked pool)
import cloudEdhE122 from './templates/zz-cloud/edh-e-122.json'; // edh-e-122 (Commander group E, concepts; code edhe122)
import cloudEdhE128 from './templates/zz-cloud/edh-e-128.json'; // edh-e-128 (Commander group E, unclaimed cards of lists 108/111/113)
import cloudEdhE129 from './templates/zz-cloud/edh-e-129.json'; // edh-e-129 (Commander group E, clash results, Oath family; code edhe129)
import cloudEdhE152 from './templates/zz-cloud/edh-e-152.json'; // edh-e-152 (Commander group E, round edh-e-152; code edhe152)
import cloudEdhE153 from './templates/zz-cloud/edh-e-153.json'; // edh-e-153 (Commander group E; code edhe153)
import cloudEdhE154 from './templates/zz-cloud/edh-e-154.json'; // edh-e-154 (Commander group E, round edh-e-154; code edhe154)
import cloudEdhE156 from './templates/zz-cloud/edh-e-156.json'; // edh-e-156 (Commander group E, round edh-e-156; code edhe156)
import cloudEdhE157 from './templates/zz-cloud/edh-e-157.json'; // edh-e-157 (Commander group E, round edh-e-157; code edhe157)
import cloudEdhE158 from './templates/zz-cloud/edh-e-158.json'; // edh-e-158 (Commander group E, round edh-e-158; code edhe158)
import cloudEdhE75 from './templates/zz-cloud/edh-e-75.json'; // edh-e-75 (Commander group E, less common paper cards; code edhe75)
import cloudEdhE90 from './templates/zz-cloud/edh-e-90.json'; // edh-e-90
import cloudEdhE92 from './templates/zz-cloud/edh-e-92.json'; // edh-e-92 (Commander group E, leftovers of edh-e-57 and -59; code edhe92)
import cloudEdhE93 from './templates/zz-cloud/edh-e-93.json'; // edh-e-93
import cloudEdhE95 from './templates/zz-cloud/edh-e-95.json'; // edh-e-95 (Commander group E, rest of lists 74-76; code edhe95)
import cloudEdhE96 from './templates/zz-cloud/edh-e-96.json'; // edh-e-96 (Commander group E, counters/replace leftovers; code edhe96)
import cloudEdhE97 from './templates/zz-cloud/edh-e-97.json'; // edh-e-97 (Commander group E, rest leftovers of lists 82 and 84)
import cloudEdhE98 from './templates/zz-cloud/edh-e-98.json'; // edh-e-98 (Commander group E, leftovers of lists 86-88)
import cloudEdhF1 from './templates/zz-cloud/edh-f-1.json'; // edh-f-1 (Commander group F, round edh-f-1; code edhf1)
import cloudEdhF10 from './templates/zz-cloud/edh-f-10.json'; // edh-f-10 (Commander group F, list edh-f-5, second round)
import cloudEdhF11 from './templates/zz-cloud/edh-f-11.json'; // edh-f-11 (Commander group F, round edh-f-11; code edhf11)
import cloudEdhF12 from './templates/zz-cloud/edh-f-12.json'; // edh-f-12 (Commander group F; code edhf12)
import cloudEdhF13 from './templates/zz-cloud/edh-f-13.json'; // edh-f-13 (Commander group F; code edhf13)
import cloudEdhF15 from './templates/zz-cloud/edh-f-15.json'; // edh-f-15 (Commander group F, list edh-f-5, third round)
import cloudEdhF16 from './templates/zz-cloud/edh-f-16.json'; // edh-f-16 (Commander group F, round edh-f-16; code edhf16)
import cloudEdhF17 from './templates/zz-cloud/edh-f-17.json'; // edh-f-17 (Commander group F; code edhf17)
import cloudEdhF19 from './templates/zz-cloud/edh-f-19.json'; // edh-f-19
import cloudEdhF2 from './templates/zz-cloud/edh-f-2.json'; // edh-f-2 (Commander group F; code edhf2)
import cloudEdhF20 from './templates/zz-cloud/edh-f-20.json'; // edh-f-20 (Commander group F, list edh-f-5, fourth round)
import cloudEdhF21 from './templates/zz-cloud/edh-f-21.json'; // edh-f-21 (Commander group F, round edh-f-21; code edhf21)
import cloudEdhF22 from './templates/zz-cloud/edh-f-22.json'; // edh-f-22 (Commander group F; code edhf22)
import cloudEdhF25 from './templates/zz-cloud/edh-f-25.json'; // edh-f-25 (Commander group F, list edh-f-5, fifth round)
import cloudEdhF26 from './templates/zz-cloud/edh-f-26.json'; // edh-f-26 (Commander group F, round edh-f-26; code edhf26)
import cloudEdhF27 from './templates/zz-cloud/edh-f-27.json'; // edh-f-27 (Commander group F; code edhf27)
import cloudEdhF28 from './templates/zz-cloud/edh-f-28.json'; // edh-f-28 (Commander group F; code edhf28)
import cloudEdhF3 from './templates/zz-cloud/edh-f-3.json'; // edh-f-3 (Commander group F; code edhf3)
import cloudEdhF30 from './templates/zz-cloud/edh-f-30.json'; // edh-f-30 (Commander group F, list edh-f-5, sixth round)
import cloudEdhF31 from './templates/zz-cloud/edh-f-31.json'; // edh-f-31 (Commander group F, round edh-f-31; code edhf31)
import cloudEdhF32 from './templates/zz-cloud/edh-f-32.json'; // edh-f-32 (Commander group F; code edhf32)
import cloudEdhF33 from './templates/zz-cloud/edh-f-33.json'; // edh-f-33 (Commander group F; code edhf33)
import cloudEdhF35 from './templates/zz-cloud/edh-f-35.json'; // edh-f-35 (Commander group F, list edh-f-5, seventh round)
import cloudEdhF36 from './templates/zz-cloud/edh-f-36.json'; // edh-f-36 (Commander group F, round edh-f-36; code edhf36)
import cloudEdhF38 from './templates/zz-cloud/edh-f-38.json'; // edh-f-38 (Commander group F; code edhf38)
import cloudEdhF39 from './templates/zz-cloud/edh-f-39.json'; // edh-f-39
import cloudEdhF40 from './templates/zz-cloud/edh-f-40.json'; // edh-f-40 (Commander group F, list edh-f-5, eighth round)
import cloudEdhF41 from './templates/zz-cloud/edh-f-41.json'; // edh-f-41 (Commander group F, round edh-f-41; code edhf41)
import cloudEdhF45 from './templates/zz-cloud/edh-f-45.json'; // edh-f-45 (Commander group F, list edh-f-5, ninth round)
import cloudEdhF46 from './templates/zz-cloud/edh-f-46.json'; // edh-f-46 (Commander group F, round edh-f-46; code edhf46)
import cloudEdhF49 from './templates/zz-cloud/edh-f-49.json'; // edh-f-49
import cloudEdhF5 from './templates/zz-cloud/edh-f-5.json'; // edh-f-5 (Commander group F, list edh-f-5)
import cloudEdhF51 from './templates/zz-cloud/edh-f-51.json'; // edh-f-51 (Commander group F, round edh-f-51; code edhf51)
import cloudEdhF54 from './templates/zz-cloud/edh-f-54.json'; // edh-f-54
import cloudEdhF59 from './templates/zz-cloud/edh-f-59.json'; // edh-f-59
import cloudEdhF6 from './templates/zz-cloud/edh-f-6.json'; // edh-f-6 (Commander group F, round edh-f-6; code edhf6)
import cloudEdhF7 from './templates/zz-cloud/edh-f-7.json'; // edh-f-7 (Commander group F; code edhf7)
import cloudEdhF8 from './templates/zz-cloud/edh-f-8.json'; // edh-f-8 (Commander group F; code edhf8)
import cloudEdhF9 from './templates/zz-cloud/edh-f-9.json'; // edh-f-9
import cloudEdhG11 from './templates/zz-cloud/edh-g-11.json'; // edh-g-11 (Commander group B/D, round edh-g-11; code edhg11)
import cloudEdhG13 from './templates/zz-cloud/edh-g-13.json'; // edh-g-13 (Commander group B/D, part 13; code edhg13)
import cloudEdhG2 from './templates/zz-cloud/edh-g-2.json'; // edh-g-2
import cloudEdhG5 from './templates/zz-cloud/edh-g-5.json'; // edh-g-5 (Commander group B/D, part 5; code edhg5)
import cloudEdhG9 from './templates/zz-cloud/edh-g-9.json'; // edh-g-9 (Commander group B/D, round edh-g-9; code edhg9)
import cloudEdhH1 from './templates/zz-cloud/edh-h-1.json'; // edh-h-1 (Commander group F, round edh-h-1; code edhh1)
import cloudEdhH10 from './templates/zz-cloud/edh-h-10.json'; // edh-h-10 (Commander group F, third wave; code edhh10)
import cloudEdhH11 from './templates/zz-cloud/edh-h-11.json'; // edh-h-11 (Commander group F, third wave; code edhh11)
import cloudEdhH12 from './templates/zz-cloud/edh-h-12.json'; // edh-h-12 (Commander group F, third wave; code edhh12)
import cloudEdhH13 from './templates/zz-cloud/edh-h-13.json'; // edh-h-13 (Commander group F, round edh-h-13; code edhh13)
import cloudEdhH14 from './templates/zz-cloud/edh-h-14.json'; // edh-h-14 (Commander group F, round edh-h-14; code edhh14)
import cloudEdhH15 from './templates/zz-cloud/edh-h-15.json'; // edh-h-15 (Commander group F, list edh-h-15; code edhh15)
import cloudEdhH16 from './templates/zz-cloud/edh-h-16.json'; // edh-h-16 (Commander group F, third wave, part 16; code edhh16)
import cloudEdhH17 from './templates/zz-cloud/edh-h-17.json'; // edh-h-17 (Commander group F, round edh-h-17; code edhh17)
import cloudEdhH18 from './templates/zz-cloud/edh-h-18.json'; // edh-h-18 (Commander group F, part 18; code edhh18)
import cloudEdhH19 from './templates/zz-cloud/edh-h-19.json'; // edh-h-19 (Commander group F, round edh-h-19; code edhh19)
import cloudEdhH2 from './templates/zz-cloud/edh-h-2.json'; // edh-h-2 (Commander group F; code edhh2)
import cloudEdhH20 from './templates/zz-cloud/edh-h-20.json'; // edh-h-20 (Commander group F, third wave, part 20; code edhh20)
import cloudEdhH21 from './templates/zz-cloud/edh-h-21.json'; // edh-h-21 (Commander group F, round edh-h-21; code edhh21)
import cloudEdhH23 from './templates/zz-cloud/edh-h-23.json'; // edh-h-23 (Commander group F, third wave; code edhh23)
import cloudEdhH24 from './templates/zz-cloud/edh-h-24.json'; // edh-h-24 (Commander group F, part 4 of the edh-h wave, second round; code edhh24)
import cloudEdhH25 from './templates/zz-cloud/edh-h-25.json'; // edh-h-25 (Commander group F, third wave; code edhh25)
import cloudEdhH26 from './templates/zz-cloud/edh-h-26.json'; // edh-h-26 (Commander group F, round edh-h-26; code edhh26)
import cloudEdhH27 from './templates/zz-cloud/edh-h-27.json'; // edh-h-27 (Commander group F, round edh-h-27; code edhh27)
import cloudEdhH28 from './templates/zz-cloud/edh-h-28.json'; // edh-h-28 (Commander group F, round edh-h-28; code edhh28)
import cloudEdhH29 from './templates/zz-cloud/edh-h-29.json'; // edh-h-29 (Commander group F, third wave; code edhh29)
import cloudEdhH3 from './templates/zz-cloud/edh-h-3.json'; // edh-h-3 (Commander group F, third wave; code edhh3)
import cloudEdhH30 from './templates/zz-cloud/edh-h-30.json'; // edh-h-30 (Commander group F, third wave; code edhh30)
import cloudEdhH31 from './templates/zz-cloud/edh-h-31.json'; // edh-h-31 (Commander group F, third wave; code edhh31)
import cloudEdhH33 from './templates/zz-cloud/edh-h-33.json'; // edh-h-33 (Commander group F, round edh-h-33; code edhh33)
import cloudEdhH34 from './templates/zz-cloud/edh-h-34.json'; // edh-h-34 (Commander group F, round edh-h-34; code edhh34)
import cloudEdhH35 from './templates/zz-cloud/edh-h-35.json'; // edh-h-35 (Commander group F, list edh-h-15, second round; code edhh35)
import cloudEdhH36 from './templates/zz-cloud/edh-h-36.json'; // edh-h-36 (Commander group F, third wave, part 16, second round; code edhh36)
import cloudEdhH37 from './templates/zz-cloud/edh-h-37.json'; // edh-h-37 (Commander group F, round edh-h-37; code edhh37)
import cloudEdhH38 from './templates/zz-cloud/edh-h-38.json'; // edh-h-38 (Commander group F, part 18, second round; code edhh38)
import cloudEdhH39 from './templates/zz-cloud/edh-h-39.json'; // edh-h-39 (Commander group F, round edh-h-39; code edhh39)
import cloudEdhH4 from './templates/zz-cloud/edh-h-4.json'; // edh-h-4 (Commander group F, part 4 of the edh-h wave; code edhh4)
import cloudEdhH40 from './templates/zz-cloud/edh-h-40.json'; // edh-h-40 (Commander group F, third wave, part 20, second round; code edhh40)
import cloudEdhH43 from './templates/zz-cloud/edh-h-43.json'; // edh-h-43 (Commander group F, third wave; code edhh43)
import cloudEdhH45 from './templates/zz-cloud/edh-h-45.json'; // edh-h-45 (Commander group F, third wave; code edhh45)
import cloudEdhH49 from './templates/zz-cloud/edh-h-49.json'; // edh-h-49 (Commander group F, third wave; code edhh49)
import cloudEdhH5 from './templates/zz-cloud/edh-h-5.json'; // edh-h-5 (Commander group F, third wave; code edhh5)
import cloudEdhH54 from './templates/zz-cloud/edh-h-54.json'; // edh-h-54 (Commander group F, round edh-h-54; code edhh54)
import cloudEdhH57 from './templates/zz-cloud/edh-h-57.json'; // edh-h-57 (Commander group F, round edh-h-57; code edhh57)
import cloudEdhH6 from './templates/zz-cloud/edh-h-6.json'; // edh-h-6 (Commander group F, round edh-h-6; code edhh6)
import cloudEdhH60 from './templates/zz-cloud/edh-h-60.json'; // edh-h-60 (Commander group F, third wave, part 20, third round; code edhh60)
import cloudEdhH65 from './templates/zz-cloud/edh-h-65.json'; // edh-h-65 (Commander group F, third wave; code edhh65)
import cloudEdhH68 from './templates/zz-cloud/edh-h-68.json'; // edh-h-68 (Commander group F, round edh-h-68; code edhh68)
import cloudEdhH69 from './templates/zz-cloud/edh-h-69.json'; // edh-h-69 (Commander group F, third wave; code edhh69)
import cloudEdhH7 from './templates/zz-cloud/edh-h-7.json'; // edh-h-7 (Commander group F, round edh-h-7; code edhh7)
import cloudEdhH71 from './templates/zz-cloud/edh-h-71.json'; // edh-h-71 (Commander group F, third wave; code edhh71)
import cloudEdhH74 from './templates/zz-cloud/edh-h-74.json'; // edh-h-74 (Commander group F, round edh-h-74; code edhh74)
import cloudEdhH77 from './templates/zz-cloud/edh-h-77.json'; // edh-h-77 (Commander group F, round edh-h-77; code edhh77)
import cloudEdhH8 from './templates/zz-cloud/edh-h-8.json'; // edh-h-8 (Commander group F, round edh-h-8; code edhh8)
import cloudEdhH85 from './templates/zz-cloud/edh-h-85.json'; // edh-h-85 (Commander group F, third wave; code edhh85)
import cloudEdhH9 from './templates/zz-cloud/edh-h-9.json'; // edh-h-9 (Commander group F, third wave; code edhh9)
import cloudEdhH97 from './templates/zz-cloud/edh-h-97.json'; // edh-h-97 (Commander group F, round edh-h-97; code edhh97)
import cloudEdhJ1 from './templates/zz-cloud/edh-j-1.json';
import cloudEdhJ101 from './templates/zz-cloud/edh-j-101.json'; // edh-j-101 (Commander group B/D, code edhj101)
import cloudEdhJ102 from './templates/zz-cloud/edh-j-102.json'; // edh-j-102 (code edhj102)
import cloudEdhJ103 from './templates/zz-cloud/edh-j-103.json'; // edh-j-103 (code edhj103)
import cloudEdhJ104 from './templates/zz-cloud/edh-j-104.json'; // edh-j-104
import cloudEdhJ106 from './templates/zz-cloud/edh-j-106.json'; // edh-j-106 (Commander worker 106; code edhj106)
import cloudEdhJ11 from './templates/zz-cloud/edh-j-11.json'; // edh-j-11
import cloudEdhJ177 from './templates/zz-cloud/edh-j-177.json'; // edh-j-177 (code edhj177)
import cloudEdhJ114 from './templates/zz-cloud/edh-j-114.json'; // edh-j-114
import cloudEdhJ12 from './templates/zz-cloud/edh-j-12.json'; // edh-j-12 (Commander lane edh-j, round edh-j-12; code edhj12)
import cloudEdhJ105 from './templates/zz-cloud/edh-j-105.json'; // edh-j-105 (Commander round; code edhj105)
import cloudEdhJ107 from './templates/zz-cloud/edh-j-107.json'; // edh-j-107 (code edhj107)
import cloudEdhJ108 from './templates/zz-cloud/edh-j-108.json'; // edh-j-108 (code edhj108)
import cloudEdhJ424 from './templates/zz-cloud/edh-j-424.json'; // edh-j-424 (code edhj424)
import cloudEdhJ109 from './templates/zz-cloud/edh-j-109.json'; // edh-j-109 (Commander worker 109; code edhj109)
import cloudEdhJ110 from './templates/zz-cloud/edh-j-110.json'; // edh-j-110 (code edhj110)
import cloudEdhJ112 from './templates/zz-cloud/edh-j-112.json'; // edh-j-112
import cloudEdhJ115 from './templates/zz-cloud/edh-j-115.json'; // edh-j-115 (code edhj115)
import cloudEdhJ116 from './templates/zz-cloud/edh-j-116.json'; // edh-j-116
import cloudEdhJ117 from './templates/zz-cloud/edh-j-117.json'; // edh-j-117
import cloudEdhJ118 from './templates/zz-cloud/edh-j-118.json'; // edh-j-118
import cloudEdhJ13 from './templates/zz-cloud/edh-j-13.json'; // edh-j-13 (Commander group B/D, round edh-j-13; code edhj13)
import cloudEdhJ14 from './templates/zz-cloud/edh-j-14.json'; // edh-j-14 (Commander round edh-j-14; code edhj14)
import cloudEdhJ16 from './templates/zz-cloud/edh-j-16.json'; // edh-j-16 (Commander worker J16; code edhj16)
import cloudEdhJ168 from './templates/zz-cloud/edh-j-168.json'; // edh-j-168 (code edhj168)
import cloudEdhJ161 from './templates/zz-cloud/edh-j-161.json'; // edh-j-161 (code edhj161)
import cloudEdhJ162 from './templates/zz-cloud/edh-j-162.json'; // edh-j-162
import cloudEdhJ163 from './templates/zz-cloud/edh-j-163.json'; // edh-j-163
import cloudEdhJ164 from './templates/zz-cloud/edh-j-164.json'; // edh-j-164
import cloudEdhJ165 from './templates/zz-cloud/edh-j-165.json'; // edh-j-165 (Commander worker 165; code edhj165)
import cloudEdhJ166 from './templates/zz-cloud/edh-j-166.json'; // edh-j-166
import cloudEdhJ169 from './templates/zz-cloud/edh-j-169.json'; // edh-j-169
import cloudEdhJ170 from './templates/zz-cloud/edh-j-170.json'; // edh-j-170 (Commander worker J170; code edhj170)
import cloudEdhJ171 from './templates/zz-cloud/edh-j-171.json'; // edh-j-171
import cloudEdhJ174 from './templates/zz-cloud/edh-j-174.json'; // edh-j-174 (Commander replacement worker 17, round 1; code edhj174)
import cloudEdhJ176 from './templates/zz-cloud/edh-j-176.json'; // edh-j-176 (code edhj176)
import cloudEdhJ178 from './templates/zz-cloud/edh-j-178.json'; // edh-j-178 (code edhj178)
import cloudEdhJ179 from './templates/zz-cloud/edh-j-179.json'; // edh-j-179 (Commander worker 179; code edhj179)
import cloudEdhJ18 from './templates/zz-cloud/edh-j-18.json'; // edh-j-18 (Commander worker 18, round 2026-11-10; code edhj18)
import cloudEdhJ185 from './templates/zz-cloud/edh-j-185.json'; // edh-j-185 (Commander worker 185; code edhj185)
import cloudEdhJ19 from './templates/zz-cloud/edh-j-19.json'; // edh-j-19
import cloudEdhJ20 from './templates/zz-cloud/edh-j-20.json'; // edh-j-20 (code edhj20)
import cloudEdhJ21 from './templates/zz-cloud/edh-j-21.json';
import cloudEdhJ24 from './templates/zz-cloud/edh-j-24.json'; // edh-j-24
import cloudEdhJ28 from './templates/zz-cloud/edh-j-28.json'; // edh-j-28
import cloudEdhJ3 from './templates/zz-cloud/edh-j-3.json'; // edh-j-3
import cloudEdhJ304 from './templates/zz-cloud/edh-j-304.json'; // edh-j-304 (Commander replacement worker, round edh-j-304; code edhj304)
import cloudEdhJ301 from './templates/zz-cloud/edh-j-301.json'; // edh-j-301 (code edhj301)
import cloudEdhJ34 from './templates/zz-cloud/edh-j-34.json'; // edh-j-34 (Commander round edh-j-34; code edhj34)
import cloudEdhJ341 from './templates/zz-cloud/edh-j-341.json'; // edh-j-341 (Commander worker 341; code edhj341)
import cloudEdhJ35 from './templates/zz-cloud/edh-j-35.json'; // edh-j-35
import cloudEdhJ354 from './templates/zz-cloud/edh-j-354.json'; // edh-j-354 (code edhj354)
import cloudEdhJ38 from './templates/zz-cloud/edh-j-38.json'; // edh-j-38 (Commander worker 18, second round; code edhj38)
import cloudEdhJ4 from './templates/zz-cloud/edh-j-4.json'; // edh-j-4 (Commander group B/D, part 4, round edh-j-4; code edhj4)
import cloudEdhJ40 from './templates/zz-cloud/edh-j-40.json'; // edh-j-40 (code edhj40)
import cloudEdhJ410 from './templates/zz-cloud/edh-j-410.json'; // edh-j-410 (code edhj410)
import cloudEdhJ421 from './templates/zz-cloud/edh-j-421.json'; // edh-j-421 (code edhj421)
import cloudEdhJ5 from './templates/zz-cloud/edh-j-5.json'; // edh-j-5
import cloudEdhJ510 from './templates/zz-cloud/edh-j-510.json'; // edh-j-510 (code edhj510)
import cloudEdhJ55 from './templates/zz-cloud/edh-j-55.json'; // edh-j-55
import cloudEdhK22 from './templates/zz-cloud/edh-k-22.json'; // edh-k-22
import cloudEdhK2 from './templates/zz-cloud/edh-k-2.json'; // edh-k-2
import cloudEdhJ601 from './templates/zz-cloud/edh-j-601.json'; // edh-j-601
import cloudEdhJ7 from './templates/zz-cloud/edh-j-7.json'; // edh-j-7
import cloudEdhJ187 from './templates/zz-cloud/edh-j-187.json'; // edh-j-187
import cloudEdhJ302 from './templates/zz-cloud/edh-j-302.json'; // edh-j-302 (Commander replacement worker, first round; code edhj302): tickets and stickers of every kind
import cloudEdhJ303 from './templates/zz-cloud/edh-j-303.json'; // edh-j-303
import cloudEdhJ305 from './templates/zz-cloud/edh-j-305.json'; // edh-j-305 (code edhj305)
import cloudEdhJ309 from './templates/zz-cloud/edh-j-309.json'; // edh-j-309 (code edhj309)
import cloudEdhJ310 from './templates/zz-cloud/edh-j-310.json'; // edh-j-310 (code edhj310)
import cloudEdhJ311 from './templates/zz-cloud/edh-j-311.json'; // edh-j-311
import cloudEdhJ312 from './templates/zz-cloud/edh-j-312.json'; // edh-j-312 (code edhj312)
import cloudEdhJ313 from './templates/zz-cloud/edh-j-313.json'; // edh-j-313 (Commander replacement round of group B/D, code edhj313)
import cloudEdhJ314 from './templates/zz-cloud/edh-j-314.json'; // edh-j-314
import cloudEdhJ315 from './templates/zz-cloud/edh-j-315.json'; // edh-j-315 (code edhj315)
import cloudEdhJ316 from './templates/zz-cloud/edh-j-316.json'; // edh-j-316
import cloudEdhJ317 from './templates/zz-cloud/edh-j-317.json'; // edh-j-317 (code edhj317)
import cloudEdhJ318 from './templates/zz-cloud/edh-j-318.json'; // edh-j-318 (code edhj318)
import cloudEdhJ319 from './templates/zz-cloud/edh-j-319.json'; // edh-j-319 (code edhj319)
import cloudEdhJ320 from './templates/zz-cloud/edh-j-320.json'; // edh-j-320
import cloudEdhJ322 from './templates/zz-cloud/edh-j-322.json'; // edh-j-322 (code edhj322)
import cloudEdhJ323 from './templates/zz-cloud/edh-j-323.json'; // edh-j-323 (code edhj323)
import cloudEdhJ324 from './templates/zz-cloud/edh-j-324.json'; // edh-j-324 (Commander replacement worker 3, round edh-j-324; code edhj324)
import cloudEdhJ326 from './templates/zz-cloud/edh-j-326.json'; // edh-j-326
import cloudEdhJ327 from './templates/zz-cloud/edh-j-327.json'; // edh-j-327 (Commander replacement worker; code edhj327)
import cloudEdhJ328 from './templates/zz-cloud/edh-j-328.json'; // edh-j-328 (code edhj328)
import cloudEdhJ329 from './templates/zz-cloud/edh-j-329.json'; // edh-j-329 (code edhj329)
import cloudEdhJ330 from './templates/zz-cloud/edh-j-330.json'; // edh-j-330
import cloudEdhJ332 from './templates/zz-cloud/edh-j-332.json'; // edh-j-332 (code edhj332)
import cloudEdhJ333 from './templates/zz-cloud/edh-j-333.json'; // edh-j-333 (code edhj333)
import cloudEdhJ334 from './templates/zz-cloud/edh-j-334.json'; // edh-j-334 (code edhj334)
import cloudEdhJ335 from './templates/zz-cloud/edh-j-335.json'; // edh-j-335 (code edhj335)
import cloudEdhJ336 from './templates/zz-cloud/edh-j-336.json'; // edh-j-336 (code edhj336)
import cloudEdhJ337 from './templates/zz-cloud/edh-j-337.json'; // edh-j-337 (Commander replacement round of group B/D, code edhj337)
import cloudEdhJ338 from './templates/zz-cloud/edh-j-338.json'; // edh-j-338 (code edhj338)
import cloudEdhJ342 from './templates/zz-cloud/edh-j-342.json'; // edh-j-342 (code edhj342)
import cloudEdhJ344 from './templates/zz-cloud/edh-j-344.json'; // edh-j-344 (code edhj344)
import cloudEdhJ345 from './templates/zz-cloud/edh-j-345.json'; // edh-j-345 (code edhj345)
import cloudEdhJ346 from './templates/zz-cloud/edh-j-346.json'; // edh-j-346
import cloudEdhJ347 from './templates/zz-cloud/edh-j-347.json'; // edh-j-347 (code edhj347)
import cloudEdhJ348 from './templates/zz-cloud/edh-j-348.json'; // edh-j-348 (code edhj348)
import cloudEdhJ349 from './templates/zz-cloud/edh-j-349.json'; // edh-j-349 (code edhj349)
import cloudEdhJ350 from './templates/zz-cloud/edh-j-350.json'; // edh-j-350 (code edhj350)
import cloudEdhJ379 from './templates/zz-cloud/edh-j-379.json'; // edh-j-379 (code edhj379)
import cloudEdhJ352 from './templates/zz-cloud/edh-j-352.json'; // edh-j-352 (code edhj352)
import cloudEdhJ353 from './templates/zz-cloud/edh-j-353.json'; // edh-j-353
import cloudEdhJ355 from './templates/zz-cloud/edh-j-355.json'; // edh-j-355 (replacement round of group B/D, code edhj355)
import cloudEdhJ356 from './templates/zz-cloud/edh-j-356.json'; // edh-j-356 (Commander replacement worker; code edhj356)
import cloudEdhJ357 from './templates/zz-cloud/edh-j-357.json'; // edh-j-357 (Commander replacement worker, round edh-j-357; code edhj357)
import cloudEdhJ358 from './templates/zz-cloud/edh-j-358.json'; // edh-j-358 (code edhj358)
import cloudEdhJ359 from './templates/zz-cloud/edh-j-359.json'; // edh-j-359 (code edhj359)
import cloudEdhJ360 from './templates/zz-cloud/edh-j-360.json'; // edh-j-360 (code edhj360)
import cloudEdhJ361 from './templates/zz-cloud/edh-j-361.json'; // edh-j-361 (Commander replacement worker 8, code edhj361)
import cloudEdhJ362 from './templates/zz-cloud/edh-j-362.json'; // edh-j-362 (Commander replacement worker; code edhj362)
import cloudEdhJ363 from './templates/zz-cloud/edh-j-363.json'; // edh-j-363 (code edhj363)
import cloudEdhJ364 from './templates/zz-cloud/edh-j-364.json'; // edh-j-364 (code edhj364)
import cloudEdhJ365 from './templates/zz-cloud/edh-j-365.json'; // edh-j-365
import cloudEdhJ366 from './templates/zz-cloud/edh-j-366.json'; // edh-j-366 (code edhj366)
import cloudEdhJ367 from './templates/zz-cloud/edh-j-367.json'; // edh-j-367 (Commander worker J367; code edhj367)
import cloudEdhJ368 from './templates/zz-cloud/edh-j-368.json'; // edh-j-368 (code edhj368)
import cloudEdhJ370 from './templates/zz-cloud/edh-j-370.json'; // edh-j-370 (code edhj370)
import cloudEdhJ371 from './templates/zz-cloud/edh-j-371.json'; // edh-j-371 (Commander replacement worker; code edhj371)
import cloudEdhJ372 from './templates/zz-cloud/edh-j-372.json'; // edh-j-372 (Commander replacement worker; code edhj372)
import cloudEdhJ373 from './templates/zz-cloud/edh-j-373.json'; // edh-j-373 (code edhj373)
import cloudEdhJ375 from './templates/zz-cloud/edh-j-375.json'; // edh-j-375 (Commander replacement worker; code edhj375)
import cloudEdhJ377 from './templates/zz-cloud/edh-j-377.json'; // edh-j-377 (code edhj377)
import cloudEdhJ380 from './templates/zz-cloud/edh-j-380.json'; // edh-j-380 (code edhj380)
import cloudEdhJ381 from './templates/zz-cloud/edh-j-381.json'; // edh-j-381 (code edhj381)
import cloudEdhJ383 from './templates/zz-cloud/edh-j-383.json'; // edh-j-383 (code edhj383)
import cloudEdhJ384 from './templates/zz-cloud/edh-j-384.json'; // edh-j-384 (code edhj384)
import cloudEdhJ385 from './templates/zz-cloud/edh-j-385.json'; // edh-j-385 (code edhj385)
import cloudEdhJ386 from './templates/zz-cloud/edh-j-386.json'; // edh-j-386
import cloudEdhJ387 from './templates/zz-cloud/edh-j-387.json'; // edh-j-387 (Commander replacement worker; code edhj387)
import cloudEdhJ388 from './templates/zz-cloud/edh-j-388.json'; // edh-j-388
import cloudEdhJ389 from './templates/zz-cloud/edh-j-389.json'; // edh-j-389 (Commander replacement worker; code edhj389)
import cloudEdhJ8 from './templates/zz-cloud/edh-j-8.json'; // edh-j-8
import cloudEdhJ9 from './templates/zz-cloud/edh-j-9.json'; // edh-j-9
import cloudEdhK4 from './templates/zz-cloud/edh-k-4.json'; // edh-k-4 (code edhk4)
import cloudEdhK43 from './templates/zz-cloud/edh-k-43.json'; // edh-k-43 (code edhk43)
import cloudEdhK47 from './templates/zz-cloud/edh-k-47.json'; // edh-k-47 (code edhk47)
import cloudEdhK1 from './templates/zz-cloud/edh-k-1.json'; // edh-k-1
import cloudEdhK10 from './templates/zz-cloud/edh-k-10.json'; // edh-k-10
import cloudEdhK1007 from './templates/zz-cloud/edh-k-1007.json'; // edh-k-1007 (Commander group E, worker P6; code edhk1007)
import cloudEdhK1008 from './templates/zz-cloud/edh-k-1008.json'; // edh-k-1008 (code edhk1008)
import cloudEdhK12 from './templates/zz-cloud/edh-k-12.json'; // edh-k-12
import cloudEdhK14 from './templates/zz-cloud/edh-k-14.json'; // edh-k-14 (code edhk14)
import cloudEdhK17 from './templates/zz-cloud/edh-k-17.json'; // edh-k-17
import cloudEdhK18 from './templates/zz-cloud/edh-k-18.json'; // edh-k-18 (Commander group E, worker K=3, third round; code edhk18)
import cloudEdhK24 from './templates/zz-cloud/edh-k-24.json'; // edh-k-24 (code edhk24)
import cloudEdhK29 from './templates/zz-cloud/edh-k-29.json'; // edh-k-29 (code edhk29)
import cloudEdhK30 from './templates/zz-cloud/edh-k-30.json'; // edh-k-30 (code edhk30)
import cloudEdhK33 from './templates/zz-cloud/edh-k-33.json'; // edh-k-33 (code edhk33)
import cloudEdhK7 from './templates/zz-cloud/edh-k-7.json'; // edh-k-7
import cloudEdhK8 from './templates/zz-cloud/edh-k-8.json'; // edh-k-8 (Commander group E, worker K=3, second round; code edhk8)
import cloudEdhK9 from './templates/zz-cloud/edh-k-9.json'; // edh-k-9 (code edhk9)
import cloudEdhM1 from './templates/zz-cloud/edh-m-1.json'; // edh-m-1 (code edhm1)
import cloudEdhJ390 from './templates/zz-cloud/edh-j-390.json'; // edh-j-390 (code edhj390)
import cloudEdhJ392 from './templates/zz-cloud/edh-j-392.json'; // edh-j-392 (code edhj392)
import cloudEdhJ393 from './templates/zz-cloud/edh-j-393.json'; // edh-j-393 (code edhj393)
import cloudEdhJ394 from './templates/zz-cloud/edh-j-394.json'; // edh-j-394 (code edhj394)
import cloudEdhJ395 from './templates/zz-cloud/edh-j-395.json'; // edh-j-395 (code edhj395)
import cloudEdhJ396 from './templates/zz-cloud/edh-j-396.json'; // edh-j-396 (Commander replacement worker 396; code edhj396)
import cloudEdhJ397 from './templates/zz-cloud/edh-j-397.json'; // edh-j-397 (code edhj397)
import cloudEdhJ400 from './templates/zz-cloud/edh-j-400.json'; // edh-j-400 (code edhj400)
import cloudEdhJ401 from './templates/zz-cloud/edh-j-401.json'; // edh-j-401 (code edhj401)
import cloudEdhJ403 from './templates/zz-cloud/edh-j-403.json'; // edh-j-403 (code edhj403)
import cloudEdhJ405 from './templates/zz-cloud/edh-j-405.json'; // edh-j-405 (code edhj405)
import cloudEdhJ406 from './templates/zz-cloud/edh-j-406.json'; // edh-j-406 (code edhj406)
import cloudEdhJ408 from './templates/zz-cloud/edh-j-408.json'; // edh-j-408 (code edhj408)
import cloudEdhJ409 from './templates/zz-cloud/edh-j-409.json'; // edh-j-409 (code edhj409)
import cloudEdhJ411 from './templates/zz-cloud/edh-j-411.json'; // edh-j-411 (code edhj411)
import cloudEdhJ413 from './templates/zz-cloud/edh-j-413.json'; // edh-j-413 (code edhj413)
import cloudEdhJ415 from './templates/zz-cloud/edh-j-415.json'; // edh-j-415 (code edhj415)
import cloudEdhJ416 from './templates/zz-cloud/edh-j-416.json'; // edh-j-416 (replacement worker; code edhj416)
import cloudEdhJ417 from './templates/zz-cloud/edh-j-417.json'; // edh-j-417 (code edhj417)
import cloudEdhJ418 from './templates/zz-cloud/edh-j-418.json'; // edh-j-418 (code edhj418)
import cloudEdhJ420 from './templates/zz-cloud/edh-j-420.json'; // edh-j-420 (code edhj420)
import cloudEdhJ422 from './templates/zz-cloud/edh-j-422.json'; // edh-j-422 (code edhj422)
import cloudEdhJ443 from './templates/zz-cloud/edh-j-443.json'; // edh-j-443 (Commander replacement worker, code edhj443)
import cloudEdhJ501 from './templates/zz-cloud/edh-j-501.json'; // edh-j-501 (code edhj501)
import cloudEdhJ502 from './templates/zz-cloud/edh-j-502.json'; // edh-j-502 (code edhj502)
import cloudEdhJ503 from './templates/zz-cloud/edh-j-503.json'; // edh-j-503 (Commander replacement worker 503; code edhj503)
import cloudEdhJ504 from './templates/zz-cloud/edh-j-504.json'; // edh-j-504 (Commander replacement worker 8, code edhj504)
import cloudEdhJ505 from './templates/zz-cloud/edh-j-505.json'; // edh-j-505 (code edhj505)
import cloudEdhJ506 from './templates/zz-cloud/edh-j-506.json'; // edh-j-506 (code edhj506)
import cloudEdhJ507 from './templates/zz-cloud/edh-j-507.json'; // edh-j-507
import cloudEdhJ508 from './templates/zz-cloud/edh-j-508.json'; // edh-j-508 (Commander replacement worker; code edhj508)
import cloudEdhJ509 from './templates/zz-cloud/edh-j-509.json'; // edh-j-509 (code edhj509)
import cloudEdhJ512 from './templates/zz-cloud/edh-j-512.json'; // edh-j-512 (code edhj512)
import cloudEdhJ513 from './templates/zz-cloud/edh-j-513.json'; // edh-j-513 (code edhj513)
import cloudEdhJ514 from './templates/zz-cloud/edh-j-514.json'; // edh-j-514 (code edhj514)
import cloudEdhJ515 from './templates/zz-cloud/edh-j-515.json'; // edh-j-515 (code edhj515)
import cloudEdhJ516 from './templates/zz-cloud/edh-j-516.json'; // edh-j-516 (code edhj516)
import cloudEdhJ517 from './templates/zz-cloud/edh-j-517.json'; // edh-j-517 (code edhj517)
import cloudEdhJ518 from './templates/zz-cloud/edh-j-518.json'; // edh-j-518 (code edhj518)
import cloudEdhJ519 from './templates/zz-cloud/edh-j-519.json'; // edh-j-519 (code edhj519)
import cloudEdhJ521 from './templates/zz-cloud/edh-j-521.json'; // edh-j-521 (code edhj521)
import cloudEdhJ530 from './templates/zz-cloud/edh-j-530.json'; // edh-j-530 (code edhj530)
import cloudEdhJ602 from './templates/zz-cloud/edh-j-602.json'; // edh-j-602
import cloudEdhJ603 from './templates/zz-cloud/edh-j-603.json'; // edh-j-603 (code edhj603)
import cloudEdhJ605 from './templates/zz-cloud/edh-j-605.json'; // edh-j-605 (code edhj605)
import cloudEdhJ606 from './templates/zz-cloud/edh-j-606.json'; // edh-j-606 (code edhj606)
import cloudEdhJ607 from './templates/zz-cloud/edh-j-607.json'; // edh-j-607 (code edhj607)
import cloudEdhJ608 from './templates/zz-cloud/edh-j-608.json'; // edh-j-608 (code edhj608)
import cloudEdhJ609 from './templates/zz-cloud/edh-j-609.json'; // edh-j-609 (Commander replacement worker 609; code edhj609)
import cloudEdhJ610 from './templates/zz-cloud/edh-j-610.json'; // edh-j-610 (code edhj610)
import cloudEdhJ611 from './templates/zz-cloud/edh-j-611.json'; // edh-j-611 (code edhj611)
import cloudEdhJ612 from './templates/zz-cloud/edh-j-612.json'; // edh-j-612 (code edhj612)
import cloudEdhJ614 from './templates/zz-cloud/edh-j-614.json'; // edh-j-614 (Commander replacement worker, code edhj614)
import cloudEdhJ615 from './templates/zz-cloud/edh-j-615.json'; // edh-j-615 (code edhj615)
import cloudEdhJ616 from './templates/zz-cloud/edh-j-616.json'; // edh-j-616 (code edhj616)
import cloudEdhJ617 from './templates/zz-cloud/edh-j-617.json'; // edh-j-617 (code edhj617)
import cloudEdhJ619 from './templates/zz-cloud/edh-j-619.json'; // edh-j-619 (Commander replacement worker; code edhj619)
import cloudEdhJ620 from './templates/zz-cloud/edh-j-620.json'; // edh-j-620 (code edhj620)
import cloudEdhJ661 from './templates/zz-cloud/edh-j-661.json'; // edh-j-661
import cloudEdhJ662 from './templates/zz-cloud/edh-j-662.json'; // edh-j-662 (code edhj662)
import cloudEdhJ663 from './templates/zz-cloud/edh-j-663.json'; // edh-j-663 (code edhj663)
import cloudEdhJ664 from './templates/zz-cloud/edh-j-664.json'; // edh-j-664
import cloudEdhJ665 from './templates/zz-cloud/edh-j-665.json'; // edh-j-665 (code edhj665)
import cloudEdhJ666 from './templates/zz-cloud/edh-j-666.json'; // edh-j-666
import cloudEdhJ667 from './templates/zz-cloud/edh-j-667.json'; // edh-j-667 (code edhj667)
import cloudEdhJ670 from './templates/zz-cloud/edh-j-670.json'; // edh-j-670 (code edhj670)
import cloudEdhJ671 from './templates/zz-cloud/edh-j-671.json'; // edh-j-671
import cloudEdhJ672 from './templates/zz-cloud/edh-j-672.json'; // edh-j-672 (replacement round of group B/D; code edhj672)
import cloudEdhJ673 from './templates/zz-cloud/edh-j-673.json'; // edh-j-673 (code edhj673)
import cloudEdhJ674 from './templates/zz-cloud/edh-j-674.json'; // edh-j-674 (code edhj674)
import cloudEdhJ675 from './templates/zz-cloud/edh-j-675.json'; // edh-j-675 (code edhj675)
import cloudEdhJ682 from './templates/zz-cloud/edh-j-682.json'; // edh-j-682 (code edhj682)
import cloudEdhJ721 from './templates/zz-cloud/edh-j-721.json'; // edh-j-721 (code edhj721)
import cloudEdhJ722 from './templates/zz-cloud/edh-j-722.json'; // edh-j-722 (code edhj722)
import cloudEdhJ727 from './templates/zz-cloud/edh-j-727.json'; // edh-j-727 (code edhj727): a card exiled with cards named ~ (no draft)
import cloudEdhJ728 from './templates/zz-cloud/edh-j-728.json'; // edh-j-728 (code edhj728)
import cloudEdhJ732 from './templates/zz-cloud/edh-j-732.json'; // edh-j-732 (code edhj732)
import cloudEdhJ734 from './templates/zz-cloud/edh-j-734.json'; // edh-j-734 (code edhj734)
import cloudEdhJ736 from './templates/zz-cloud/edh-j-736.json'; // edh-j-736 (code edhj736)
import cloudEdhJ737 from './templates/zz-cloud/edh-j-737.json'; // edh-j-737 (code edhj737)
import cloudEdhJ738 from './templates/zz-cloud/edh-j-738.json'; // edh-j-738 (code edhj738): sticker sheets, tickets by number
import cloudEdhJ742 from './templates/zz-cloud/edh-j-742.json'; // edh-j-742 (code edhj742)
import cloudEdhJ744 from './templates/zz-cloud/edh-j-744.json'; // edh-j-744 (code edhj744)
import cloudEdhJ753 from './templates/zz-cloud/edh-j-753.json'; // edh-j-753 (code edhj753)
import cloudEdhK1005 from './templates/zz-cloud/edh-k-1005.json'; // edh-k-1005 (code edhk1005)
import cloudEdhJ747 from './templates/zz-cloud/edh-j-747.json'; // edh-j-747 (code edhj747): Cryptic Spires (code edhj666): bare get {TK}, three tickets, "you may A or B"
import cloudEdhJ752 from './templates/zz-cloud/edh-j-752.json'; // edh-j-752 (code edhj752)
import cloudEdhK1013 from './templates/zz-cloud/edh-k-1013.json'; // edh-k-1013
import cloudEdhK1016 from './templates/zz-cloud/edh-k-1016.json'; // edh-k-1016
import cloudEdhK1101 from './templates/zz-cloud/edh-k-1101.json'; // edh-k-1101 (Camouflage; code edhk1101)
import cloudEdhK1103 from './templates/zz-cloud/edh-k-1103.json'; // edh-k-1103
import cloudEdhK1104 from './templates/zz-cloud/edh-k-1104.json'; // edh-k-1104 (code edhk1104)
import cloudEdhK1105 from './templates/zz-cloud/edh-k-1105.json'; // edh-k-1105 (code edhk1105)
import cloudEdhK1106 from './templates/zz-cloud/edh-k-1106.json'; // edh-k-1106 (code edhk1106)
import cloudEdhK1107 from './templates/zz-cloud/edh-k-1107.json'; // edh-k-1107 (draft readers; code edhk1107)
import cloudEdhK16 from './templates/zz-cloud/edh-k-16.json'; // edh-k-16
import cloudEdhK20 from './templates/zz-cloud/edh-k-20.json';
import cloudEdhK21 from './templates/zz-cloud/edh-k-21.json'; // edh-k-21 (code edhk21)
import cloudEdhK26 from './templates/zz-cloud/edh-k-26.json'; // edh-k-26 (code edhk26)
import cloudEdhK27 from './templates/zz-cloud/edh-k-27.json'; // edh-k-27 (code edhk27)
import cloudEdhK28 from './templates/zz-cloud/edh-k-28.json'; // edh-k-28 (code edhk28)
import cloudEdhK31 from './templates/zz-cloud/edh-k-31.json'; // edh-k-31 (code edhk31)
import cloudEdhK32 from './templates/zz-cloud/edh-k-32.json'; // edh-k-32 (code edhk32)
import cloudEdhK34 from './templates/zz-cloud/edh-k-34.json'; // edh-k-34 (code edhk34)
import cloudEdhK35 from './templates/zz-cloud/edh-k-35.json'; // edh-k-35 (code edhk35)
import cloudEdhK37 from './templates/zz-cloud/edh-k-37.json'; // edh-k-37
import cloudEdhK38 from './templates/zz-cloud/edh-k-38.json'; // edh-k-38 (Commander group E, worker K=3, fourth round; code edhk38)
import cloudEdhK39 from './templates/zz-cloud/edh-k-39.json'; // edh-k-39 (code edhk39)
import cloudEdhK42 from './templates/zz-cloud/edh-k-42.json'; // edh-k-42
import cloudEdhK48 from './templates/zz-cloud/edh-k-48.json'; // edh-k-48 (code edhk48)
import cloudEdhK49 from './templates/zz-cloud/edh-k-49.json'; // edh-k-49 (code edhk49)
import cloudEdhK5 from './templates/zz-cloud/edh-k-5.json'; // edh-k-5
import cloudEdhM10 from './templates/zz-cloud/edh-m-10.json'; // edh-m-10
import cloudEdhM16 from './templates/zz-cloud/edh-m-16.json'; // edh-m-16 (code edhm16)
import cloudEdhM21 from './templates/zz-cloud/edh-m-21.json'; // edh-m-21 (code edhm21)
import cloudEdhM23 from './templates/zz-cloud/edh-m-23.json'; // edh-m-23 (code edhm23)
import cloudEdhM24 from './templates/zz-cloud/edh-m-24.json'; // edh-m-24
import cloudEdhM3 from './templates/zz-cloud/edh-m-3.json'; // edh-m-3
import cloudEdhM4 from './templates/zz-cloud/edh-m-4.json'; // edh-m-4 (Commander group E, part 4; code edhm4)
import cloudEdhM7 from './templates/zz-cloud/edh-m-7.json'; // edh-m-7 (Commander group E, part K=7; code edhm7)
import cloudEdhM8 from './templates/zz-cloud/edh-m-8.json'; // edh-m-8 (code edhm8)
import cloudEdhM9 from './templates/zz-cloud/edh-m-9.json'; // edh-m-9 (code edhm9)
import cloudEdhN1 from './templates/zz-cloud/edh-n-1.json';
import cloudEdhN11 from './templates/zz-cloud/edh-n-11.json'; // edh-n-11 (code edhnn11)
import cloudEdhN12 from './templates/zz-cloud/edh-n-12.json'; // edh-n-12 (code edhn12)
import cloudEdhN14 from './templates/zz-cloud/edh-n-14.json'; // edh-n-14 (code edhn14)
import cloudEdhNn21 from './templates/zz-cloud/edh-n-21.json'; // edh-n-21 (code edhnn21)
import cloudEdhN22 from './templates/zz-cloud/edh-n-22.json'; // edh-n-22 (Commander group E, worker K=7; code edhn22)
import cloudEdhN3 from './templates/zz-cloud/edh-n-3.json'; // edh-n-3 (code edhn3)
import cloudEdhNn37 from './templates/zz-cloud/edh-n-37.json'; // edh-n-37 (code edhnn37)
import cloudEdhN4 from './templates/zz-cloud/edh-n-4.json'; // edh-n-4 (code edhn4)
import cloudEdhN5 from './templates/zz-cloud/edh-n-5.json'; // edh-n-5 (code edhn5)
import cloudEdhN52 from './templates/zz-cloud/edh-n-52.json'; // edh-n-52 (Commander group E, worker K=7; code edhn52)
import cloudEdhNn6 from './templates/zz-cloud/edh-n-6.json'; // edh-n-6 (code edhnn6)
import cloudEdhN8 from './templates/zz-cloud/edh-n-8.json'; // edh-n-8 (code edhnn8)
import cloudEdhN9 from './templates/zz-cloud/edh-n-9.json'; // edh-n-9 (code edhn9)

// The list is cut into four typed parts: one literal of every template file grows past the union TypeScript can represent (TS2590, E bundle 11); the order is unchanged
const TEMPLATE_FILE_LIST_1: readonly (readonly [string, unknown])[] = [
  ['ability.json', ability],
  ['bootstrap.json', bootstrap],
  ['condition.json', condition],
  ['cost.json', cost],
  ['duration.json', duration],
  ['effect/attach.json', attach],
  ['effect/cards.json', cards],
  ['effect/choice.json', choice],
  ['effect/continuous.json', continuous],
  ['effect/copy.json', copy],
  ['effect/costmod.json', costmod],
  ['effect/counters.json', counters],
  ['effect/damage.json', damage],
  ['effect/delayed.json', delayed],
  ['effect/destroy.json', destroy],
  ['effect/flow.json', flow],
  ['effect/life.json', life],
  ['effect/mana.json', mana],
  ['effect/move.json', move],
  ['effect/reflexive.json', reflexive],
  ['effect/replace.json', replace],
  ['effect/restrict.json', restrict],
  ['effect/rider.json', rider],
  ['effect/search.json', search],
  ['effect/shield.json', shield],
  ['effect/tokens.json', tokens],
  ['keyword.json', keyword],
  ['static.json', staticTemplates],
  ['trigger.json', trigger],
  // Batch 2: the Standard backlog slices, one file per slice under zz-cloud/ (path order: 'zz-cloud' sorts after 'trigger.json', before 'zz-fast1')
  // Batch 1 families (CLOUD C1..C5) share zz-cloud/ too, in the same path order (c1, c2, ... sort before look3)
  ['zz-cloud/c1.json', cloudC1], // C1 (batch 1): "target spell can't be countered" and "<spells> can't be countered this turn" as resolved restrictions (CR 101.2, 701.6a, 611.2c)
  ['zz-cloud/c10.json', cloudC10], // C10 (Batch 3; path order: 'c10' sorts before 'std-'): casting from the graveyard as a static permission and its riders (CR 601.3, 601.2f, 614.1c)
  ['zz-cloud/c2.json', cloudC2], // C2: maximum hand size N (yours, a player's), no maximum hand size (a player, players, for the rest of the game)
  ['zz-cloud/c3.json', cloudC3], // C3: tap-and-freeze ('tap that creature and it doesn't untap during its controller's next untap step', the plural 'they don't untap'), lords with a trailing 'as long as' or 'during your turn' (CR 701.26a, 502.3, 611.3a, 613.1f)
  ['zz-cloud/c4.json', cloudC4], // C4: edict and mass-destroy riders: 'if X is N or more, destroy all other <filter>' after a destroy, 'if X is N or more, <effects>'
  ['zz-cloud/c5.json', cloudC5], // C5: named choices and their references: "Choose a color.", "the chosen color / type" read from the face's "As ~ enters, choose ..." (CR 607.2d)
  ['zz-cloud/c6.json', cloudC6], // C6: per-player instructions and their results: "for each opponent who can't, <effects>" (CR 101.3, 608.2c, 608.2e-f)
  ['zz-cloud/c7.json', cloudC7], // Cloud C7 (batch 3): counts of what an earlier instruction moved ('you draw a card for each', 'gain / lose N life for each'), 'discard any number of cards', 'sacrifice any number of <permanents>'
  ['zz-cloud/c8.json', cloudC8], // C8 (batch 3): references to what a cost moved ("the discarded card", "the exiled card"): becomes an X/X artifact creature, where X is ...
  ['zz-cloud/c9.json', cloudC9], // CLOUD C9 (batch 3): "instead" that replaces several instructions or another one: search for any card, reveal that card and put it into your hand, a search for cards of two descriptions
  ['zz-cloud/cmd1.json', cloudCmd1], // cmd1: the Commander backlog slice cmd1 (partner variants and Backgrounds): self pumps where X is a quantity, ...
  ['zz-cloud/cmd2.json', cloudCmd2], // cmd2 (commander batch): references to commanders in card text (CR 903.3d, 903.3e, 903.8, 113.6): cast triggers of the spell itself, commander casts
  ['zz-cloud/cmd3.json', cloudCmd3], // CMD3 (commander batch): the Commander-product backlog, white, blue and colorless identities: Thriving lands (a color other than, {W} or one mana of the chosen color), ...
  ['zz-cloud/cmd5.json', cloudCmd5], // cmd5: the Commander backlog with two or more colors (tuning half): sacrifice another permanent, ...
  ['zz-cloud/edh-b-1.json', cloudEdhB1], // edh-b-1 (Commander group B; path order: 'edh-b' sorts after 'cmd5', before 'edh-cast'): see the file
  ['zz-cloud/edh-b-11.json', cloudEdhB11], // edh-b-11 (Commander group B, EDHREC ranks 6,501-7,250, fifth pass; code edhb11; path order: 'edh-b-11' sorts after 'edh-b-1' and before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-12.json', cloudEdhB12], // edh-b-12 (Commander second pass, ranks 8,001-9,000; path order: 'edh-b-12' sorts after 'edh-b-1.json', before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-13.json', cloudEdhB13], // edh-b-13 (Commander second pass over EDHREC ranks 9,001-10,000, third pass; path order: 'edh-b-13' sorts after 'edh-b-1' and before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-14.json', cloudEdhB14], // edh-b-14 (Commander group B, EDHREC ranks 8,001-9,000, sixth pass; code edhb14; path order: 'edh-b-14' sorts after 'edh-b-1', before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-16.json', cloudEdhB16], // edh-b-16 (Commander group B, the hard remainder of EDHREC ranks 10,001-30,000; code edhb16; path order: 'edh-b-16' sorts after 'edh-b-14', before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-17.json', cloudEdhB17], // edh-b-17 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb17; path order: after 'edh-b-14' (and 'edh-b-15', 'edh-b-16' once merged), before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-19.json', cloudEdhB19], // edh-b-19 (Commander group B, EDHREC ranks 10,001-30,000, the hard remainder; code edhb19; path order: 'edh-b-19' sorts after 'edh-b-14', before 'edh-b-2'): see the file
  ['zz-cloud/edh-b-2.json', cloudEdhB2], // edh-b-2 (Commander effort, group B, EDHREC ranks 7,251 to 8,000; path order: 'edh-b' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-b-21.json', cloudEdhB21], // edh-b-21 (Commander group B, the hard remainder of EDHREC ranks 10,001-30,000; code edhb21; path order: 'edh-b-21' sorts after 'edh-b-2', before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-22.json', cloudEdhB22], // edh-b-22 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb22; path order: after 'edh-b-2', before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-24.json', cloudEdhB24], // edh-b-24 (Commander group B, EDHREC ranks 10,001-30,000, the hard remainder; code edhb24; path order: 'edh-b-24' sorts after 'edh-b-2', before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-26.json', cloudEdhB26], // edh-b-26 (Commander group B, the hard remainder of EDHREC ranks 10,001-30,000; code edhb26; path order: 'edh-b-26' sorts after 'edh-b-2', before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-27.json', cloudEdhB27], // edh-b-27 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb27; path order: after 'edh-b-2' (and 'edh-b-22' once merged), before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-29.json', cloudEdhB29], // edh-b-29 (Commander group B, EDHREC ranks 10,001-30,000, the hard remainder; code edhb29; path order: 'edh-b-29' sorts after 'edh-b-2' (and after 'edh-b-24'), before 'edh-b-3'): see the file
  ['zz-cloud/edh-b-3.json', cloudEdhB3], // edh-b-3 (Commander lane edh-b, second pass over EDHREC ranks 8,001-9,000; path order: 'edh-b' sorts before 'edh-cast-1' and after 'cloud-...'): see the file
  ['zz-cloud/edh-b-31.json', cloudEdhB31], // edh-b-31 (Commander group B, the hard remainder of the EDHREC top 30,000; path order: after edh-b-3, before edh-b-4): see the file
  ['zz-cloud/edh-b-32.json', cloudEdhB32], // edh-b-32 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb32; path order: after 'edh-b-3', before 'edh-b-4'): see the file
  ['zz-cloud/edh-b-34.json', cloudEdhB34], // edh-b-34 (Commander group B, EDHREC ranks 10,001-30,000, the hard remainder; code edhb34; path order: 'edh-b-3.' sorts before 'edh-b-34', 'edh-b-34' before 'edh-b-4'): see the file
  ['zz-cloud/edh-b-36.json', cloudEdhB36], // edh-b-36 (Commander group B, the hard remainder of the EDHREC top 30,000; path order: after edh-b-3, before edh-b-4): see the file
  ['zz-cloud/edh-b-37.json', cloudEdhB37], // edh-b-37 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb37; path order: after 'edh-b-3' (and 'edh-b-32'), before 'edh-b-4'): see the file
  ['zz-cloud/edh-b-39.json', cloudEdhB39], // edh-b-39 (Commander group B, EDHREC ranks 10,001-30,000, the hard remainder; code edhb39; path order: after 'edh-b-3.' and 'edh-b-34', before 'edh-b-4'): see the file
  ['zz-cloud/edh-b-4.json', cloudEdhB4], // edh-b-4 (Commander second pass, ranks 9,001-10,000; path order: 'edh-b' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-b-41.json', cloudEdhB41], // edh-b-41 (Commander group B, the hard remainder of the EDHREC top 30,000; path order: after edh-b-4, before edh-b-5): see the file
  ['zz-cloud/edh-b-42.json', cloudEdhB42], // edh-b-42 (Commander group B, round 2026-11-10, the hard remainder of the EDHREC top 30,000; code edhb42; path order: after 'edh-b-4', before 'edh-b-5'): see the file
  ['zz-cloud/edh-b-44.json', cloudEdhB44], // edh-b-44 (Commander group B, EDHREC ranks 10,001-30,000; code edhb44; path order: 'edh-b-44' sorts after 'edh-b-4.json', before 'edh-b-5'): see the file
  ['zz-cloud/edh-b-46.json', cloudEdhB46], // edh-b-46 (Commander group B, the hard remainder of the EDHREC top 30,000; path order: after edh-b-4, before edh-b-5): see the file
  ['zz-cloud/edh-b-49.json', cloudEdhB49], // edh-b-49 (Commander group B, EDHREC ranks 10,001-30,000; code edhb49; path order: 'edh-b-49' sorts after 'edh-b-4.json' (and 'edh-b-44'), before 'edh-b-5'): see the file
  ['zz-cloud/edh-b-5.json', cloudEdhB5], // edh-b-5 (Commander EDHREC ranks 8,001-9,000, second pass; path order: 'edh-b-5' sorts before 'edh-c-2'): see the file
  ['zz-cloud/edh-b-54.json', cloudEdhB54], // edh-b-54 (Commander group B, EDHREC ranks 10,001-30,000; code edhb54; path order: 'edh-b-54' sorts after 'edh-b-5.json', before 'edh-b-6'): see the file
  ['zz-cloud/edh-b-59.json', cloudEdhB59], // edh-b-59 (Commander group B, EDHREC ranks 10,001-30,000; code edhb59; path order: 'edh-b-59' sorts after 'edh-b-5.json' (and 'edh-b-54'), before 'edh-b-6'): see the file
  ['zz-cloud/edh-b-6.json', cloudEdhB6], // edh-b-6 (Commander EDHREC ranks 9,001-10,000, second pass; path order: 'edh-b-6' sorts before 'edh-c-2'): see the file
  ['zz-cloud/edh-b-64.json', cloudEdhB64], // edh-b-64 (Commander group B, EDHREC ranks 10,001-30,000; code edhb64; path order: 'edh-b-64' sorts after 'edh-b-6.json', before 'edh-b-7'): see the file
  ['zz-cloud/edh-b-7.json', cloudEdhB7], // edh-b-7 (Commander group B; path order after edh-b-1): see the file
  ['zz-cloud/edh-b-8.json', cloudEdhB8], // edh-b-8 (Commander lane edh-b, second pass over EDHREC ranks 8,001-9,000; path order: 'edh-b-8' sorts after 'edh-b-2'): see the file
  ['zz-cloud/edh-b-9.json', cloudEdhB9], // edh-b-9 (Commander group B, EDHREC ranks 6,501-7,250, second and third pass; code edhb9; path order: after edh-b-7): see the file
  ['zz-cloud/edh-c-1.json', cloudEdhC1], // edh-c-1 (Commander lane edh-c, EDHREC ranks 15,001-15,625; path order: 'edh-c-' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-c-10.json', cloudEdhC10], // edh-c-10 (Commander lane edh-c, code edhv10; path order: 'edh-c-' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-c-100.json', cloudEdhC100], // edh-c-100 (Commander lane edh-c, EDHREC ranks 23,501-24,000 fourth pass, code edhv100; path order: 'edh-c-100' sorts after 'edh-c-10.json' ('.' < '0') and before 'edh-c-11')
  ['zz-cloud/edh-c-101.json', cloudEdhC101], // edh-c-101 (Commander EDHREC ranks 21,001-21,500, fourth pass; path order: 'edh-c-101' sorts after 'edh-c-10', before 'edh-c-11'): see the file
  ['zz-cloud/edh-c-102.json', cloudEdhC102], // edh-c-102 (Commander EDHREC ranks 29,001-29,500, third pass; path order: after 'edh-c-10', before 'edh-c-11'): see the file
  ['zz-cloud/edh-c-103.json', cloudEdhC103], // edh-c-103 (Commander effort, group C, EDHREC 21,501-22,000, third pass; path order: 'edh-c-103' sorts after 'edh-c-10.json', before 'edh-c-11')
  ['zz-cloud/edh-c-104.json', cloudEdhC104], // edh-c-104 (Commander group C, EDHREC ranks 27,501-28,000, third pass; code edhv104; path order: 'edh-c-104' sorts before 'edh-c-11'): see the file
  ['zz-cloud/edh-c-105.json', cloudEdhC105], // edh-c-105 (Commander EDHREC ranks 24,501-25,000, fourth pass; path order: 'edh-c-105' sorts after 'edh-c-10', before 'edh-c-11'): see the file
  ['zz-cloud/edh-c-106.json', cloudEdhC106], // edh-c-106 (Commander EDHREC ranks 25,001-25,500, third pass; path order: 'edh-c-10' < 'edh-c-106' < 'edh-c-11'): see the file
  ['zz-cloud/edh-c-107.json', cloudEdhC107], // edh-c-107 (Commander EDHREC ranks 18,001-18,500, later pass; path order: 'edh-c-107' sorts after 'edh-c-10', before 'edh-c-12'): see the file
  ['zz-cloud/edh-c-108.json', cloudEdhC108], // edh-c-108 (Commander EDHREC ranks 22,501-23,000, third pass; path order: 'edh-c-108' sorts after 'edh-c-10', before 'edh-c-11'): see the file
  ['zz-cloud/edh-c-109.json', cloudEdhC109], // edh-c-109 (Commander EDHREC ranks 22,001-22,500, fourth pass; path order: 'edh-c-10.json' < 'edh-c-109.json' < 'edh-c-11.json'): see the file
  ['zz-cloud/edh-c-11.json', cloudEdhC11], // edh-c-11 (Commander lane edh-c, EDHREC ranks 16,876 to 17,500, second pass; path order: 'edh-c-11' sorts before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-110.json', cloudEdhC110], // edh-c-110 (Commander EDHREC ranks 23,001-23,500, fourth pass; path order: 'edh-c-110' sorts after 'edh-c-11', before 'edh-c-12')
  ['zz-cloud/edh-c-111.json', cloudEdhC111], // edh-c-111 (Commander edh-c, EDHREC ranks 19,501-20,000, later pass; path order: 'edh-c-111' sorts after 'edh-c-11.json', before 'edh-c-12'): see the file
  ['zz-cloud/edh-c-112.json', cloudEdhC112], // edh-c-112 (Commander EDHREC ranks 17,001-17,500, fifth pass; path order: 'edh-c-11.json' < 'edh-c-112.json' < 'edh-c-12.json'): see the file
  ['zz-cloud/edh-c-113.json', cloudEdhC113], // edh-c-113 (Commander EDHREC ranks 18,501-19,000, later pass; path order: 'edh-c-11.json' < 'edh-c-113.json' < 'edh-c-12.json'): see the file
  ['zz-cloud/edh-c-114.json', cloudEdhC114], // edh-c-114 (Commander EDHREC ranks 19,001-19,500, third pass; path order: 'edh-c-110.json' < 'edh-c-114.json' < 'edh-c-12.json'): see the file
  ['zz-cloud/edh-c-12.json', cloudEdhC12], // edh-c-12 (Commander EDHREC ranks 18,126-18,750, second pass; path order: 'edh-c-12' sorts before 'edh-c-2')
  ['zz-cloud/edh-c-13.json', cloudEdhC13], // edh-c-13 (Commander EDHREC ranks 18,751-19,375; path order: 'edh-c-13' sorts before 'edh-c-2' ('1' < '2')): see the file
  ['zz-cloud/edh-c-14.json', cloudEdhC14], // edh-c-14 (Commander EDHREC ranks 16,251-16,875, second pass; path order: 'edh-c-14' sorts before 'edh-c-2'): choose an opponent at random, attacks that player this combat if able, loses half their life rounded down
  ['zz-cloud/edh-c-15.json', cloudEdhC15], // edh-c-15 (Commander lane edh-c, EDHREC ranks 15,001-15,625, second pass; path order: 'edh-c-15' sorts before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-16.json', cloudEdhC16], // edh-c-16 (Commander edh-c, EDHREC 19,376-20,000; path order: 'edh-c-16' sorts after 'edh-c-1.json' ('.' < '1') and before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-17.json', cloudEdhC17], // edh-c-17 (Commander effort, group C, EDHREC 15,626-16,250 third pass; path order: 'edh-c-17' sorts after 'edh-c-1', before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-18.json', cloudEdhC18], // edh-c-18 (Commander EDHREC ranks 17,501-18,125, third pass; path order: 'edh-c-18' sorts after 'edh-c-1', before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-19.json', cloudEdhC19], // edh-c-19 (Commander lane edh-c, code edhv19; path order: 'edh-c-19' sorts after 'edh-c-10', before 'edh-c-2'): see the file
  ['zz-cloud/edh-c-2.json', cloudEdhC2], // edh-c-2 (Commander lane edh-c; path order: 'edh-c-2' sorts before 'edh-cast-1'): see the file
  ['zz-cloud/edh-c-20.json', cloudEdhC20], // edh-c-20 (Commander effort, EDHREC 18,126-18,750, third pass; path order: 'edh-c-2.json' < 'edh-c-20.json' < 'edh-c-3.json'): see the file
  ['zz-cloud/edh-c-21.json', cloudEdhC21], // edh-c-21 (Commander EDHREC ranks 18,751-19,375, third pass; path order: 'edh-c-21' sorts after 'edh-c-2', before 'edh-c-3')
  ['zz-cloud/edh-c-22.json', cloudEdhC22], // edh-c-22 (Commander lane edh-c, EDHREC ranks 16,251-16,875; path order: 'edh-c-22' sorts before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-23.json', cloudEdhC23], // edh-c-23 (Commander edh-c, EDHREC 19,376-20,000, third pass; path order: 'edh-c-23' sorts after 'edh-c-2.json' and before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-24.json', cloudEdhC24], // edh-c-24 (Commander EDHREC ranks 20,001-20,500, first pass; path order: after edh-c-2, before edh-c-3): see the file
  ['zz-cloud/edh-c-25.json', cloudEdhC25], // edh-c-25 (Commander EDHREC ranks 20,501-21,000; path order: 'edh-c-25' sorts after 'edh-c-2', before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-26.json', cloudEdhC26], // edh-c-26 (Commander EDHREC ranks 21,001-21,500; path order: 'edh-c-2.json' < 'edh-c-26.json' < 'edh-c-3.json'): see the file
  ['zz-cloud/edh-c-27.json', cloudEdhC27], // edh-c-27 (Commander EDHREC ranks 21,501-22,000; path order: 'edh-c-27' sorts before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-28.json', cloudEdhC28], // edh-c-28 (Commander EDHREC ranks 22,001-22,500; path order: 'edh-c-28' sorts after 'edh-c-2', before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-29.json', cloudEdhC29], // edh-c-29 (Commander EDHREC ranks 22,501-23,000; path order: 'edh-c-29' sorts after 'edh-c-2', before 'edh-c-3'): see the file
  ['zz-cloud/edh-c-3.json', cloudEdhC3], // edh-c-3 (Commander lane edh-c, EDHREC ranks 16,251-16,875; path order: 'edh-c-' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-c-30.json', cloudEdhC30], // edh-c-30 (Commander lane edh-c, EDHREC ranks 23,001 to 23,500; path order: 'edh-c-30' sorts after 'edh-c-3'): see the file
  ['zz-cloud/edh-c-31.json', cloudEdhC31], // edh-c-31 (Commander EDHREC ranks 23,501-24,000; path order: 'edh-c-31' sorts after 'edh-c-3', before 'edh-c-4'): "~ can block creatures with shadow as though they didn't have shadow"
  ['zz-cloud/edh-c-32.json', cloudEdhC32], // edh-c-32 (Commander EDHREC ranks 24,001-24,500; path order: 'edh-c-32' sorts after 'edh-c-3', before 'edh-c-4'): see the file
  ['zz-cloud/edh-c-33.json', cloudEdhC33], // edh-c-33 (Commander EDHREC ranks 24,501-25,000; path order: 'edh-c-33' sorts after 'edh-c-3' and before 'edh-c-4'): see the file
  ['zz-cloud/edh-c-34.json', cloudEdhC34], // edh-c-34 (Commander EDHREC ranks 25,001-25,500; path order: 'edh-c-3.json' < 'edh-c-34.json' < 'edh-c-4.json'): see the file
  ['zz-cloud/edh-c-35.json', cloudEdhC35], // edh-c-35 (Commander lane edh-c, EDHREC ranks 25,501-26,000, code edhv35; path order: 'edh-c-35' sorts after 'edh-c-3' and before 'edh-c-4')
  ['zz-cloud/edh-c-36.json', cloudEdhC36], // edh-c-36 (Commander lane edh-c, EDHREC ranks 26,001-26,500; path order: 'edh-c-36' sorts after 'edh-c-3', before 'edh-c-4'): see the file
  ['zz-cloud/edh-c-37.json', cloudEdhC37], // edh-c-37 (Commander EDHREC ranks 26,501-27,000; path order: 'edh-c-3' sorts before 'edh-c-37', which sorts before 'edh-c-4'): kinship ("you may reveal it"), exile N typed cards from the graveyard, all <subtype> are Plains, pump and attacks this turn
  ['zz-cloud/edh-c-38.json', cloudEdhC38], // edh-c-38 (Commander EDHREC ranks 27,001-27,500, first pass; path order: after edh-c-3): see the file
  ['zz-cloud/edh-c-39.json', cloudEdhC39], // edh-c-39 (Commander EDHREC ranks 27,501-28,000; path order: 'edh-c-39' sorts after 'edh-c-3', before 'edh-c-4'): see the file
  ['zz-cloud/edh-c-4.json', cloudEdhC4], // edh-c-4 (Commander lane edh-c, EDHREC ranks 16,876 to 17,500; path order: 'edh-c-4' sorts before 'edh-cast'): see the file
  ['zz-cloud/edh-c-40.json', cloudEdhC40], // edh-c-40 (Commander EDHREC ranks 28,001-28,500; path order: 'edh-c-4.json' < 'edh-c-40.json' < 'edh-c-5.json'): see the file
  ['zz-cloud/edh-c-41.json', cloudEdhC41], // edh-c-41 (Commander effort, group C, EDHREC ranks 28,501-29,000; path order: 'edh-c-4.json' sorts before 'edh-c-41.json'): see the file
  ['zz-cloud/edh-c-42.json', cloudEdhC42], // edh-c-42 (Commander EDHREC ranks 29,001-29,500; path order: 'edh-c-4.' sorts before 'edh-c-42', before 'edh-c-5'): see the file
  ['zz-cloud/edh-c-43.json', cloudEdhC43], // edh-c-43 (Commander EDHREC ranks 29,501-30,000): conditional pump with must-attack / attack-as-though-no-defender, color and abilities, Aura pump with an otherwise pump
  ['zz-cloud/edh-c-44.json', cloudEdhC44], // edh-c-44 (Commander EDHREC ranks 17,501-18,000, fourth pass; path order: 'edh-c-44' sorts after 'edh-c-4', before 'edh-cast-1'): see the file
  ['zz-cloud/edh-c-45.json', cloudEdhC45], // edh-c-45 (Commander EDHREC ranks 15,501-16,000, third pass): damage plus N for a union of two sources, for each 1 life lost, two cost reductions, hexproof from a list, regenerate instead of destroy
  ['zz-cloud/edh-c-46.json', cloudEdhC46], // edh-c-46 (Commander edh-c, EDHREC ranks 17,001-17,500, third pass; path order: 'edh-c-46' sorts after 'edh-c-4', before 'edh-c-5'): see the file
  ['zz-cloud/edh-c-47.json', cloudEdhC47], // edh-c-47 (Commander lane edh-c, EDHREC ranks 16,001-16,500; path order: 'edh-c-47' sorts after 'edh-c-4.json' ('.' < '7') and before 'edh-c-5')
  ['zz-cloud/edh-c-48.json', cloudEdhC48], // edh-c-48 (Commander worker, ranks 15,001-15,500; path order: after edh-c-45, before edh-c-5): see the file
  ['zz-cloud/edh-c-49.json', cloudEdhC49], // edh-c-49 (Commander effort, EDHREC 16,501-17,000, fourth pass; path order: 'edh-c-49' sorts after 'edh-c-4', before 'edh-c-5'): see the file
  ['zz-cloud/edh-c-5.json', cloudEdhC5], // edh-c-5 (Commander EDHREC ranks 17,501-18,125; path order: 'edh-c-5' sorts before 'edh-cast-1' ('-' < 'a')): see the file
  ['zz-cloud/edh-c-50.json', cloudEdhC50], // edh-c-50 (Commander effort, group C, EDHREC 18,501-19,000; path order: 'edh-c-50' sorts after 'edh-c-5.json' ('.' < '0'), before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-51.json', cloudEdhC51], // edh-c-51 (Commander effort, group C, EDHREC 23,501-24,000; path order: 'edh-c-5.json' < 'edh-c-51.json' < 'edh-c-6.json'): see the file
  ['zz-cloud/edh-c-52.json', cloudEdhC52], // edh-c-52 (Commander effort, group C, EDHREC ranks 19,001-19,500; path order: 'edh-c-52' sorts after 'edh-c-5', before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-53.json', cloudEdhC53], // edh-c-53 (Commander effort, group C, EDHREC ranks 24,001-24,500, second pass; code edhv53; path order: 'edh-c-53' sorts after 'edh-c-5.json', before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-55.json', cloudEdhC55], // edh-c-55 (Commander EDHREC ranks 23,001-23,500; path order: 'edh-c-55' sorts after 'edh-c-5', before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-56.json', cloudEdhC56], // edh-c-56 (Commander EDHREC ranks 29,501-30,000, second pass; path order: 'edh-c-5.json' < 'edh-c-56.json' < 'edh-c-6.json'): narrow single-card wordings, see the file
  ['zz-cloud/edh-c-57.json', cloudEdhC57], // edh-c-57 (Commander EDHREC ranks 21,501-22,000, second pass; path order: 'edh-c-57' sorts after 'edh-c-5', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-58.json', cloudEdhC58], // edh-c-58 (Commander effort, group C, EDHREC 19,501-20,000; path order: 'edh-c-58' sorts after 'edh-c-5.json' and before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-59.json', cloudEdhC59], // edh-c-59 (Commander effort, group C, EDHREC ranks 20,001-20,500, second pass; path order: 'edh-c-59' sorts after 'edh-c-5' and before 'edh-c-6'): see the file
  ['zz-cloud/edh-c-6.json', cloudEdhC6], // edh-c-6 (Commander effort, EDHREC 18,126-18,750; path order: '-' sorts before 'a' of edh-cast): domain payments, see the file
  ['zz-cloud/edh-c-60.json', cloudEdhC60], // edh-c-60 (Commander EDHREC ranks 17,501-18,000, sixth pass; path order: 'edh-c-6.json' < 'edh-c-60.json' < 'edh-c-7.json'): see the file)
  ['zz-cloud/edh-c-61.json', cloudEdhC61], // edh-c-61 (Commander lane edh-c, EDHREC ranks 25,501 to 26,000, second pass; path order: 'edh-c-61' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-62.json', cloudEdhC62], // edh-c-62 (Commander effort, group C, EDHREC 25,001-25,500 second pass; path order: 'edh-c-62' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-63.json', cloudEdhC63], // edh-c-63 (Commander effort, group C, EDHREC 24,501-25,000; path order: 'edh-c-63' sorts after 'edh-c-6.json', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-64.json', cloudEdhC64], // edh-c-64 (Commander EDHREC ranks 20,501-21,000, second pass; path order: 'edh-c-64' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-65.json', cloudEdhC65], // edh-c-65 (Commander effort, group C, EDHREC 21,001-21,500 second pass; path order: 'edh-c-65' sorts after 'edh-c-6.json', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-66.json', cloudEdhC66], // edh-c-66 (Commander EDHREC ranks 22,001-22,500, second pass; path order: 'edh-c-66' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-67.json', cloudEdhC67], // edh-c-67 (Commander lane edh-c, EDHREC ranks 27,001-27,500, second pass; path order: 'edh-c-6.json' < 'edh-c-67'): see the file
  ['zz-cloud/edh-c-68.json', cloudEdhC68], // edh-c-68 (Commander EDHREC ranks 26,001-26,500, second pass; path order: 'edh-c-68' sorts after 'edh-c-6.json', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-69.json', cloudEdhC69], // edh-c-69 (Commander EDHREC ranks 28,001-28,500, second pass; path order: 'edh-c-6.json' < 'edh-c-69.json' < 'edh-c-8.json'): see the file
  ['zz-cloud/edh-c-70.json', cloudEdhC70], // edh-c-70 (Commander EDHREC ranks 29,001-29,500, second pass)
  ['zz-cloud/edh-c-71.json', cloudEdhC71], // edh-c-71 (Commander EDHREC ranks 28,501-29,000, second pass; path order: 'edh-c-71' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-72.json', cloudEdhC72], // edh-c-72 (Commander lane edh-c, EDHREC ranks 26,501-27,000, code edhv72; path order: 'edh-c-72' sorts after 'edh-c-7')
  ['zz-cloud/edh-c-73.json', cloudEdhC73], // edh-c-73 (Commander EDHREC ranks 22,501-23,000, second pass; code edhv73; path order: 'edh-c-73' sorts before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-74.json', cloudEdhC74], // edh-c-74 (Commander lane edh-c, code edhv74, EDHREC ranks 17,001-17,500, fourth pass; path order: 'edh-c-74' sorts between 'edh-c-6' and 'edh-c-8'): see the file
  ['zz-cloud/edh-c-75.json', cloudEdhC75], // edh-c-75 (Commander EDHREC ranks 27,501-28,000, second pass; path order: 'edh-c-75' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-76.json', cloudEdhC76], // edh-c-76 (Commander EDHREC ranks 23,001-23,500, third pass; path order: 'edh-c-76' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-77.json', cloudEdhC77], // edh-c-77 (Commander EDHREC ranks 23,501-24,000, third pass; path order: 'edh-c-77' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-78.json', cloudEdhC78], // edh-c-78 (Commander EDHREC ranks 18,001-18,500, later pass; path order: 'edh-c-78' sorts after 'edh-c-6', before 'edh-c-8'): see the file
  ['zz-cloud/edh-c-79.json', cloudEdhC79], // edh-c-79 (Commander EDHREC ranks 29,501-30,000, third pass; path order: 'edh-c-79' sorts after 'edh-c-6', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-8.json', cloudEdhC8], // edh-c-8 (Commander effort, group C; path order: 'edh-c-8' sorts after 'cmd5', before 'edh-cast'): see the file
  ['zz-cloud/edh-c-80.json', cloudEdhC80], // edh-c-80 (Commander EDHREC ranks 21,001-21,500, third pass; path order: 'edh-c-8.json' < 'edh-c-80.json' < 'edh-c-9.json'): see the file
  ['zz-cloud/edh-c-81.json', cloudEdhC81], // edh-c-81 (Commander EDHREC ranks 15,001-15,500, later pass; path order: 'edh-c-81' sorts after 'edh-c-8', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-82.json', cloudEdhC82], // edh-c-82 (Commander EDHREC ranks 24,501-25,000, third pass, code edhv82; path order: 'edh-c-8.json' < 'edh-c-82.json' < 'edh-c-9.json'): see the file
  ['zz-cloud/edh-c-83.json', cloudEdhC83], // edh-c-83 (Commander EDHREC ranks 22,001-22,500, third pass; path order: 'edh-c-83' sorts after 'edh-c-8.json' ('.' < '3'), before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-84.json', cloudEdhC84], // edh-c-84 (Commander EDHREC ranks 18,501-19,000, later pass; path order: 'edh-c-84' sorts after 'edh-c-8.json', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-85.json', cloudEdhC85], // edh-c-85 (Commander EDHREC ranks 15,501-16,000, later pass): lose all unspent mana, the second target of the first target's controller
  ['zz-cloud/edh-c-86.json', cloudEdhC86], // edh-c-86 (Commander EDHREC ranks 16,001-16,500, later pass; path order: 'edh-c-8.json' < 'edh-c-86.json' < 'edh-c-9.json'): see the file
  ['zz-cloud/edh-c-87.json', cloudEdhC87], // edh-c-87 (Commander effort, group C, EDHREC ranks 26,001-26,500, third pass; path order: 'edh-c-87' sorts after 'edh-c-8.json', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-88.json', cloudEdhC88], // edh-c-88 (Commander EDHREC ranks 20,501-21,000, third pass; path order: 'edh-c-88' sorts after 'edh-c-8', before 'edh-c-9'): see the file
  ['zz-cloud/edh-c-89.json', cloudEdhC89], // edh-c-89 (Commander EDHREC ranks 19,501-20,000, later pass; path order: 'edh-c-89' sorts after 'edh-c-8.json', before 'edh-c-9.json'): see the file
  ['zz-cloud/edh-c-9.json', cloudEdhC9], // edh-c-9 (Commander EDHREC ranks 17,501-18,125, second pass; path order: 'edh-c-9' sorts after 'edh-c-5', before 'edh-cast-1'): see the file
  ['zz-cloud/edh-c-90.json', cloudEdhC90], // edh-c-90 (Commander EDHREC ranks 17,501-18,000, later pass; path order: 'edh-c-90' sorts after 'edh-c-9.json', before 'edh-cast-1'): becomes-creature still a land/planeswalker, in addition to its other types, may have ~ become an artifact creature
  ['zz-cloud/edh-c-91.json', cloudEdhC91], // edh-c-91 (Commander lane edh-c, EDHREC ranks 25,501-26,000, third pass, code edhv91; path order: 'edh-c-9.json' < 'edh-c-91.json')
  ['zz-cloud/edh-c-92.json', cloudEdhC92], // edh-c-92 (Commander EDHREC ranks 19,001-19,500, later pass; path order: 'edh-c-9.json' < 'edh-c-92.json' < 'edh-cast-1.json'): attached has K and can't be blocked except by F, base power and a quoted grant, each opponent may return a card to the battlefield, protection from the chosen card name
  ['zz-cloud/edh-c-93.json', cloudEdhC93], // edh-c-93 (Commander EDHREC ranks 28,501-29,000, third pass; path order: 'edh-c-9.json' < 'edh-c-93.json')
  ['zz-cloud/edh-c-94.json', cloudEdhC94], // edh-c-94 (Commander EDHREC ranks 26,501-27,000, third pass, code edhv94; path order: 'edh-c-94' sorts after 'edh-c-9', before 'edh-cast')
  ['zz-cloud/edh-c-95.json', cloudEdhC95], // edh-c-95 (Commander EDHREC ranks 24,001-24,500, third pass; path order: after edh-c-9, before edh-cast-1): see the file
  ['zz-cloud/edh-c-96.json', cloudEdhC96], // edh-c-96 (Commander effort, group C, EDHREC 27,001-27,500 third pass; path order: 'edh-c-96' sorts after 'edh-c-9.json'): see the file
  ['zz-cloud/edh-c-97.json', cloudEdhC97], // edh-c-97 (Commander EDHREC ranks 20,001-20,500, third pass; path order: after 'edh-c-9', before 'edh-cast-1'): see the file
  ['zz-cloud/edh-c-98.json', cloudEdhC98], // edh-c-98 (Commander EDHREC ranks 28,001-28,500, third pass; path order: 'edh-c-98' sorts after 'edh-c-9.json', before 'edh-cast-1'): see the file
  ['zz-cloud/edh-c-99.json', cloudEdhC99], // edh-c-99 (Commander EDHREC ranks 29,501-30,000, fourth pass; path order: 'edh-c-99' sorts after 'edh-c-9', before 'edh-cast-1'): see the file
  ['zz-cloud/edh-cast-1.json', cloudEdhCast1], // edh-cast-1 (Commander lane edh-cast; path order: 'edh-cast' sorts after 'cmd5', before 'edh-mana'): casting from the top of the library for life, cost reductions by color, subtype and power
  ['zz-cloud/edh-cast-10.json', cloudEdhCast10], // edh-cast-10 (Commander lane edh-cast; path order: 'edh-cast-10' sorts after 'edh-cast-1', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-11.json', cloudEdhCast11], // edh-cast-11 (Commander lane edh-cast; path order: 'edh-cast-11' sorts after 'edh-cast-1', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-12.json', cloudEdhCast12], // edh-cast-12 (Commander lane edh-cast; path order: 'edh-cast-12' sorts after 'edh-cast-11', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-13.json', cloudEdhCast13], // edh-cast-13 (Commander lane edh-cast; path order: 'edh-cast-13' sorts after 'edh-cast-12', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-14.json', cloudEdhCast14], // edh-cast-14 (Commander lane edh-cast; path order: 'edh-cast-14' sorts after 'edh-cast-13', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-15.json', cloudEdhCast15], // edh-cast-15 (Commander lane edh-cast; path order: 'edh-cast-15' sorts after 'edh-cast-13', before 'edh-cast-2'): see the file
  ['zz-cloud/edh-cast-2.json', cloudEdhCast2], // edh-cast-2 (Commander lane edh-cast; path order: after edh-cast-1, before edh-mana): "can't cast additional spells", spell-copy and cast causes of trigger doublers, cast-history conditions
  ['zz-cloud/edh-cast-3.json', cloudEdhCast3], // edh-cast-3 (Commander lane edh-cast; path order: after edh-cast-1/-2, before edh-mana): cost statics by life lost, damage dealt and the most an opponent controls, see the file
  ['zz-cloud/edh-cast-4.json', cloudEdhCast4], // edh-cast-4 (Commander lane edh-cast; path order: after edh-cast-3, before edh-mana): see the file
  ['zz-cloud/edh-cast-5.json', cloudEdhCast5], // edh-cast-5 (Commander lane edh-cast; path order: after edh-cast-3, before edh-combat): pay 2 life for a colored mana symbol (K'rrik, the Defilers), see the file
  ['zz-cloud/edh-cast-6.json', cloudEdhCast6], // edh-cast-6 (Commander lane edh-cast; path order: after edh-cast-5, before edh-combat): see the file
  ['zz-cloud/edh-cast-7.json', cloudEdhCast7], // edh-cast-7 (Commander lane edh-cast; path order: after edh-cast-5, before edh-combat): see the file
  ['zz-cloud/edh-cast-8.json', cloudEdhCast8], // edh-cast-8 (Commander lane edh-cast; path order: after edh-cast-6, before edh-combat): "if it's a spell with lesser mana value" (Rashmi), see the file
  ['zz-cloud/edh-cast-9.json', cloudEdhCast9], // edh-cast-9 (Commander lane edh-cast; path order: after edh-cast-7, before edh-combat): see the file
  ['zz-cloud/edh-combat-1.json', cloudEdhCombat1], // edh-combat-1 (Commander lane edh-combat; path order: 'edh-combat' sorts after 'edh-cast', before 'edh-mana'): attack and combat restrictions and triggers, see the file
  ['zz-cloud/edh-combat-2.json', cloudEdhCombat2], // edh-combat-2 (Commander lane edh-combat; path order: 'edh-co' sorts after 'edh-ca', before 'edh-m'): see the file
  ['zz-cloud/edh-combat-3.json', cloudEdhCombat3], // edh-combat-3 (Commander lane edh-combat; path order: after edh-combat-1, before edh-mana): see the file
  ['zz-cloud/edh-combat-4.json', cloudEdhCombat4], // edh-combat-4 (Commander lane edh-combat; path order: 'edh-combat-4' sorts after 'edh-combat-2', before 'edh-m'): see the file
  ['zz-cloud/edh-combat-5.json', cloudEdhCombat5], // edh-combat-5 (Commander lane edh-combat; path order: 'edh-combat-5' sorts after 'edh-combat-3', before 'edh-m'): see the file
  ['zz-cloud/edh-combat-6.json', cloudEdhCombat6], // edh-combat-6 (Commander lane edh-combat): see the file
  ['zz-cloud/edh-combat-7.json', cloudEdhCombat7], // edh-combat-7 (Commander lane edh-combat): see the file
  ['zz-cloud/edh-d-1.json', cloudEdhD1], // edh-d-1 (Commander group D, EDHREC ranks 10,001-11,250, code edhd1; path order: after edh-combat-7, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-10.json', cloudEdhD10], // edh-d-10 (Commander group D, EDHREC ranks 10,001-11,250, third pass; code edhd10): see the file
  ['zz-cloud/edh-d-100.json', cloudEdhD100], // edh-d-100 (MUST-FINISH round, EDHREC ranks 5,001-10,000, graveyard-exile-cast; code edhd100; path order: after edh-d-10.json, before edh-d-11.json): see the file
  ['zz-cloud/edh-d-101.json', cloudEdhD101], // edh-d-101 (Commander group D, EDHREC ranks 5,001-10,000, group graveyard-exile-cast; code edhd101; path order: 'edh-d-101' sorts after 'edh-d-10', before 'edh-d-11'): see the file
  ['zz-cloud/edh-d-102.json', cloudEdhD102], // edh-d-102 (must-finish round of the EDHREC band 5,001-10,000, graveyard-exile-cast; code edhd102; path order: after edh-d-10, before edh-d-11): see the file
  ['zz-cloud/edh-d-103.json', cloudEdhD103], // edh-d-103 (Commander group D, EDHREC ranks 10,001-30,000, groups replace-prevent and cost; code edhd103; path order: after edh-d-102, before edh-d-11): see the file
  ['zz-cloud/edh-d-104.json', cloudEdhD104], // edh-d-104 (Commander group D, EDHREC ranks 10,001-30,000, groups exile-play, players-life, sacrifice-destroy, rest 2/2; code edhd104; path order: 'edh-d-104' sorts after 'edh-d-102', before 'edh-d-11'): see the file
  ['zz-cloud/edh-d-105.json', cloudEdhD105], // edh-d-105 (Commander group D, EDHREC top 30,000, groups copy and type-change; code edhd105; path order: after edh-d-102, before edh-d-11): see the file
  ['zz-cloud/edh-d-106.json', cloudEdhD106], // edh-d-106 (Commander group D, EDHREC ranks 10,001-30,000, groups tokens and control; code edhd106; path order: after edh-d-102, before edh-d-11): see the file
  ['zz-cloud/edh-d-107.json', cloudEdhD107], // edh-d-107 (Commander group D, EDHREC ranks 10,001-30,000, groups graveyard 1/3 and 2/3; code edhd107; path order: after edh-d-102, before edh-d-11): see the file
  ['zz-cloud/edh-d-108.json', cloudEdhD108], // edh-d-108 (Commander group D, EDHREC ranks 10,001-30,000, groups graveyard 3/3, vote-secret, dice-random; code edhd108; path order: 'edh-d-108' sorts after 'edh-d-102', before 'edh-d-11'): see the file
  ['zz-cloud/edh-d-109.json', cloudEdhD109], // edh-d-109 (Commander group D, EDHREC ranks 10,001-30,000, groups combat 1/2 and 2/2; code edhd109; path order: after edh-d-102, before edh-d-11): see the file
  ['zz-cloud/edh-d-11.json', cloudEdhD11], // edh-d-11 (Commander group D, EDHREC ranks 11,251-12,500, third pass; code edhd11; path order: 'edh-d-11' sorts after 'edh-d-1', before 'edh-d-2'): whenever one or more players sacrifice one or more creatures (whole batch)
  ['zz-cloud/edh-d-110.json', cloudEdhD110], // edh-d-110 (Commander group D, EDHREC ranks 10,001-30,000, groups library 1/3 and 2/3; code edhd110; path order: 'edh-d-110' sorts after 'edh-d-11', before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-111.json', cloudEdhD111], // edh-d-111 (Commander group D, EDHREC ranks 10,001-30,000, groups library 3/3 and counters 3/3; code edhd111; path order: 'edh-d-111' sorts after 'edh-d-11', before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-112.json', cloudEdhD112], // edh-d-112 (Commander group D, EDHREC ranks 10,001-30,000, groups counters 1/3 and 2/3; code edhd112; path order: 'edh-d-112' sorts after 'edh-d-11', before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-113.json', cloudEdhD113], // edh-d-113 (Commander group D, own round 2026-11-08: the Mastery cycle's "an opponent ... they" and "If that cost wasn't paid"; path order: after 'edh-d-112', before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-115.json', cloudEdhD115], // edh-d-115 (Commander group D, own round 2026-11-10; path order: after 'edh-d-113', before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-116.json', cloudEdhD116], // edh-d-116 (Commander group D, own round 2026-11-10; path order: after 'edh-d-113' (and 'edh-d-115' once merged), before 'edh-d-12'): see the file
  ['zz-cloud/edh-d-118.json', cloudEdhD118], // edh-d-118 (Commander group D, own round 2026-11-10: a delayed trigger on damage dealt by an attacking creature this turn)
  ['zz-cloud/edh-d-119.json', cloudEdhD119], // edh-d-119 (Commander group D, own round 2026-11-10: "gets an additional +N/+N and gains ...")
  ['zz-cloud/edh-d-12.json', cloudEdhD12], // edh-d-12 (Commander group D, EDHREC ranks 12,501-13,750, third pass; code edhd12; path order: after edh-d-1): see the file
  ['zz-cloud/edh-d-120.json', cloudEdhD120], // edh-d-120 (Commander group D, own round 2026-11-10)
  ['zz-cloud/edh-d-121.json', cloudEdhD121], // edh-d-121 (Commander group D, own round 2026-11-10)
  ['zz-cloud/edh-d-13.json', cloudEdhD13], // edh-d-13 (Commander group D, EDHREC ranks 11,251-12,500, fourth pass; code edhd13; path order: 'edh-d-13' sorts after 'edh-d-10', before 'edh-d-2'): see the file
  ['zz-cloud/edh-d-14.json', cloudEdhD14], // edh-d-14 (Commander group D, EDHREC ranks 13,751-15,000, fourth pass; code edhd14; path order: after edh-d-10, before edh-d-2): see the file
  ['zz-cloud/edh-d-15.json', cloudEdhD15], // edh-d-15 (Commander group D, EDHREC ranks 12,501-13,750, fourth pass; code edhd15; path order: after edh-d-10, before edh-d-2): see the file
  ['zz-cloud/edh-d-16.json', cloudEdhD16], // edh-d-16 (Commander group D, EDHREC ranks 12,501-13,750, fifth pass; code edhd16; path order: after edh-d-11, before edh-d-2): dig variants, library position, copy riders
  ['zz-cloud/edh-d-17.json', cloudEdhD17], // edh-d-17 (Commander group D, EDHREC ranks 13,751-15,000, fifth pass; code edhd17; path order: after edh-d-12, before edh-d-2): see the file
  ['zz-cloud/edh-d-19.json', cloudEdhD19], // edh-d-19 (Commander lane vote; code edhd19; path order: after edh-d-16, before edh-d-2): see the file
  ['zz-cloud/edh-d-2.json', cloudEdhD2], // edh-d-2 (Commander lane edh-d, EDHREC ranks 11,251-12,500; path order: after edh-combat-7, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-20.json', cloudEdhD20], // edh-d-20 (Commander group D, lane random: coin flips and "at random"; code edhd20; path order: after edh-d-2): see the file
  ['zz-cloud/edh-d-21.json', cloudEdhD21], // edh-d-21 (Commander group D, lane type-change; code edhd21; path order: after edh-d-2, before edh-d-3): see the file
  ['zz-cloud/edh-d-22.json', cloudEdhD22], // edh-d-22 (Commander group D, lane mana; code edhd22; path order: after edh-d-2, before edh-d-3): mana abilities and spend restrictions
  ['zz-cloud/edh-d-23.json', cloudEdhD23], // edh-d-23 (Commander group D, lane dig; code edhd23; path order: after edh-d-2, before edh-d-3): digs, see the file
  ['zz-cloud/edh-d-24.json', cloudEdhD24], // edh-d-24 (Commander group D, lane attach across the top 20,000; code edhd24; path order: after edh-d-2, before edh-d-3): see the file
  ['zz-cloud/edh-d-25.json', cloudEdhD25], // edh-d-25 (Commander group D, lane combat; code edhd25; path order: after edh-d-2, before edh-d-3): see the file
  ['zz-cloud/edh-d-26.json', cloudEdhD26], // edh-d-26 (Commander group D, lane name-hand, code edhd26; path order: after edh-d-2, before edh-d-3): see the file
  ['zz-cloud/edh-d-27.json', cloudEdhD27], // edh-d-27 (Commander lane vote, second pass; code edhd27; path order: after edh-d-25, before edh-d-3)
  ['zz-cloud/edh-d-28.json', cloudEdhD28], // edh-d-28 (Commander group D, lane random, second pass; code edhd28; path order: after edh-d-2, before edh-d-3): see the file
  ['zz-cloud/edh-d-29.json', cloudEdhD29], // edh-d-29 (Commander group D, lane attach second pass; code edhd29): see the file
  ['zz-cloud/edh-d-3.json', cloudEdhD3], // edh-d-3 (group D, EDHREC ranks 12,501-13,750; path order: 'edh-d' sorts after 'edh-combat', before 'edh-fix'/'edh-mana'): see the file
  ['zz-cloud/edh-d-30.json', cloudEdhD30], // edh-d-30 (Commander lane type-change, second pass; code edhd30; path order: after edh-d-3, before edh-d-4): see the file
  ['zz-cloud/edh-d-31.json', cloudEdhD31], // edh-d-31 (Commander lane mana, second pass; code edhd31; path order: after edh-d-3, before edh-d-4): see the file
  ['zz-cloud/edh-d-32.json', cloudEdhD32], // edh-d-32 (Commander group D, lane pile-open-phase; code edhd32; path order: after edh-d-3, before edh-d-4): opening-hand reveals, piles
  ['zz-cloud/edh-d-33.json', cloudEdhD33], // edh-d-33 (Commander group D, lane name-hand second pass; code edhd33; path order: after edh-d-3, before edh-d-4): see the file
  ['zz-cloud/edh-d-34.json', cloudEdhD34], // edh-d-34 (Commander group D, lane turns-stack; code edhd34; path order: after edh-d-3, before edh-d-4): extra combats and extra turns
  ['zz-cloud/edh-d-35.json', cloudEdhD35], // edh-d-35 (Commander group D, lane dig second pass; code edhd35; path order: after edh-d-25): reveal until N cards, per-permanent reveals, look-any-number digs
  ['zz-cloud/edh-d-36.json', cloudEdhD36], // edh-d-36 (Commander lane counter-modes; code edhd36; path order: after edh-d-3, before edh-d-4): counterspell riders, see the file
  ['zz-cloud/edh-d-37.json', cloudEdhD37], // edh-d-37 (Commander lane lands; code edhd37; path order: after edh-d-3, before edh-d-4): see the file
  ['zz-cloud/edh-d-38.json', cloudEdhD38], // edh-d-38 (Commander lane combat, second pass; code edhd38; path order: after edh-d-3, before edh-d-4): see the file
  ['zz-cloud/edh-d-39.json', cloudEdhD39], // edh-d-39 (Commander lane pile-open-phase, second pass; code edhd39; path order: after edh-d-31, before edh-d-4): see the file
  ['zz-cloud/edh-d-4.json', cloudEdhD4], // edh-d-4 (Commander group D, EDHREC ranks 13,751-15,000; code edhd4; path order: 'edh-d-4' sorts after 'edh-combat-7', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-d-40.json', cloudEdhD40], // edh-d-40 (Commander group D, lane d-leftovers; code edhd40; path order: 'edh-d-40' sorts after 'edh-d-4', before 'edh-d-5'): see the file
  ['zz-cloud/edh-d-41.json', cloudEdhD41], // edh-d-41 (Commander group D, lane d-leftovers-2: attach and type-change leftovers; code edhd41; path order: after edh-d-4, before edh-d-5)
  ['zz-cloud/edh-d-42.json', cloudEdhD42], // edh-d-42 (Commander group D, lane tokens second pass; code edhd42; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-43.json', cloudEdhD43], // edh-d-43 (Commander group D, lane counter-modes second pass; code edhd43; path order: after edh-d-4): see the file
  ['zz-cloud/edh-d-44.json', cloudEdhD44], // edh-d-44 (Commander group D, lane d-leftovers-3; code edhd44; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-45.json', cloudEdhD45], // edh-d-45 (Commander group D, lane cost third pass; code edhd45; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-46.json', cloudEdhD46], // edh-d-46 (Commander lane lands, second pass; code edhd46; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-47.json', cloudEdhD47], // edh-d-47 (Commander lane exchange, second pass; code edhd47; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-48.json', cloudEdhD48], // edh-d-48 (Commander group D, lane counters third pass; code edhd48; path order: after edh-d-4, before edh-d-5): see the file
  ['zz-cloud/edh-d-49.json', cloudEdhD49], // edh-d-49 (Commander lane dice, second pass, group D; code edhd49; path order: after edh-d-41, before edh-d-5): see the file
  ['zz-cloud/edh-d-5.json', cloudEdhD5], // edh-d-5 (Commander EDHREC ranks 13,751-15,000, second pass; code edhd5; path order: 'edh-d-5' sorts after 'edh-combat-7', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-d-50.json', cloudEdhD50], // edh-d-50 (Commander lane next-cast; code edhd50; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-51.json', cloudEdhD51], // edh-d-51 (Commander group D, lane d-rank-1, EDHREC ranks 10,501-12,000; code edhd51; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-52.json', cloudEdhD52], // edh-d-52 (Commander group D, lane d-rank-2 ranks 12,001-13,500; code edhd52; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-53.json', cloudEdhD53], // edh-d-53 (Commander group D, lane d-rank-3; code edhd53; path order: after edh-d-5, before edh-d-6): see the file
];
const TEMPLATE_FILE_LIST_2: readonly (readonly [string, unknown])[] = [
  ['zz-cloud/edh-d-54.json', cloudEdhD54], // edh-d-54 (Commander group D, lane d-rank-4, ranks 18,001-19,500; code edhd54; path order: after edh-d-5, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-55.json', cloudEdhD55], // edh-d-55 (Commander group D, lane d-rank-5; code edhd55; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-56.json', cloudEdhD56], // edh-d-56 (lane d-leftovers-4; code edhd56; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-57.json', cloudEdhD57], // edh-d-57 (Commander group D, lane instead third pass; code edhd57; path order: after edh-d-5.json): see the file
  ['zz-cloud/edh-d-58.json', cloudEdhD58], // edh-d-58 (Commander group D, lane exile-play fourth pass; code edhd58; path order: after edh-d-5): see the file
  ['zz-cloud/edh-d-59.json', cloudEdhD59], // edh-d-59 (Commander group D, lane graveyard fourth pass; code edhd59; path order: after edh-d-5, before edh-d-6): see the file
  ['zz-cloud/edh-d-6.json', cloudEdhD6], // edh-d-6 (Commander EDHREC ranks 10,001-11,250, second pass; path order: after edh-combat-7, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-60.json', cloudEdhD60], // edh-d-60 (Commander group D, lane copy fourth pass; code edhd60; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-61.json', cloudEdhD61], // edh-d-61 (Commander lane transform, second pass; code edhd61; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-62.json', cloudEdhD62], // edh-d-62 (Commander group D, lane commander third pass; code edhd62; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-63.json', cloudEdhD63], // edh-d-63 (Commander group D, lane group-choices; code edhd63; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-64.json', cloudEdhD64], // edh-d-64 (Commander lane each-player, fourth pass; code edhd64; path order: after edh-d-6): see the file
  ['zz-cloud/edh-d-66.json', cloudEdhD66], // edh-d-66 (Commander group D, lane stack-marks, concept round; code edhd66; path order: after edh-d-6, before edh-d-7)
  ['zz-cloud/edh-d-67.json', cloudEdhD67], // edh-d-67 (Commander group D, lane prevent-r2, second pass of prevent; code edhd67; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-68.json', cloudEdhD68], // edh-d-68 (lane time-counters, concept round; code edhd68; path order: after edh-d-6, before edh-d-7): see the file
  ['zz-cloud/edh-d-69.json', cloudEdhD69], // edh-d-69 (Commander group D, lane designations; code edhd69; path order: after edh-d-6.json): see the file
  ['zz-cloud/edh-d-7.json', cloudEdhD7], // edh-d-7 (Commander lane edh-d, EDHREC ranks 12,501-13,750 second pass, code edhd7; path order: 'edh-d-7' sorts after 'edh-combat' and before 'edh-mana-keywords')
  ['zz-cloud/edh-d-70.json', cloudEdhD70], // edh-d-70 (lane player-counters, concept round; code edhd70; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-71.json', cloudEdhD71], // edh-d-71 (Commander group D, concept lane turns-phases; code edhd71; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-72.json', cloudEdhD72], // edh-d-72 (Commander group D, concept lane chosen-qualities; code edhd72; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-73.json', cloudEdhD73], // edh-d-73 (Commander lane face-down, concept round, group D; code edhd73; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-74.json', cloudEdhD74], // edh-d-74 (Commander group D, lane pay-or-else, concept round; code edhd74; path order: after edh-d-7, before edh-d-8)
  ['zz-cloud/edh-d-75.json', cloudEdhD75], // edh-d-75 (Commander group D, lane attack-requirements, concept round; code edhd75; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-76.json', cloudEdhD76], // edh-d-76 (Commander concept lane graveyard-cast; code edhd76; path order: after edh-d-7, before edh-d-8): see the file
  ['zz-cloud/edh-d-77.json', cloudEdhD77], // edh-d-77 (Commander group D, lane exile-links, concept round; code edhd77; path order: after edh-d-7, before edh-d-8)
  ['zz-cloud/edh-d-78.json', cloudEdhD78], // edh-d-78 (Commander group D, lane must-finish-5000; code edhd78; path order: after edh-d-7, before edh-d-8)
  ['zz-cloud/edh-d-79.json', cloudEdhD79], // edh-d-79 (lane must-finish-5000, handed over by A; code edhd79)
  ['zz-cloud/edh-d-8.json', cloudEdhD8], // edh-d-8 (Commander group D, EDHREC ranks 11,251-12,500; code edhd8; path order: after edh-d-4): see the file
  ['zz-cloud/edh-d-80.json', cloudEdhD80], // edh-d-80 (Commander group D, lane must-finish-5000; code edhd80; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-84.json', cloudEdhD84], // edh-d-84 (Commander group D, lane must-finish-5000; code edhd84; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-85.json', cloudEdhD85], // edh-d-85 (Commander group D, ranks 5,001-10,000, group combat; code edhd85; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-86.json', cloudEdhD86], // edh-d-86 (Commander group D, band 5,001-10,000, group combat; code edhd86; path order: after edh-d-8, before edh-d-9)
  ['zz-cloud/edh-d-87.json', cloudEdhD87], // edh-d-87 (Commander group D, band 5,001-10,000, group combat; code edhd87; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-88.json', cloudEdhD88], // edh-d-88 (Commander group D, must-finish band 5,001-10,000, group combat; code edhd88; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-89.json', cloudEdhD89], // edh-d-89 (Commander group D, EDHREC band 5,001-10,000, group combat; code edhd89; path order: after edh-d-8, before edh-d-9): see the file
  ['zz-cloud/edh-d-9.json', cloudEdhD9], // edh-d-9 (Commander group D, EDHREC ranks 13,751-15,000, third pass; code edhd9): see the file
  ['zz-cloud/edh-d-90.json', cloudEdhD90], // edh-d-90 (Commander group D, EDHREC band 5,001-10,000, group combat; code edhd90; path order: after edh-d-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-91.json', cloudEdhD91], // edh-d-91 (Commander group D, EDHREC ranks 5,001-10,000, group combat; code edhd91; path order: after edh-d-9): see the file
  ['zz-cloud/edh-d-92.json', cloudEdhD92], // edh-d-92 (Commander group D, band 5,001-10,000, group counters; code edhd92; path order: after edh-d-9): see the file
  ['zz-cloud/edh-d-93.json', cloudEdhD93], // edh-d-93 (Commander group D, EDHREC ranks 5,001-10,000, group counters; code edhd93; path order: after edh-d-9): see the file
  ['zz-cloud/edh-d-94.json', cloudEdhD94], // edh-d-94 (Commander group D, band 5,001-10,000, group counters part 3; code edhd94; path order: after edh-d-9): see the file
  ['zz-cloud/edh-d-95.json', cloudEdhD95], // edh-d-95 (Commander group D, EDHREC band 5,001-10,000, group counters; code edhd95; path order: after edh-d-9.json): see the file
  ['zz-cloud/edh-d-96.json', cloudEdhD96], // edh-d-96 (MUST-FINISH round, graveyard, exile and cast part 1; code edhd96; path order: after edh-d-9.json, before edh-fix-1.json): see the file
  ['zz-cloud/edh-d-97.json', cloudEdhD97], // edh-d-97 (Commander group D, EDHREC band 5,001-10,000, graveyard-exile-cast part 2; code edhd97; path order: after edh-d-9.json): see the file
  ['zz-cloud/edh-d-98.json', cloudEdhD98], // edh-d-98 (Commander group D, must-finish, group graveyard-exile-cast; code edhd98; path order: after edh-d-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-d-99.json', cloudEdhD99], // edh-d-99 (Commander group D, EDHREC ranks 5,001-10,000, group graveyard-exile-cast; code edhd99; path order: 'edh-d-99' sorts after 'edh-d-9.json', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-1.json', cloudEdhE1], // edh-e-1 (Commander group E, copy group; code edhe1; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-10.json', cloudEdhE10], // edh-e-10 (Commander group E, library 2/3; code edhe10; path order: after edh-d-99, before edh-mana-keywords): see the file
  ['zz-cloud/edh-e-100.json', cloudEdhE100], // edh-e-100 (Commander group E, game cards 1/4; code edhe100; path order: after edh-e-10.json, before edh-e-11)
  ['zz-cloud/edh-e-101.json', cloudEdhE101], // edh-e-101 (group E, 2026-11-08 list; code edhe101; path order: after edh-e-10, before edh-e-11)
  ['zz-cloud/edh-e-102.json', cloudEdhE102 as unknown], // (cast: the array literal of this list is at the limit of TypeScript's union size, TS2590) // edh-e-102 (Commander group E, damage shields; code edhe102; path order: after edh-e-10, before edh-e-11)
  ['zz-cloud/edh-e-104.json', cloudEdhE104], // edh-e-104 (Commander group E; code edhe104; path order: after edh-e-10.json, before edh-e-11)
  ['zz-cloud/edh-e-105.json', cloudEdhE105], // edh-e-105 (Commander group E; code edhe105; path order: 'edh-e-105' sorts after 'edh-e-10', before 'edh-e-11'): see the file
  ['zz-cloud/edh-e-106.json', cloudEdhE106], // edh-e-106 (Commander group E; code edhe106; path order: after edh-e-10, before edh-e-11): see the file
  ['zz-cloud/edh-e-107.json', cloudEdhE107], // edh-e-107 (Commander group E, reveal/cost/protection; code edhe107; path order: after edh-e-10, before edh-e-11)
  ['zz-cloud/edh-e-108.json', cloudEdhE108], // edh-e-108 (Commander group E; code edhe108; path order: after edh-e-10.json, before edh-e-11)
  ['zz-cloud/edh-e-109.json', cloudEdhE109], // edh-e-109 (Commander group E; code edhe109; path order: 'edh-e-109' sorts after 'edh-e-10', before 'edh-e-11')
  ['zz-cloud/edh-e-11.json', cloudEdhE11], // edh-e-11 (Commander group E, group library 3/3; code edhe11): see the file
  ['zz-cloud/edh-e-111.json', cloudEdhE111], // edh-e-111 (code edhe111; path order: 'edh-e-111' sorts after 'edh-e-11', before 'edh-e-12')
  ['zz-cloud/edh-e-112.json', cloudEdhE112], // edh-e-112 (code edhe112)
  ['zz-cloud/edh-e-113.json', cloudEdhE113], // edh-e-113 (Commander group E; code edhe113; path order: after edh-e-11, before edh-e-12)
  ['zz-cloud/edh-e-114.json', cloudEdhE114], // edh-e-114 (Commander group E, reveal-until puts; code edhe114)
  ['zz-cloud/edh-e-115.json', cloudEdhE115], // edh-e-115 (Commander group E, copy-then-cast group; code edhe115; path order: 'edh-e-115' sorts after 'edh-e-11', before 'edh-e-12')
  ['zz-cloud/edh-e-116.json', cloudEdhE116], // edh-e-116 (group E; code edhe116; path order: after edh-e-11, before edh-e-12)
  ['zz-cloud/edh-e-117.json', cloudEdhE117], // edh-e-117 (Commander group E; code edhe117; path order: 'edh-e-117' sorts after 'edh-e-11', before 'edh-e-12'): see the file
  ['zz-cloud/edh-e-118.json', cloudEdhE118], // edh-e-118 (Commander group E, mixed list; code edhe118; path order: 'edh-e-118' sorts after 'edh-e-11', before 'edh-e-12')
  ['zz-cloud/edh-e-119.json', cloudEdhE119], // edh-e-119 (Commander group E; code edhe119; path order: after edh-e-11, before edh-e-12)
  ['zz-cloud/edh-e-12.json', cloudEdhE12], // edh-e-12 (Commander group E, group tokens; code edhe12; path order: after edh-d-99, before edh-fix-1): see the file
  ['zz-cloud/edh-e-120.json', cloudEdhE120], // edh-e-120 (Commander group E, unclaimed cards of lists 83/84/85; code edhe120; path order: after edh-e-12, before edh-e-13)
  ['zz-cloud/edh-e-121.json', cloudEdhE121], // edh-e-121 (Commander group E, unclaimed cards of edh-e-85/-87/-88; code edhe121; path order: 'edh-e-121' sorts after 'edh-e-12', before 'edh-e-13'): see the file
  ['zz-cloud/edh-e-122.json', cloudEdhE122], // edh-e-122 (Commander group E, concepts; code edhe122; path order: after edh-e-12, before edh-e-13)
  ['zz-cloud/edh-e-123.json', cloudEdhE123], // edh-e-123 (Commander group E, unclaimed cards of edh-e-100/102/103; code edhe123; path order: after edh-e-12, before edh-e-13): see the file
  ['zz-cloud/edh-e-124.json', cloudEdhE124], // edh-e-124 (Commander group E, owners of cards put into libraries; code edhe124; path order: 'edh-e-124' sorts after 'edh-e-12.json', before 'edh-e-13')
  ['zz-cloud/edh-e-125.json', cloudEdhE125], // edh-e-125 (Commander group E; code edhe125; path order: 'edh-e-125' sorts after 'edh-e-12', before 'edh-e-13')
  ['zz-cloud/edh-e-126.json', cloudEdhE126], // edh-e-126 (Commander group E, chosen card names; code edhe126; path order: after edh-e-12, before edh-e-13..): see the file
  ['zz-cloud/edh-e-128.json', cloudEdhE128], // edh-e-128 (code edhe128; path order: after edh-e-12, before edh-e-13)
  ['zz-cloud/edh-e-129.json', cloudEdhE129], // edh-e-129 (Commander group E, clash results, Oath family; code edhe129; path order: after edh-e-12, before edh-e-13): see the file
  ['zz-cloud/edh-e-13.json', cloudEdhE13], // edh-e-13 (Commander group E, group counters 1/3; code edhe13; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-130.json', cloudEdhE130], // edh-e-130 (Commander group E; code edhe130; path order: 'edh-e-130' sorts after 'edh-e-13', before 'edh-e-14')
  ['zz-cloud/edh-e-131.json', cloudEdhE131], // edh-e-131 (Commander group E; code edhe131; path order: 'edh-e-131' sorts after 'edh-e-13', before 'edh-e-14')
  ['zz-cloud/edh-e-132.json', cloudEdhE132], // edh-e-132 (Commander group E; code edhe132; path order: 'edh-e-132' sorts after 'edh-e-13', before 'edh-e-14')
  ['zz-cloud/edh-e-134.json', cloudEdhE134], // edh-e-134 (code edhe134; path order: 'edh-e-134' sorts after 'edh-e-13.json', before 'edh-e-14.json')
  ['zz-cloud/edh-e-135.json', cloudEdhE135], // edh-e-135 (Commander group E, lane edh-e-135; code edhe135; path order: after edh-e-13, before edh-e-14)
  ['zz-cloud/edh-e-137.json', cloudEdhE137], // edh-e-137 (Commander group E; code edhe137; path order: after edh-e-13.json, before edh-e-14.json)
  ['zz-cloud/edh-e-138.json', cloudEdhE138], // edh-e-138 (Commander group E, round edh-e-138; code edhe138; path order: after edh-e-13.json, before edh-e-14.json)
  ['zz-cloud/edh-e-139.json', cloudEdhE139], // edh-e-139 (code edhe139; path order: 'edh-e-139' sorts after 'edh-e-13.json', before 'edh-e-14.json')
  ['zz-cloud/edh-e-14.json', cloudEdhE14], // edh-e-14 (Commander group E, group counters 2/3; code edhe14; path order: after edh-d-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-140.json', cloudEdhE140], // edh-e-140 (Commander group E; code edhe140; path order: after edh-e-14, before edh-e-16): see the file
  ['zz-cloud/edh-e-141.json', cloudEdhE141], // edh-e-141 (Commander group E; code edhe141; path order: 'edh-e-141' sorts after 'edh-e-14.json', before 'edh-e-16')
  ['zz-cloud/edh-e-142.json', cloudEdhE142], // edh-e-142 (code edhe142; path order: 'edh-e-142' sorts after 'edh-e-14.json', before 'edh-e-16.json')
  ['zz-cloud/edh-e-143.json', cloudEdhE143], // edh-e-143 (Commander group E; code edhe143; path order: 'edh-e-143' sorts after 'edh-e-14.json', before 'edh-e-16')
  ['zz-cloud/edh-e-144.json', cloudEdhE144], // edh-e-144 (Commander group E, worker lane 144; code edhe144; path order: after edh-e-14, before edh-e-15)
  ['zz-cloud/edh-e-145.json', cloudEdhE145], // edh-e-145 (code edhe145; Commander group E, round edh-e-145)
  ['zz-cloud/edh-e-147.json', cloudEdhE147], // edh-e-147 (Commander group E; code edhe147; path order: after edh-e-145, before edh-e-15)
  ['zz-cloud/edh-e-148.json', cloudEdhE148], // edh-e-148 (code edhe148; Commander group E, round edh-e-148; path order: after edh-e-145, before edh-e-15)
  ['zz-cloud/edh-e-149.json', cloudEdhE149], // edh-e-149 (code edhe149; path order: 'edh-e-149' sorts after 'edh-e-14.json' ids)
  ['zz-cloud/edh-e-151.json', cloudEdhE151], // edh-e-151 (Commander group E, round edh-e-151; code edhe151)
  ['zz-cloud/edh-e-152.json', cloudEdhE152], // edh-e-152 (Commander group E; code edhe152; path order: 'edh-e-152' sorts after 'edh-e-145', before 'edh-e-16')
  ['zz-cloud/edh-e-153.json', cloudEdhE153], // edh-e-153 (Commander group E; code edhe153; path order: after edh-e-145, before edh-e-16)
  ['zz-cloud/edh-e-154.json', cloudEdhE154], // edh-e-154 (code edhe154; Commander group E, round edh-e-154; path order: 'edh-e-154' sorts after 'edh-e-145', before 'edh-e-16')
  ['zz-cloud/edh-e-155.json', cloudEdhE155], // edh-e-155 (Commander group E; code edhe155; path order: 'edh-e-155' sorts after 'edh-e-145', before 'edh-e-16')
  ['zz-cloud/edh-e-156.json', cloudEdhE156], // edh-e-156 (Commander group E, round edh-e-156; code edhe156)
  ['zz-cloud/edh-e-157.json', cloudEdhE157], // edh-e-157 (code edhe157; Commander group E, round edh-e-157)
  ['zz-cloud/edh-e-158.json', cloudEdhE158], // edh-e-158 (code edhe158; Commander group E, round edh-e-158; path order: after edh-e-151, before edh-e-16)
  ['zz-cloud/edh-e-16.json', cloudEdhE16], // edh-e-16 (Commander group E, group cost; code edhe16; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-18.json', cloudEdhE18], // edh-e-18 (Commander group E, group replace-prevent; code edhe18; path order: after edh-d-99, before edh-next-1)
  ['zz-cloud/edh-e-19.json', cloudEdhE19], // edh-e-19 (Commander group E, group combat 1/2; code edhe19; path order: after edh-d-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-20.json', cloudEdhE20], // edh-e-20 (Commander group E, group combat; code edhe20; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-21.json', cloudEdhE21], // edh-e-21 (Commander group E, group mana; code edhe21; path order: 'edh-e-21' sorts after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-22.json', cloudEdhE22], // edh-e-22 (Commander group E, type-change group; code edhe22; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-23.json', cloudEdhE23], // edh-e-23 (Commander group E, group attach; code edhe23; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-24.json', cloudEdhE24], // edh-e-24 (Commander group E): damage watchers, rhystic payments, misc
  ['zz-cloud/edh-e-25.json', cloudEdhE25], // edh-e-25 (Commander group E, group turns-phases; code edhe25; path order: after edh-d-99): see the file
  ['zz-cloud/edh-e-26.json', cloudEdhE26], // edh-e-26 (Commander group E, hand and draw wordings; code edhe26; path order: after edh-d-99, before edh-mana-keywords)
  ['zz-cloud/edh-e-28.json', cloudEdhE28], // edh-e-28 (Commander group E, group enters-leaves; code edhe28; path order: after edh-d-99.json, before edh-next-1.json): see the file
  ['zz-cloud/edh-e-29.json', cloudEdhE29], // edh-e-29 (Commander group E, rest 1/2; code edhe29; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-3.json', cloudEdhE3], // edh-e-3 (Commander group E, dice-random; code edhe3; path order: after edh-d-99, before edh-fix-*): see the file
  ['zz-cloud/edh-e-30.json', cloudEdhE30], // edh-e-30 (Commander group E, round edh-e-30; code edhe30; path order: after edh-d-99, before edh-mana-keywords-1): ticket counters and "put a sticker"
  ['zz-cloud/edh-e-32.json', cloudEdhE32], // edh-e-32 (Commander group E, group copy; code edhe32; path order: after edh-d-99.json, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-33.json', cloudEdhE33], // edh-e-33 (Commander group E, group control; code edhe33; path order: after edh-d-99.json, before edh-next-1.json)
  ['zz-cloud/edh-e-34.json', cloudEdhE34], // edh-e-34 (Commander group E, group dice-random; path order: 'edh-e-34' sorts after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-35.json', cloudEdhE35], // edh-e-35 (group E, group vote-secret; code edhe35; path order: after edh-d-99, before edh-mana-keywords-1): see the file's templates
  ['zz-cloud/edh-e-36.json', cloudEdhE36], // edh-e-36 (Commander group E, second batch, group exile-play; code edhe36; path order: after edh-d-99, before edh-next-1): see the file
  ['zz-cloud/edh-e-37.json', cloudEdhE37], // edh-e-37 (Commander group E, graveyard 1/3; code edhe37; path order: after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-38.json', cloudEdhE38], // edh-e-38 (Commander group E, group graveyard 2/3 second batch; code edhe38; path order: 'edh-e-38' sorts after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-39.json', cloudEdhE39], // edh-e-39 (group E, Commander cards 2026-11-06, group graveyard 3/3; code edhe39): see the file
  ['zz-cloud/edh-e-4.json', cloudEdhE4], // edh-e-4 (Commander group E, group vote-secret: piles, secret choices; code edhe4; path order: after edh-d-99, before edh-next-1): see the file
  ['zz-cloud/edh-e-40.json', cloudEdhE40], // edh-e-40 (Commander group E, library 1/3; code edhe40; path order: after edh-d-99, before edh-next-1): see the file
  ['zz-cloud/edh-e-41.json', cloudEdhE41], // edh-e-41 (Commander group E, group library 2/3; code edhe41; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-42.json', cloudEdhE42], // edh-e-42 (Commander group E, library 3/3; code edhe42; path order: after edh-d-99.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-e-43.json', cloudEdhE43], // edh-e-43 (Commander group E, EDHREC top 30,000, group tokens; code edhe43; path order: after edh-d-99.json, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-44.json', cloudEdhE44], // edh-e-44 (Commander group E, counters 1/2; code edhe44; path order: 'edh-e-44' sorts after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-45.json', cloudEdhE45], // edh-e-45 (Commander group E, second batch, counters 2/2; code edhe45; path order: after edh-d-99, before edh-next-1): see the file
  ['zz-cloud/edh-e-46.json', cloudEdhE46], // edh-e-46 (Commander group E, group cost; code edhe46; path order: 'edh-e-46' sorts after 'edh-d-99', before 'edh-mana-keywords-1')
  ['zz-cloud/edh-e-47.json', cloudEdhE47], // edh-e-47 (group E, group counterspell-modes; code edhe47): see the file
  ['zz-cloud/edh-e-48.json', cloudEdhE48], // edh-e-48 (group E, group replace-prevent; code edhe48)
  ['zz-cloud/edh-e-49.json', cloudEdhE49], // edh-e-49 (Commander group E, group combat 1/2 second batch; code edhe49; path order: after edh-d-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-5.json', cloudEdhE5], // edh-e-5 (Commander group E, group exile-play, code edhe5; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-51.json', cloudEdhE51], // edh-e-51 (Commander group E, group mana second batch; code edhe51; path order: 'edh-e-51' sorts after 'edh-e-5', before 'edh-e-6')
  ['zz-cloud/edh-e-52.json', cloudEdhE52], // edh-e-52 (Commander group E, type-change second batch; code edhe52; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-53.json', cloudEdhE53], // edh-e-53 (Commander group E, group attach second batch; code edhe53; path order: after edh-e-5, before edh-e-6): see the file
  ['zz-cloud/edh-e-54.json', cloudEdhE54], // edh-e-54 (Commander group E, players-life second batch; code edhe54; path order: after edh-e-5, before edh-e-6): see the file
  ['zz-cloud/edh-e-55.json', cloudEdhE55], // edh-e-55 (Commander group E, group turns-phases second batch; code edhe55; path order: after edh-d-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-56.json', cloudEdhE56], // edh-e-56 (Commander group E, second batch, group hand-draw; code edhe56; path order: after edh-e-5, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-57.json', cloudEdhE57], // edh-e-57 (Commander group E, group sacrifice-destroy second batch; code edhe57; path order: after edh-e-5, before edh-e-6): see the file
  ['zz-cloud/edh-e-58.json', cloudEdhE58], // edh-e-58 (Commander group E, second batch, group enters-leaves; code edhe58; path order: after edh-e-5.json, before edh-e-6.json): see the file
  ['zz-cloud/edh-e-59.json', cloudEdhE59], // edh-e-59 (Commander group E): the bite both ways of Stalking Yeti
  ['zz-cloud/edh-e-6.json', cloudEdhE6], // edh-e-6 (Commander group E, graveyard 1/3; code edhe6): see the file
  ['zz-cloud/edh-e-60.json', cloudEdhE60], // edh-e-60 (Commander group E, rest 2/3; code edhe60; path order: after edh-e-6, before edh-e-9)
  ['zz-cloud/edh-e-61.json', cloudEdhE61], // edh-e-61 (Commander group E, group rest 3/3 second batch; code edhe61; path order: after edh-e-6, before edh-e-9)
  ['zz-cloud/edh-e-62.json', cloudEdhE62], // edh-e-62 (Commander group E, groups copy / control / dice-random; code edhe62; path order: after edh-e-6, before edh-e-9)
  ['zz-cloud/edh-e-63.json', cloudEdhE63], // edh-e-63 (Commander group E; code edhe63; path order: after edh-e-6, before edh-e-9)
  ['zz-cloud/edh-e-64.json', cloudEdhE64], // edh-e-64 (Commander group E, groups graveyard; code edhe64): see the file
  ['zz-cloud/edh-e-65.json', cloudEdhE65], // edh-e-65 (Commander group E, graveyard/library; code edhe65; path order: after edh-e-6): see the file
  ['zz-cloud/edh-e-66.json', cloudEdhE66], // edh-e-66 (Commander group E, groups library; tokens; counters; code edhe66; path order: after edh-e-6, before edh-e-9)
  ['zz-cloud/edh-e-67.json', cloudEdhE67], // edh-e-67 (Commander group E, counters/groups; code edhe67; path order: after edh-e-6.json, before edh-e-7)
  ['zz-cloud/edh-e-68.json', cloudEdhE68], // edh-e-68 (Commander group E; code edhe68; path order: 'edh-e-68' sorts after 'edh-e-6', before 'edh-e-9')
  ['zz-cloud/edh-e-69.json', cloudEdhE69], // edh-e-69 (Commander group E, combat etc.; code edhe69): see the file
  ['zz-cloud/edh-e-70.json', cloudEdhE70], // edh-e-70 (Commander group E, Auras; code edhe70; path order: after edh-e-6, before edh-e-8)
  ['zz-cloud/edh-e-71.json', cloudEdhE71], // edh-e-71 (Commander group E, less-played cards; code edhe71; path order: 'edh-e-71' sorts after 'edh-e-6', before 'edh-e-8'): see the file
  ['zz-cloud/edh-e-72.json', cloudEdhE72], // edh-e-72 (Commander group E, EDHREC 30,001-32,341; code edhe72; path order: after edh-e-6, before edh-e-8)
  ['zz-cloud/edh-e-73.json', cloudEdhE73], // edh-e-73 (Commander group E, less-played cards; code edhe73; path order: 'edh-e-73' sorts after 'edh-e-6', before 'edh-e-8'): see the file
  ['zz-cloud/edh-e-74.json', cloudEdhE74], // edh-e-74 (Commander group E, unranked pool; code edhe74; path order: after edh-e-6, before edh-e-8): see the file
  ['zz-cloud/edh-e-75.json', cloudEdhE75], // edh-e-75 (Commander group E, less common paper cards; code edhe75; path order: 'edh-e-75' sorts after 'edh-e-6', before 'edh-e-8')
  ['zz-cloud/edh-e-76.json', cloudEdhE76], // edh-e-76 (group E, less common paper cards; code edhe76; path order: 'edh-e-76' sorts after 'edh-e-6', before 'edh-e-8'): see the file
  ['zz-cloud/edh-e-8.json', cloudEdhE8], // edh-e-8 (Commander group E, group graveyard 3/3; code edhe8; path order: after edh-d-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-e-82.json', cloudEdhE82], // edh-e-82 (Commander group E, third pass over library leftovers; code edhe82; path order: after edh-e-8, before edh-e-9)
  ['zz-cloud/edh-e-83.json', cloudEdhE83], // edh-e-83 (Commander group E, third pass over the leftover of edh-e-67; code edhe83; path order: after edh-d-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-85.json', cloudEdhE85], // edh-e-85 (Commander group E, third pass over the edh-e-68 leftover; code edhe85): see the file
  ['zz-cloud/edh-e-86.json', cloudEdhE86], // edh-e-86 (Commander group E, leftovers; code edhe86; path order: after edh-e-8, before edh-e-9)
  ['zz-cloud/edh-e-87.json', cloudEdhE87], // edh-e-87 (Commander group E; code edhe87; path order: after edh-e-8, before edh-e-9)
  ['zz-cloud/edh-e-88.json', cloudEdhE88], // edh-e-88 (Commander group E, third pass over the edh-e-62 leftover; code edhe88; path order: after edh-e-8, before edh-e-9): see the file
  ['zz-cloud/edh-e-9.json', cloudEdhE9], // edh-e-9 (Commander group E, library 1/3; code edhe9; path order: 'edh-e-9' sorts after 'edh-d-99', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-90.json', cloudEdhE90], // edh-e-90 (Commander group E; code edhe90; path order: 'edh-e-90' sorts after 'edh-e-9'): see the file
  ['zz-cloud/edh-e-91.json', cloudEdhE91], // edh-e-91 (Commander group E, players-life third pass; code edhe91; path order: 'edh-e-91' sorts after 'edh-e-9', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-92.json', cloudEdhE92], // edh-e-92 (Commander group E, leftovers of edh-e-57 and -59; code edhe92; path order: 'edh-e-92' sorts after 'edh-e-9', before 'edh-mana-keywords-1')
  ['zz-cloud/edh-e-93.json', cloudEdhE93], // edh-e-93 (Commander group E, leftovers; code edhe93)
  ['zz-cloud/edh-e-94.json', cloudEdhE94], // edh-e-94 (code edhe94; path order: 'edh-e-94' sorts after 'edh-e-9.json')
  ['zz-cloud/edh-e-95.json', cloudEdhE95], // edh-e-95 (Commander group E, rest of lists 74-76; code edhe95; path order: 'edh-e-95' sorts after 'edh-e-9.json')
  ['zz-cloud/edh-e-96.json', cloudEdhE96], // edh-e-96 (Commander group E, counters/replace leftovers; code edhe96; path order: after edh-e-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-e-97.json', cloudEdhE97], // edh-e-97 (Commander group E, leftovers of lists edh-e-82 and edh-e-84; code edhe97; path order: after edh-e-9): see the file
  ['zz-cloud/edh-e-98.json', cloudEdhE98], // edh-e-98 (Commander group E, leftovers of lists 86-88; code edhe98; path order: 'edh-e-98' sorts after 'edh-e-9', before 'edh-mana-keywords-1'): see the file
  ['zz-cloud/edh-e-99.json', cloudEdhE99], // edh-e-99 (Commander group E, top-30,000 leftovers; code edhe99; path order: after edh-e-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-1.json', cloudEdhF1], // edh-f-1 (Commander group F; code edhf1; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-10.json', cloudEdhF10], // edh-f-10 (Commander group F; code edhf10; path order: after edh-e-99, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-11.json', cloudEdhF11], // edh-f-11 (Commander group F; code edhf11; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-12.json', cloudEdhF12], // edh-f-12 (Commander group F; code edhf12; path order: after edh-e-99 and the earlier edh-f rounds, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-13.json', cloudEdhF13], // edh-f-13 (Commander group F; code edhf13; path order: after edh-e-99, before edh-f-3 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-15.json', cloudEdhF15], // edh-f-15 (Commander group F; code edhf15; path order: after edh-e-99 and edh-f-10, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-16.json', cloudEdhF16], // edh-f-16 (Commander group F; code edhf16; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-17.json', cloudEdhF17], // edh-f-17 (Commander group F; code edhf17; path order: after edh-e-99 and the earlier edh-f rounds, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-19.json', cloudEdhF19], // edh-f-19 (Commander group F, part 4, fourth round; code edhf19; path order: after edh-e-99, before edh-f-4 / edh-f-9 once merged and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-2.json', cloudEdhF2], // edh-f-2 (Commander group F; code edhf2; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-20.json', cloudEdhF20], // edh-f-20 (Commander group F; code edhf20; path order: after edh-e-99, edh-f-10 and edh-f-15, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-21.json', cloudEdhF21], // edh-f-21 (Commander group F; code edhf21; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-22.json', cloudEdhF22], // edh-f-22 (Commander group F; code edhf22; path order: after edh-e-99 and the earlier edh-f rounds, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-25.json', cloudEdhF25], // edh-f-25 (Commander group F; code edhf25; path order: after edh-e-99, edh-f-10, -15, -20, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-26.json', cloudEdhF26], // edh-f-26 (Commander group F; code edhf26; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-27.json', cloudEdhF27], // edh-f-27 (Commander group F; code edhf27; path order: after edh-e-99 and the earlier edh-f rounds, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-28.json', cloudEdhF28], // edh-f-28 (Commander group F; code edhf28; path order: after edh-e-99 and edh-f-13, before edh-f-3 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-3.json', cloudEdhF3], // edh-f-3 (Commander group F; code edhf3; path order: after edh-e-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-30.json', cloudEdhF30], // edh-f-30 (Commander group F; code edhf30; path order: after edh-e-99 and edh-f-10, -15, -20, -25, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-31.json', cloudEdhF31], // edh-f-31 (Commander group F; code edhf31; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-32.json', cloudEdhF32], // edh-f-32 (Commander group F; code edhf32; path order: after edh-e-99 and the earlier edh-f rounds, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-33.json', cloudEdhF33], // edh-f-33 (Commander group F; code edhf33; path order: after edh-e-99, among the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-35.json', cloudEdhF35], // edh-f-35 (Commander group F; code edhf35; path order: after edh-e-99 and edh-f-10 .. -30, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-36.json', cloudEdhF36], // edh-f-36 (Commander group F; code edhf36; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-38.json', cloudEdhF38], // edh-f-38 (Commander group F; code edhf38; path order: after edh-f-3, before edh-f-4 and edh-mana-keywords-1)
  ['zz-cloud/edh-f-39.json', cloudEdhF39], // edh-f-39 (Commander group F, part 4, eighth round; code edhf39; path order: after edh-e-99, among the edh-f files once merged, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-4.json', cloudEdhF4], // edh-f-4 (Commander group F, part 4; code edhf4; path order: after edh-e-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-40.json', cloudEdhF40], // edh-f-40 (Commander group F; code edhf40; path order: after edh-e-99 and edh-f-10 .. -35, before edh-f-5 and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-41.json', cloudEdhF41], // edh-f-41 (Commander group F; code edhf41; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-45.json', cloudEdhF45], // edh-f-45 (Commander group F; code edhf45; path order: after edh-f-4, before edh-f-5): see the file
  ['zz-cloud/edh-f-46.json', cloudEdhF46], // edh-f-46 (Commander group F; code edhf46; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-49.json', cloudEdhF49], // edh-f-49 (Commander group F, part 4, tenth round; code edhf49; path order: after edh-e-99, among the edh-f files once merged, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-5.json', cloudEdhF5], // edh-f-5 (Commander group F, list edh-f-5; code edhf5; path order: after edh-e-99, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-51.json', cloudEdhF51], // edh-f-51 (Commander group F; code edhf51; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-54.json', cloudEdhF54], // edh-f-54 (Commander group F, part 4, eleventh round; code edhf54; path order: after edh-e-99, among the edh-f files once merged, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-59.json', cloudEdhF59], // edh-f-59 (Commander group F, part 4, twelfth round; code edhf59; path order: after edh-f-5, before edh-f-6): see the file
  ['zz-cloud/edh-f-6.json', cloudEdhF6], // edh-f-6 (Commander group F; code edhf6; path order: after edh-e-99, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-64.json', cloudEdhF64], // edh-f-64 (Commander group F, part 4, thirteenth round; code edhf64; path order: after edh-f-6, before edh-f-7): see the file
  ['zz-cloud/edh-f-7.json', cloudEdhF7], // edh-f-7 (Commander group F; code edhf7; path order: after edh-f-2, before edh-mana-keywords-1)
  ['zz-cloud/edh-f-8.json', cloudEdhF8], // edh-f-8 (Commander group F; code edhf8; path order: after edh-e-99 (and edh-f-3), before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-f-9.json', cloudEdhF9], // edh-f-9 (Commander group F, part 4, second round; code edhf9; path order: after edh-e-99 (and edh-f-4 once merged), before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-g-11.json', cloudEdhG11], // edh-g-11 (Commander group B/D; code edhg11; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-g-13.json', cloudEdhG13], // edh-g-13 (Commander group B/D, part 13; code edhg13; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-g-2.json', cloudEdhG2], // edh-g-2 (Commander group B, part 2; code edhg2; path order: after edh-f-9, before edh-mana-keywords-1): the controller of an enchanted creature pays to ignore its ban
  ['zz-cloud/edh-g-5.json', cloudEdhG5], // edh-g-5 (Commander group B/D, part 5; code edhg5; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-g-9.json', cloudEdhG9], // edh-g-9 (Commander group B/D; code edhg9; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-1.json', cloudEdhH1], // edh-h-1 (Commander group F; code edhh1; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-10.json', cloudEdhH10], // edh-h-10 (Commander group F, third wave; code edhh10; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-11.json', cloudEdhH11], // edh-h-11 (Commander group F, third wave; code edhh11; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-12.json', cloudEdhH12], // edh-h-12 (Commander group F, third wave; code edhh12; path order: after the edh-f and edh-g files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-13.json', cloudEdhH13], // edh-h-13 (Commander group F; code edhh13; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-14.json', cloudEdhH14], // edh-h-14 (Commander group F; code edhh14; path order: after the edh-f and edh-g files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-15.json', cloudEdhH15], // edh-h-15 (Commander group F, list edh-h-15; code edhh15; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-16.json', cloudEdhH16], // edh-h-16 (Commander group F, third wave, part 16; code edhh16; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-17.json', cloudEdhH17], // edh-h-17 (Commander group F; code edhh17; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-18.json', cloudEdhH18], // edh-h-18 (Commander group F, part 18; code edhh18; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-19.json', cloudEdhH19], // edh-h-19 (Commander group F; code edhh19; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-2.json', cloudEdhH2], // edh-h-2 (Commander group F; code edhh2; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-20.json', cloudEdhH20], // edh-h-20 (Commander group F, third wave; code edhh20; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-21.json', cloudEdhH21], // edh-h-21 (Commander group F; code edhh21; path order: after the edh-f files (and edh-h-1 once merged), before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-23.json', cloudEdhH23], // edh-h-23 (Commander group F, third wave; code edhh23; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-24.json', cloudEdhH24], // edh-h-24 (Commander group F; code edhh24; path order: after the edh-f files, before edh-h-4 once merged and edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-25.json', cloudEdhH25], // edh-h-25 (Commander group F, third wave; code edhh25; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-26.json', cloudEdhH26], // edh-h-26 (Commander group F; code edhh26; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-27.json', cloudEdhH27], // edh-h-27 (Commander group F; code edhh27; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-28.json', cloudEdhH28], // edh-h-28 (Commander group F; code edhh28; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-29.json', cloudEdhH29], // edh-h-29 (Commander group F, third wave; code edhh29; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-3.json', cloudEdhH3], // edh-h-3 (Commander group F, third wave; code edhh3; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-30.json', cloudEdhH30], // edh-h-30 (Commander group F, third wave; code edhh30; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-31.json', cloudEdhH31], // edh-h-31 (Commander group F, third wave; code edhh31; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-33.json', cloudEdhH33], // edh-h-33 (Commander group F; code edhh33; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-34.json', cloudEdhH34], // edh-h-34 (Commander group F; code edhh34; path order: after the edh-f, edh-g and earlier edh-h files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-35.json', cloudEdhH35], // edh-h-35 (Commander group F, list edh-h-15, second round; code edhh35; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-36.json', cloudEdhH36], // edh-h-36 (Commander group F, third wave, part 16; code edhh36; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-37.json', cloudEdhH37], // edh-h-37 (Commander group F; code edhh37; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-38.json', cloudEdhH38], // edh-h-38 (Commander group F, part 18, second round; code edhh38; path order: after the edh-f and edh-h-18 files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-39.json', cloudEdhH39], // edh-h-39 (Commander group F; code edhh39; path order: after edh-f-9 and edh-h-19, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-4.json', cloudEdhH4], // edh-h-4 (Commander group F; code edhh4; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-40.json', cloudEdhH40], // edh-h-40 (Commander group F, third wave; code edhh40; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-43.json', cloudEdhH43], // edh-h-43 (Commander group F, third wave; code edhh43; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-45.json', cloudEdhH45], // edh-h-45 (Commander group F, third wave; code edhh45; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-49.json', cloudEdhH49], // edh-h-49 (Commander group F, third wave; code edhh49; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-5.json', cloudEdhH5], // edh-h-5 (Commander group F, third wave; code edhh5; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-54.json', cloudEdhH54], // edh-h-54 (Commander group F; code edhh54; path order: after the edh-f, edh-g and earlier edh-h files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-57.json', cloudEdhH57], // edh-h-57 (Commander group F; code edhh57; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-6.json', cloudEdhH6], // edh-h-6 (Commander group F; code edhh6; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-60.json', cloudEdhH60], // edh-h-60 (Commander group F, third wave; code edhh60; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-65.json', cloudEdhH65], // edh-h-65 (Commander group F, third wave; code edhh65; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-68.json', cloudEdhH68], // edh-h-68 (Commander group F; code edhh68; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-69.json', cloudEdhH69], // edh-h-69 (Commander group F, third wave; code edhh69; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-7.json', cloudEdhH7], // edh-h-7 (Commander group F; code edhh7; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-71.json', cloudEdhH71], // edh-h-71 (Commander group F, third wave; code edhh71; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-74.json', cloudEdhH74], // edh-h-74 (Commander group F; code edhh74; path order: after edh-h-7, before edh-h-8)
  ['zz-cloud/edh-h-77.json', cloudEdhH77], // edh-h-77 (Commander group F; code edhh77; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-8.json', cloudEdhH8], // edh-h-8 (Commander group F; code edhh8; path order: after the edh-f and edh-g files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-85.json', cloudEdhH85], // edh-h-85 (Commander group F, third wave; code edhh85; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-h-9.json', cloudEdhH9], // edh-h-9 (Commander group F, third wave; code edhh9; path order: after the edh-f files, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-h-97.json', cloudEdhH97], // edh-h-97 (Commander group F; code edhh97; path order: after the edh-f files and edh-h-77, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-1.json', cloudEdhJ1], // edh-j-1 (Commander group B/D, part 1; code edhj1; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-101.json', cloudEdhJ101], // edh-j-101 (code edhj101; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-102.json', cloudEdhJ102], // edh-j-102 (Commander group B/D, part 2; code edhj102; path order: alphabetical, after edh-j-1.json)
  ['zz-cloud/edh-j-103.json', cloudEdhJ103], // edh-j-103 (Commander worker, round edh-j-103; code edhj103; path order: after edh-j-1, before edh-j-12)
  ['zz-cloud/edh-j-104.json', cloudEdhJ104], // edh-j-104 (Commander worker 104; code edhj104; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-105.json', cloudEdhJ105], // edh-j-105 (code edhj105; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-106.json', cloudEdhJ106], // edh-j-106 (Commander worker 106; code edhj106; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-107.json', cloudEdhJ107], // edh-j-107 (Commander worker 107; code edhj107; path order: after edh-j-1, before edh-j-12)
  ['zz-cloud/edh-j-108.json', cloudEdhJ108], // edh-j-108 (code edhj108)
  ['zz-cloud/edh-j-109.json', cloudEdhJ109], // edh-j-109 (Commander worker 109; code edhj109; path order: after edh-j-1, before edh-j-12)
  ['zz-cloud/edh-j-11.json', cloudEdhJ11], // edh-j-11 (Commander group B/D, part 11; code edhj11; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-110.json', cloudEdhJ110], // edh-j-110 (Commander group B/D, part 110; code edhj110; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-112.json', cloudEdhJ112], // edh-j-112 (Commander group B/D, part 112; code edhj112; path order: after edh-j-11, before edh-j-12)
  ['zz-cloud/edh-j-114.json', cloudEdhJ114], // edh-j-114 (code edhj114): path order: after edh-j-11, before edh-j-12: see the file
  ['zz-cloud/edh-j-115.json', cloudEdhJ115], // edh-j-115 (Commander group B/D, worker J; code edhj115; path order: after edh-j-11, before edh-j-12)
  ['zz-cloud/edh-j-116.json', cloudEdhJ116], // edh-j-116 (code edhj116; path order: after edh-j-11, before edh-j-12)
  ['zz-cloud/edh-j-117.json', cloudEdhJ117], // edh-j-117 (Commander group B/D, part 17 round 1, code edhj117; path order: after edh-f-*, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-118.json', cloudEdhJ118], // edh-j-118 (code edhj118; path order: after edh-j-11)
  ['zz-cloud/edh-j-12.json', cloudEdhJ12], // edh-j-12 (code edhj12; Commander lane edh-j, round edh-j-12; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-13.json', cloudEdhJ13], // edh-j-13 (Commander group B/D, round edh-j-13; code edhj13; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-14.json', cloudEdhJ14], // edh-j-14 (Commander round; code edhj14; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-16.json', cloudEdhJ16], // edh-j-16 (Commander worker J16; code edhj16; path order: after the edh-f files, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-161.json', cloudEdhJ161], // edh-j-161 (code edhj161; path order: after edh-j-16, before edh-j-17)
  ['zz-cloud/edh-j-162.json', cloudEdhJ162], // edh-j-162 (Commander worker 162; code edhj162; path order: after edh-j-16, before edh-j-17): see the file
  ['zz-cloud/edh-j-163.json', cloudEdhJ163], // edh-j-163 (Commander worker, list edh-g-10; code edhj163; path order: after edh-j-16, before edh-j-17)
  ['zz-cloud/edh-j-164.json', cloudEdhJ164], // edh-j-164 (Commander worker 164; code edhj164): see the file
  ['zz-cloud/edh-j-165.json', cloudEdhJ165], // edh-j-165 (Commander worker 165; code edhj165; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-166.json', cloudEdhJ166], // edh-j-166 (Commander worker B/D; code edhj166; path order: after edh-j-1*, before edh-j-55)
  ['zz-cloud/edh-j-168.json', cloudEdhJ168], // edh-j-168 (code edhj168; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-169.json', cloudEdhJ169], // edh-j-169 (Commander group B/D, round 169, code edhj169; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-170.json', cloudEdhJ170], // edh-j-170 (Commander worker J170; code edhj170; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-171.json', cloudEdhJ171], // edh-j-171 (Commander worker; code edhj171; path order: after edh-j-16)
  ['zz-cloud/edh-j-174.json', cloudEdhJ174], // edh-j-174 (code edhj174)
  ['zz-cloud/edh-j-176.json', cloudEdhJ176], // edh-j-176 (code edhj176; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-177.json', cloudEdhJ177], // edh-j-177 (code edhj177; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-178.json', cloudEdhJ178], // edh-j-178 (code edhj178; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-179.json', cloudEdhJ179], // edh-j-179 (Commander worker 179; code edhj179; path order: after edh-j-16, before edh-j-18)
  ['zz-cloud/edh-j-18.json', cloudEdhJ18], // edh-j-18 (Commander worker 18; code edhj18; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-185.json', cloudEdhJ185], // edh-j-185 (Commander worker 185; code edhj185; path order: after edh-j-18, before edh-j-19)
  ['zz-cloud/edh-j-187.json', cloudEdhJ187], // edh-j-187 (Commander group B/D, code edhj187; see the file)
  ['zz-cloud/edh-j-19.json', cloudEdhJ19], // edh-j-19 (Commander worker 19; code edhj19; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-20.json', cloudEdhJ20], // edh-j-20 (Commander group B/D, part 20; code edhj20; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-21.json', cloudEdhJ21], // edh-j-21 (Commander group B/D, part 1, second round; code edhj21; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-24.json', cloudEdhJ24], // edh-j-24 (Commander group B/D, part 4, round 2; code edhj24; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-28.json', cloudEdhJ28], // edh-j-28 (Commander worker K=8, EDHREC top 30,000 leftovers; code edhj28; path order: after edh-f-9.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-j-3.json', cloudEdhJ3], // edh-j-3 (Commander group B/D, part 3, first round; code edhj3; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-301.json', cloudEdhJ301], // edh-j-301 (code edhj301; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-302.json', cloudEdhJ302], // edh-j-302 (code edhj302; path order: after edh-j-3, before edh-j-34): you get {TK}{TK}, put a sticker of any kind on a permanent you own
  ['zz-cloud/edh-j-303.json', cloudEdhJ303], // edh-j-303 (code edhj303; path order: after edh-j-3.json, before edh-j-34.json): an opponent casts a spell or activates an ability
  ['zz-cloud/edh-j-304.json', cloudEdhJ304], // edh-j-304 (Commander replacement worker; code edhj304; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-305.json', cloudEdhJ305], // edh-j-305 (code edhj305; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-309.json', cloudEdhJ309], // edh-j-309 (code edhj309; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-310.json', cloudEdhJ310], // edh-j-310 (Commander replacement worker; code edhj310; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-311.json', cloudEdhJ311], // edh-j-311 (Commander worker 18 round 1, code edhj311; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-312.json', cloudEdhJ312], // edh-j-312 (code edhj312; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-313.json', cloudEdhJ313], // edh-j-313 (code edhj313; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-314.json', cloudEdhJ314], // edh-j-314 (Commander replacement worker of B/D, code edhj314; path order: after edh-j-3, before edh-j-34): a target-dependent cost increase on a cast permission
  ['zz-cloud/edh-j-315.json', cloudEdhJ315], // edh-j-315 (Commander replacement worker 315, code edhj315; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-316.json', cloudEdhJ316], // edh-j-316 (Commander group B/D, replacement worker; code edhj316; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-317.json', cloudEdhJ317], // edh-j-317 (code edhj317; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-318.json', cloudEdhJ318], // edh-j-318 (Commander worker 318; code edhj318)
  ['zz-cloud/edh-j-319.json', cloudEdhJ319], // edh-j-319 (code edhj319; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-320.json', cloudEdhJ320], // edh-j-320 (Commander replacement worker, K=8; code edhj320; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-322.json', cloudEdhJ322], // edh-j-322 (Commander replacement worker 6, round 1; code edhj322; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-323.json', cloudEdhJ323], // edh-j-323 (replacement round of group B/D; code edhj323)
  ['zz-cloud/edh-j-324.json', cloudEdhJ324], // edh-j-324 (Commander replacement worker, round edh-j-324; code edhj324; path order: after edh-j-3x, before edh-j-34)
  ['zz-cloud/edh-j-326.json', cloudEdhJ326], // edh-j-326 (Commander worker, lane G; code edhj326; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-327.json', cloudEdhJ327], // edh-j-327 (Commander replacement worker; code edhj327; path order: after edh-j-3, before edh-j-34): ordered choice
  ['zz-cloud/edh-j-328.json', cloudEdhJ328], // edh-j-328 (Commander worker 328; code edhj328; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-329.json', cloudEdhJ329], // edh-j-329 (code edhj329; path order: after edh-j-3, before edh-j-34)
  ['zz-cloud/edh-j-330.json', cloudEdhJ330], // edh-j-330 (Commander worker j9, code edhj330; path order: after edh-j-3): plural becomes with a color, put into exile trigger
  ['zz-cloud/edh-j-332.json', cloudEdhJ332], // edh-j-332 (code edhj332; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-333.json', cloudEdhJ333], // edh-j-333 (code edhj333; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-334.json', cloudEdhJ334], // edh-j-334 (Commander replacement worker; code edhj334; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-335.json', cloudEdhJ335], // edh-j-335 (code edhj335; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-336.json', cloudEdhJ336], // edh-j-336 (code edhj336; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-337.json', cloudEdhJ337], // edh-j-337 (code edhj337; path order: after edh-j-328, before edh-j-34)
  ['zz-cloud/edh-j-338.json', cloudEdhJ338], // edh-j-338 (Commander worker 338; code edhj338)
  ['zz-cloud/edh-j-34.json', cloudEdhJ34], // edh-j-34 (Commander round; code edhj34; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-341.json', cloudEdhJ341], // edh-j-341 (Commander worker 341; code edhj341; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-342.json', cloudEdhJ342], // edh-j-342 (code edhj342; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-344.json', cloudEdhJ344], // edh-j-344 (code edhj344; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-345.json', cloudEdhJ345], // edh-j-345 (code edhj345; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-346.json', cloudEdhJ346], // edh-j-346 (replacement worker; code edhj346; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-347.json', cloudEdhJ347], // edh-j-347 (code edhj347; path order: after edh-j-34.json, before edh-j-35)
  ['zz-cloud/edh-j-348.json', cloudEdhJ348], // edh-j-348 (Commander replacement worker; code edhj348; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-349.json', cloudEdhJ349], // edh-j-349 (code edhj349; path order: after edh-j-34, before edh-j-35)
  ['zz-cloud/edh-j-35.json', cloudEdhJ35], // edh-j-35 (Commander group B/D, part 15 round 2, code edhj35; path order: after edh-f-*, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-350.json', cloudEdhJ350], // edh-j-350 (Commander replacement worker; code edhj350; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-352.json', cloudEdhJ352], // edh-j-352 (code edhj352; path order: after edh-j-35.json, before edh-j-36)
  ['zz-cloud/edh-j-353.json', cloudEdhJ353], // edh-j-353 (Commander replacement worker 353; code edhj353; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-354.json', cloudEdhJ354], // edh-j-354 (code edhj354; path order: after edh-j-35.json, before edh-j-38.json)
  ['zz-cloud/edh-j-355.json', cloudEdhJ355], // edh-j-355 (code edhj355; path order: after edh-j-35.json, before edh-j-38.json): until-duration becomes a creature in addition, put any number face down, they're 5/5 artifact creatures
  ['zz-cloud/edh-j-356.json', cloudEdhJ356], // edh-j-356 (code edhj356; path order: after edh-j-35, before edh-j-38): grant and pump per differently named dungeon completed
  ['zz-cloud/edh-j-357.json', cloudEdhJ357], // edh-j-357 (code edhj357; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-358.json', cloudEdhJ358], // edh-j-358 (code edhj358; path order: after edh-j-35, before edh-j-4)
  ['zz-cloud/edh-j-359.json', cloudEdhJ359], // edh-j-359 (replacement round of group B/D; code edhj359; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-360.json', cloudEdhJ360], // edh-j-360 (Commander worker 360; code edhj360)
  ['zz-cloud/edh-j-361.json', cloudEdhJ361], // edh-j-361 (code edhj361; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-362.json', cloudEdhJ362], // edh-j-362 (Commander replacement worker; code edhj362; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-363.json', cloudEdhJ363], // edh-j-363 (code edhj363; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-364.json', cloudEdhJ364], // edh-j-364 (code edhj364; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-365.json', cloudEdhJ365], // edh-j-365 (Commander replacement worker; code edhj365; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-366.json', cloudEdhJ366], // edh-j-366 (code edhj366; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-367.json', cloudEdhJ367], // edh-j-367 (Commander worker J367; code edhj367)
  ['zz-cloud/edh-j-368.json', cloudEdhJ368], // edh-j-368 (code edhj368; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-370.json', cloudEdhJ370], // edh-j-370 (Commander replacement worker; code edhj370; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-371.json', cloudEdhJ371], // edh-j-371 (code edhj371; path order: after edh-j-350, before edh-j-38)
  ['zz-cloud/edh-j-372.json', cloudEdhJ372], // edh-j-372 (Commander replacement worker; code edhj372; path order: after edh-j-350, before edh-j-38)
  ['zz-cloud/edh-j-373.json', cloudEdhJ373], // edh-j-373 (code edhj373; path order: after edh-j-350, before edh-j-38)
  ['zz-cloud/edh-j-375.json', cloudEdhJ375], // edh-j-375 (Commander replacement worker; code edhj375; path order: after edh-j-350.json, before edh-j-38.json)
  ['zz-cloud/edh-j-377.json', cloudEdhJ377], // edh-j-377 (code edhj377; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-379.json', cloudEdhJ379], // edh-j-379 (code edhj379; path order: after edh-j-35, before edh-j-38)
  ['zz-cloud/edh-j-38.json', cloudEdhJ38], // edh-j-38 (Commander worker 18, second round; code edhj38; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-380.json', cloudEdhJ380], // edh-j-380 (code edhj380; path order: after edh-j-350, before edh-j-38)
  ['zz-cloud/edh-j-381.json', cloudEdhJ381], // edh-j-381 (Commander group B/D, replacement worker; code edhj381; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-383.json', cloudEdhJ383], // edh-j-383 (Commander group B/D, worker J; code edhj383; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-384.json', cloudEdhJ384], // edh-j-384 (code edhj384; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-385.json', cloudEdhJ385], // edh-j-385 (Commander replacement worker; code edhj385; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-386.json', cloudEdhJ386], // edh-j-386 (code edhj386; path order by name)
  ['zz-cloud/edh-j-387.json', cloudEdhJ387], // edh-j-387 (code edhj387; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-388.json', cloudEdhJ388], // edh-j-388 (code edhj388)
  ['zz-cloud/edh-j-389.json', cloudEdhJ389], // edh-j-389 (code edhj389; path order: after edh-j-38.json, before edh-j-4): copy the other card exiled with ~ and cast it free
  ['zz-cloud/edh-j-390.json', cloudEdhJ390], // edh-j-390 (code edhj390; path order: after edh-j-38.json, before edh-j-4.json)
  ['zz-cloud/edh-j-392.json', cloudEdhJ392], // edh-j-392 (Commander replacement worker; code edhj392; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-393.json', cloudEdhJ393], // edh-j-393 (code edhj393; path order: after edh-j-38.json, before edh-j-4.json)
  ['zz-cloud/edh-j-394.json', cloudEdhJ394], // edh-j-394 (code edhj394; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-395.json', cloudEdhJ395], // edh-j-395 (code edhj395; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-396.json', cloudEdhJ396], // edh-j-396 (Commander replacement worker 396; code edhj396)
  ['zz-cloud/edh-j-397.json', cloudEdhJ397], // edh-j-397 (code edhj397; path order: after edh-j-38, before edh-j-4)
  ['zz-cloud/edh-j-4.json', cloudEdhJ4], // edh-j-4 (Commander group B/D, part 4; code edhj4; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-40.json', cloudEdhJ40], // edh-j-40 (Commander group B/D, part 20; code edhj40; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-400.json', cloudEdhJ400], // edh-j-400 (code edhj400; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-401.json', cloudEdhJ401], // edh-j-401 (replacement round of group B/D; code edhj401; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-403.json', cloudEdhJ403], // edh-j-403 (code edhj403; path order: after edh-j-40.json, before edh-j-5)
  ['zz-cloud/edh-j-405.json', cloudEdhJ405], // edh-j-405 (code edhj405; path order: after edh-j-40)
  ['zz-cloud/edh-j-406.json', cloudEdhJ406], // edh-j-406 (code edhj406; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-408.json', cloudEdhJ408], // edh-j-408 (Commander replacement worker, code edhj408; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-409.json', cloudEdhJ409], // edh-j-409 (code edhj409; path order: after edh-j-40.json, before edh-j-5.json)
  ['zz-cloud/edh-j-410.json', cloudEdhJ410], // edh-j-410 (code edhj410; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-411.json', cloudEdhJ411], // edh-j-411 (code edhj411; path order: after edh-j-410.json, before edh-j-5.json)
  ['zz-cloud/edh-j-413.json', cloudEdhJ413], // edh-j-413 (code edhj413; path order: after edh-j-40)
  ['zz-cloud/edh-j-415.json', cloudEdhJ415], // edh-j-415 (code edhj415; path order: after edh-j-40.json, before edh-j-5.json)
  ['zz-cloud/edh-j-416.json', cloudEdhJ416], // edh-j-416 (code edhj416; path order: after edh-j-40.json, before edh-j-5): tap up to one chosen object, the reflexive trigger per opponent
  ['zz-cloud/edh-j-417.json', cloudEdhJ417], // edh-j-417 (code edhj417; path order: after edh-j-410.json, before edh-j-5.json)
  ['zz-cloud/edh-j-418.json', cloudEdhJ418], // edh-j-418 (code edhj418; path order: after edh-j-410, before edh-j-5)
  ['zz-cloud/edh-j-420.json', cloudEdhJ420], // edh-j-420 (code edhj420; path order: after edh-j-410, before edh-j-5)
  ['zz-cloud/edh-j-421.json', cloudEdhJ421], // edh-j-421 (Commander replacement worker; code edhj421; path order: after edh-j-40, before edh-j-5)
  ['zz-cloud/edh-j-422.json', cloudEdhJ422], // edh-j-422 (code edhj422; path order: after edh-j-410, before edh-j-5)
  ['zz-cloud/edh-j-424.json', cloudEdhJ424], // edh-j-424 (code edhj424)
  ['zz-cloud/edh-j-443.json', cloudEdhJ443], // edh-j-443 (code edhj443)
  ['zz-cloud/edh-j-5.json', cloudEdhJ5], // edh-j-5 (Commander worker 5, EDHREC ranks 10,001-30,000; code edhj5; path order: after edh-f-9, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-501.json', cloudEdhJ501], // edh-j-501 (code edhj501; path order: after edh-j-5, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-502.json', cloudEdhJ502], // edh-j-502 (code edhj502; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-503.json', cloudEdhJ503], // edh-j-503 (Commander replacement worker 503; code edhj503; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-504.json', cloudEdhJ504], // edh-j-504 (code edhj504; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-505.json', cloudEdhJ505], // edh-j-505 (code edhj505; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-506.json', cloudEdhJ506], // edh-j-506 (replacement round of group B/D; code edhj506; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-507.json', cloudEdhJ507], // edh-j-507 (Commander replacement worker, K=15; code edhj507; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-508.json', cloudEdhJ508], // edh-j-508 (code edhj508; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-509.json', cloudEdhJ509], // edh-j-509 (code edhj509; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-510.json', cloudEdhJ510], // edh-j-510 (code edhj510; path order: after edh-j-5, before edh-j-6)
  ['zz-cloud/edh-j-512.json', cloudEdhJ512], // edh-j-512 (code edhj512; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-513.json', cloudEdhJ513], // edh-j-513 (code edhj513; path order: after edh-j-5.json)
  ['zz-cloud/edh-j-514.json', cloudEdhJ514], // edh-j-514 (code edhj514; path order: after edh-j-5.json, before edh-j-55.json)
  ['zz-cloud/edh-j-515.json', cloudEdhJ515], // edh-j-515 (Commander replacement worker; code edhj515; path order: after edh-j-510, before edh-j-521)
  ['zz-cloud/edh-j-516.json', cloudEdhJ516], // edh-j-516 (code edhj516; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-517.json', cloudEdhJ517], // edh-j-517 (Commander replacement worker; code edhj517; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-518.json', cloudEdhJ518], // edh-j-518 (replacement round of group B/D; code edhj518; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-519.json', cloudEdhJ519], // edh-j-519 (replacement round of group B/D; code edhj519; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-521.json', cloudEdhJ521], // edh-j-521 (Commander replacement worker; code edhj521; path order: after edh-j-5, before edh-j-55)
  ['zz-cloud/edh-j-530.json', cloudEdhJ530], // edh-j-530 (code edhj530; path order: after edh-j-5, before edh-j-6)
  ['zz-cloud/edh-j-55.json', cloudEdhJ55], // edh-j-55 (Commander group B/D, part 15 round 3, code edhj55; path order: after edh-f-*, before edh-mana-keywords-1): see the file
  ['zz-cloud/edh-j-601.json', cloudEdhJ601], // edh-j-601 (Commander replacement worker 601; code edhj601; path order: after edh-j-6x..., before edh-j-7)
  ['zz-cloud/edh-j-602.json', cloudEdhJ602], // edh-j-602 (Commander group B/D, part 12; code edhj602; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-603.json', cloudEdhJ603], // edh-j-603 (code edhj603; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-605.json', cloudEdhJ605], // edh-j-605 (code edhj605; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-606.json', cloudEdhJ606], // edh-j-606 (code edhj606; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-607.json', cloudEdhJ607], // edh-j-607 (code edhj607; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-608.json', cloudEdhJ608], // edh-j-608 (code edhj608; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-609.json', cloudEdhJ609], // edh-j-609 (Commander replacement worker 609; code edhj609; path order: after edh-j-55, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-610.json', cloudEdhJ610], // edh-j-610 (replacement round of group B/D; code edhj610; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-611.json', cloudEdhJ611], // edh-j-611 (code edhj611)
  ['zz-cloud/edh-j-612.json', cloudEdhJ612], // edh-j-612 (code edhj612; path order: after edh-j-6, before edh-j-7)
  ['zz-cloud/edh-j-614.json', cloudEdhJ614], // edh-j-614 (code edhj614; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-615.json', cloudEdhJ615], // edh-j-615 (code edhj615; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-616.json', cloudEdhJ616], // edh-j-616 (code edhj616; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-617.json', cloudEdhJ617], // edh-j-617 (code edhj617; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-619.json', cloudEdhJ619], // edh-j-619 (Commander replacement worker; code edhj619; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-620.json', cloudEdhJ620], // edh-j-620 (code edhj620; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-661.json', cloudEdhJ661], // edh-j-661 (code edhj661; path order: after edh-j-6*, before edh-j-7)
  ['zz-cloud/edh-j-662.json', cloudEdhJ662], // edh-j-662 (Commander replacement worker 662, code edhj662; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-663.json', cloudEdhJ663], // edh-j-663 (code edhj663; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-664.json', cloudEdhJ664], // edh-j-664 (code edhj664; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-665.json', cloudEdhJ665], // edh-j-665 (code edhj665; path order: before edh-j-7)
  ['zz-cloud/edh-j-666.json', cloudEdhJ666], // edh-j-666
  ['zz-cloud/edh-j-667.json', cloudEdhJ667], // edh-j-667 (replacement round of group B/D; code edhj667; path order: after edh-j-55, before edh-j-7)
  ['zz-cloud/edh-j-670.json', cloudEdhJ670], // edh-j-670 (code edhj670; path order: before edh-j-7)
  ['zz-cloud/edh-j-671.json', cloudEdhJ671], // edh-j-671 (Commander replacement worker 671; code edhj671)
  ['zz-cloud/edh-j-672.json', cloudEdhJ672], // edh-j-672 (code edhj672; path order: after edh-j-602, before edh-j-7)
  ['zz-cloud/edh-j-673.json', cloudEdhJ673], // edh-j-673 (replacement round of group B/D; code edhj673; path order: after edh-j-602, before edh-j-7)
  ['zz-cloud/edh-j-674.json', cloudEdhJ674], // edh-j-674 (Commander replacement worker of B/D; code edhj674; path order: after edh-j-616, before edh-j-7)
  ['zz-cloud/edh-j-675.json', cloudEdhJ675], // edh-j-675 (replacement round of group B/D; code edhj675; path order: after edh-j-602, before edh-j-7)
  ['zz-cloud/edh-j-682.json', cloudEdhJ682], // edh-j-682 (Commander replacement worker 682, code edhj682; path order: after edh-j-602, before edh-j-7)
  ['zz-cloud/edh-j-7.json', cloudEdhJ7], // edh-j-7 (Commander effort, worker J7; code edhj7; path order: after edh-f-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-j-721.json', cloudEdhJ721], // edh-j-721 (code edhj721)
  ['zz-cloud/edh-j-722.json', cloudEdhJ722], // edh-j-722 (code edhj722; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-727.json', cloudEdhJ727], // edh-j-727 (code edhj727; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-728.json', cloudEdhJ728], // edh-j-728 (code edhj728; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-732.json', cloudEdhJ732], // edh-j-732
  ['zz-cloud/edh-j-734.json', cloudEdhJ734], // edh-j-734 (code edhj734; path order: after edh-j-7.json)
  ['zz-cloud/edh-j-736.json', cloudEdhJ736], // edh-j-736 (code edhj736; path order: after edh-j-7.json, before edh-j-8.json)
  ['zz-cloud/edh-j-737.json', cloudEdhJ737], // edh-j-737 (code edhj737; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-738.json', cloudEdhJ738], // edh-j-738 (code edhj738; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-742.json', cloudEdhJ742], // edh-j-742 (code edhj742)
  ['zz-cloud/edh-j-744.json', cloudEdhJ744], // edh-j-744 (code edhj744; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-747.json', cloudEdhJ747], // edh-j-747 (code edhj747; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-752.json', cloudEdhJ752], // edh-j-752
  ['zz-cloud/edh-j-753.json', cloudEdhJ753], // edh-j-753 (code edhj753; path order: after edh-j-7, before edh-j-8)
  ['zz-cloud/edh-j-8.json', cloudEdhJ8], // edh-j-8 (Commander worker H8, EDHREC top 30,000 leftovers; code edhj8; path order: after edh-f-9.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-j-9.json', cloudEdhJ9], // edh-j-9 (Commander worker H, lane G; code edhj9; path order: after edh-f-9, before edh-mana-keywords-1): put a name sticker on a chosen permanent
  ['zz-cloud/edh-k-1.json', cloudEdhK1], // edh-k-1 (code edhk1; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-k-10.json', cloudEdhK10], // edh-k-10 (Commander worker K=5 round 2 of group E, code edhk10; path order: after edh-k-1.json, before edh-k-2.json)
  ['zz-cloud/edh-k-1005.json', cloudEdhK1005], // edh-k-1005 (code edhk1005; path order: after edh-k-10.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1007.json', cloudEdhK1007], // edh-k-1007 (code edhk1007; path order: after edh-k-10.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1008.json', cloudEdhK1008], // edh-k-1008 (draft-matters sentences, code edhk1008; path order: after edh-k-10.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1013.json', cloudEdhK1013], // edh-k-1013 (code edhk1013; path order: after edh-k-10.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1016.json', cloudEdhK1016], // edh-k-1016 (code edhk1016; path order: after edh-k-10.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1101.json', cloudEdhK1101], // edh-k-1101 (code edhk1101; path order: after edh-k-1016.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1103.json', cloudEdhK1103], // edh-k-1103 (code edhk1103; path order: after edh-k-1016, before edh-k-12)
  ['zz-cloud/edh-k-1104.json', cloudEdhK1104], // edh-k-1104 (code edhk1104; path order: after edh-k-1016.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1105.json', cloudEdhK1105], // edh-k-1105 (code edhk1105; path order: after edh-k-1016.json, before edh-k-12.json)
  ['zz-cloud/edh-k-1106.json', cloudEdhK1106], // edh-k-1106 (draft readers; code edhk1106; path order: after edh-k-1008, before edh-k-12)
  ['zz-cloud/edh-k-1107.json', cloudEdhK1107], // edh-k-1107 (draft readers; code edhk1107; path order: after edh-k-1016.json, before edh-k-12.json)
  ['zz-cloud/edh-k-12.json', cloudEdhK12], // edh-k-12 (code edhk12; path order: after edh-k-1.json, before edh-k-2.json)
  ['zz-cloud/edh-k-14.json', cloudEdhK14], // edh-k-14 (Commander group E, part 4; code edhk14; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-k-16.json', cloudEdhK16], // edh-k-16 (code edhk16; path order: after edh-k-14.json, before edh-k-18.json)
  ['zz-cloud/edh-k-17.json', cloudEdhK17], // edh-k-17 (code edhk17; path order: after edh-k-10.json, before edh-k-18.json)
  ['zz-cloud/edh-k-18.json', cloudEdhK18], // edh-k-18 (code edhk18; path order: after edh-k-1.json, before edh-k-2.json)
  ['zz-cloud/edh-k-2.json', cloudEdhK2], // edh-k-2 (Commander group E, part K=2, code edhk2; path order: after edh-j-9.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-k-20.json', cloudEdhK20], // edh-k-20 (Commander group E, part K=5, code edhk20; path order: after edh-k-2, before edh-k-24)
  ['zz-cloud/edh-k-21.json', cloudEdhK21], // edh-k-21 (Commander group E, part K=1, code edhk21; path order: after edh-k-20, before edh-k-22)
  ['zz-cloud/edh-k-22.json', cloudEdhK22], // edh-k-22 (code edhk22; path order: after edh-k-2.json, before edh-k-24.json)
  ['zz-cloud/edh-k-24.json', cloudEdhK24], // edh-k-24 (Commander group E, part 4; code edhk24; path order: after edh-k-2, before edh-k-8)
  ['zz-cloud/edh-k-26.json', cloudEdhK26], // edh-k-26 (Commander group E, part K=1, code edhk26; path order: after edh-k-24, before edh-k-28)
  ['zz-cloud/edh-k-27.json', cloudEdhK27], // edh-k-27 (code edhk27; path order: after edh-k-24.json, before edh-k-29.json)
  ['zz-cloud/edh-k-28.json', cloudEdhK28], // edh-k-28 (Commander group E, worker K=3; code edhk28; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-k-29.json', cloudEdhK29], // edh-k-29 (Commander group E, part 4; code edhk29; path order: after edh-k-2, before edh-k-7)
  ['zz-cloud/edh-k-30.json', cloudEdhK30], // edh-k-30 (code edhk30; path order: after edh-k-29, before edh-k-33)
  ['zz-cloud/edh-k-31.json', cloudEdhK31], // edh-k-31 (Commander group E, part K=1, code edhk31; path order: after edh-k-30, before edh-k-33)
  ['zz-cloud/edh-k-32.json', cloudEdhK32], // edh-k-32 (code edhk32; path order: after edh-k-29.json, before edh-k-33.json)
  ['zz-cloud/edh-k-33.json', cloudEdhK33], // edh-k-33 (Commander group E, worker K=3; code edhk33; path order: after edh-k-2, before edh-k-7)
  ['zz-cloud/edh-k-34.json', cloudEdhK34], // edh-k-34 (Commander group E, part 4; code edhk34)
  ['zz-cloud/edh-k-35.json', cloudEdhK35], // edh-k-35 (Commander group E, worker K=5; code edhk35; path order: after edh-k-33, before edh-k-39)
  ['zz-cloud/edh-k-37.json', cloudEdhK37], // edh-k-37 (Commander group E, worker K=2; code edhk37; path order: after edh-k-34, before edh-k-38)
  ['zz-cloud/edh-k-38.json', cloudEdhK38], // edh-k-38 (code edhk38; path order: after edh-k-33, before edh-k-8)
  ['zz-cloud/edh-k-39.json', cloudEdhK39], // edh-k-39 (Commander group E, part 4; code edhk39; path order: after edh-k-29, before edh-k-7)
  ['zz-cloud/edh-k-4.json', cloudEdhK4], // edh-k-4 (Commander group E, part 4; code edhk4; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-k-42.json', cloudEdhK42], // edh-k-42 (Commander group E, worker K=2; code edhk42; path order: after edh-k-4, before edh-k-5)
  ['zz-cloud/edh-k-43.json', cloudEdhK43], // edh-k-43 (Commander group E, worker K=3; code edhk43; path order: after edh-k-4, before edh-k-5)
  ['zz-cloud/edh-k-47.json', cloudEdhK47], // edh-k-47 (Commander group E, worker K=2; code edhk47; path order: after edh-k-43, before edh-k-49)
  ['zz-cloud/edh-k-48.json', cloudEdhK48], // edh-k-48 (Commander group E, worker K=3; code edhk48; path order: after edh-k-4.json, before edh-k-5.json)
  ['zz-cloud/edh-k-49.json', cloudEdhK49], // edh-k-49 (Commander group E, part 4; code edhk49; path order: after edh-k-44, before edh-k-5)
  ['zz-cloud/edh-k-5.json', cloudEdhK5], // edh-k-5 (Commander group E, part 5; code edhk5; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-k-7.json', cloudEdhK7], // edh-k-7 (Commander group E, part K=2, round 7; code edhk7; path order: after edh-j-9.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-k-8.json', cloudEdhK8], // edh-k-8 (code edhk8; path order: after edh-j-8.json, before edh-mana-keywords-1.json)
  ['zz-cloud/edh-k-9.json', cloudEdhK9], // edh-k-9 (Commander group E, part 4; code edhk9; path order: after edh-j-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-1.json', cloudEdhM1], // edh-m-1 (code edhm1; path order: after edh-k-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-10.json', cloudEdhM10], // edh-m-10 (Commander group E, part K=10; code edhm10; path order: after edh-k-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-16.json', cloudEdhM16], // edh-m-16 (code edhm16; path order: after edh-k-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-21.json', cloudEdhM21], // edh-m-21 (code edhm21)
  ['zz-cloud/edh-m-23.json', cloudEdhM23], // edh-m-23 (code edhm23; path order: after edh-m-1, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-24.json', cloudEdhM24], // edh-m-24 (Commander group E, worker M4; code edhm24; path order: after edh-k-5, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-3.json', cloudEdhM3], // edh-m-3 (Commander group E, part K=3, code edhm3; path order: before edh-mana-keywords-1.json)
  ['zz-cloud/edh-m-4.json', cloudEdhM4], // edh-m-4 (Commander group E, part 4; code edhm4; path order: after edh-k-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-7.json', cloudEdhM7], // edh-m-7 (code edhm7; path order: after edh-k-9.json, before edh-mana-keywords-1.json): distribute art stickers
  ['zz-cloud/edh-m-8.json', cloudEdhM8], // edh-m-8 (Commander group E, part 8; code edhm8; path order: after edh-k-9, before edh-mana-keywords-1)
  ['zz-cloud/edh-m-9.json', cloudEdhM9], // edh-m-9 (code edhm9; path order: after edh-k-*, before edh-mana-keywords-1)
  ['zz-cloud/edh-mana-keywords-1.json', cloudEdhMk1], // edh-mana-keywords-1 (Commander lane edh-mana-keywords; path order: 'edh-' sorts after 'cmd5', before 'look3'): any color among, Equip legendary creature, the exiled card's colors, see the file
  ['zz-cloud/edh-mana-keywords-10.json', cloudEdhMk10], // edh-mana-keywords-10 (path order: 'edh-mana-keywords-10' sorts after 'edh-mana-keywords-1', before 'edh-mana-keywords-2'): see the file
  ['zz-cloud/edh-mana-keywords-11.json', cloudEdhMk11], // edh-mana-keywords-11 (path order: 'edh-mana-keywords-11' sorts after '-10', before '-2'): see the file
  ['zz-cloud/edh-mana-keywords-12.json', cloudEdhMk12], // edh-mana-keywords-12 (path order: after '-11', before '-2'): see the file
  ['zz-cloud/edh-mana-keywords-2.json', cloudEdhMk2], // edh-mana-keywords-2 (path order: after edh-mana-keywords-1): mana riders of the second Commander round
  ['zz-cloud/edh-mana-keywords-3.json', cloudEdhMk3], // edh-mana-keywords-3 (path order: after edh-mana-keywords-2): different-colors mana and the later templates of the third round
  ['zz-cloud/edh-mana-keywords-4.json', cloudEdhMk4], // edh-mana-keywords-4 (path order: after edh-mana-keywords-3): "spend mana as though it were mana of any color" for every payment
  ['zz-cloud/edh-mana-keywords-5.json', cloudEdhMk5], // edh-mana-keywords-5 (path order: after edh-mana-keywords-4): "if it isn't a mana ability" activation triggers
  ['zz-cloud/edh-mana-keywords-6.json', cloudEdhMk6], // edh-mana-keywords-6 (path order: after edh-mana-keywords-5): "one mana of any of ~'s colors"
  ['zz-cloud/edh-mana-keywords-7.json', cloudEdhMk7], // edh-mana-keywords-7 (path order: after edh-mana-keywords-5): each card of a kind has flashback, cost equal to its mana cost
  ['zz-cloud/edh-mana-keywords-8.json', cloudEdhMk8], // edh-mana-keywords-8 (path order: after edh-mana-keywords-6, before edh-misc-1): creatures that convoked a spell
  ['zz-cloud/edh-mana-keywords-9.json', cloudEdhMk9], // edh-mana-keywords-9 (path order: after edh-mana-keywords-7): see the file
  ['zz-cloud/edh-misc-1.json', cloudEdhMisc1], // edh-misc-1 (Commander lane edh-misc; path order: 'edh-mi' sorts after 'edh-ma', before 'edh-p'): a creature dying causes a triggered ability of a permanent you control to trigger an additional time
  ['zz-cloud/edh-misc-2.json', cloudEdhMisc2], // edh-misc-2 (Commander lane edh-misc; path order: after edh-misc-1, before edh-perms-1): see the file
  ['zz-cloud/edh-misc-3.json', cloudEdhMisc3], // edh-misc-3 (Commander lane edh-misc; path order: after edh-misc-1/-2, before 'edh-p'): see the file
  ['zz-cloud/edh-misc-4.json', cloudEdhMisc4], // edh-misc-4 (Commander lane edh-misc; path order: after edh-misc-3, before 'edh-p'): see the file
  ['zz-cloud/edh-misc-5.json', cloudEdhMisc5], // edh-misc-5 (Commander lane edh-misc; path order: after edh-misc-3/-4, before 'edh-p'): see the file
  ['zz-cloud/edh-misc-6.json', cloudEdhMisc6], // edh-misc-6 (Commander lane edh-misc; path order: after edh-misc-4, before 'edh-p'): see the file
  ['zz-cloud/edh-n-1.json', cloudEdhN1], // edh-n-1 (code edhn1; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-11.json', cloudEdhN11], // edh-n-11 (Commander group E, part K=11, code edhnn11; path order: after edh-misc-9.json, before edh-next-1.json)
  ['zz-cloud/edh-n-12.json', cloudEdhN12], // edh-n-12 (Commander group E, worker K=12; code edhn12; path order: after edh-misc-6.json, before edh-next-1.json)
  ['zz-cloud/edh-n-14.json', cloudEdhN14], // edh-n-14 (code edhn14; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-15.json', cloudEdhN15], // edh-n-15 (code edhn15; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-21.json', cloudEdhNn21], // edh-n-21 (code edhnn21; path order: 'edh-n-' sorts before 'edh-next-')
  ['zz-cloud/edh-n-22.json', cloudEdhN22], // edh-n-22 (Commander group E, worker K=7; code edhn22; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-3.json', cloudEdhN3], // edh-n-3 (Commander group E, worker K=3; code edhn3; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-37.json', cloudEdhNn37], // edh-n-37 (Commander group E, worker N7b; code edhnn37; path order: 'edh-n-' sorts before 'edh-ne')
  ['zz-cloud/edh-n-4.json', cloudEdhN4], // edh-n-4 (Commander group E, worker N=4; code edhn4; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-5.json', cloudEdhN5], // edh-n-5 (Commander group E, part 5; code edhn5; path order: 'edh-n-5' sorts after 'edh-mana-keywords-*', before 'edh-next-1')
  ['zz-cloud/edh-n-52.json', cloudEdhN52], // edh-n-52 (Commander group E, worker K=7; code edhn52; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-6.json', cloudEdhNn6], // edh-n-6 (Commander group E, part 6; code edhnn6; path order: after edh-misc-6, before edh-next-1)
  ['zz-cloud/edh-n-8.json', cloudEdhN8], // edh-n-8 (draft-matters cards; code edhnn8; path order: after edh-misc-4, before edh-next-1)
  ['zz-cloud/edh-n-9.json', cloudEdhN9], // edh-n-9 (Commander group E, part K=9; code edhn9; path order: after edh-k-*, before edh-next-*)
  ['zz-cloud/edh-next-1.json', cloudEdhNext1], // edh-next-1 (Commander lane edh-next, EDHREC ranks 5,001-6,500; path order: 'edh-n' sorts after 'edh-misc-6', before 'edh-perms-1'): see the file
  ['zz-cloud/edh-next-10.json', cloudEdhNext10], // edh-next-10 (Commander lane edh-next, EDHREC ranks 12,501-15,000, third pass; path order: after edh-next-1, before edh-next-2): see the file
  ['zz-cloud/edh-next-100.json', cloudEdhNext100], // edh-next-100 (concept round emblem-cleave, EDHREC top 20,000; code edhn100; path order: after edh-next-10.json, before edh-next-11): see the file
  ['zz-cloud/edh-next-101.json', cloudEdhNext101], // edh-next-101 (concept lane secret-vote: manifest, votes, type additions; code edhn101; path order: after edh-next-10, before edh-next-11): see the file
  ['zz-cloud/edh-next-102.json', cloudEdhNext102], // edh-next-102 (concept round saga-phasing, EDHREC top 20,000; code edhn102; path order: after edh-next-10.json, before edh-next-11): see the file
  ['zz-cloud/edh-next-103.json', cloudEdhNext103], // edh-next-103 (top-rank second pass 7; code edhn103; path order: after edh-next-10.json, before edh-next-11.json): see the file
  ['zz-cloud/edh-next-104.json', cloudEdhNext104], // edh-next-104 (concept round double-winlose, EDHREC top 20,000; code edhn104; path order: after edh-next-10.json, before edh-next-11): see the file
  ['zz-cloud/edh-next-105.json', cloudEdhNext105], // edh-next-105 (concept lane delayed-control, EDHREC top 20,000; code edhn105; path order: after edh-next-10, before edh-next-11): see the file
  ['zz-cloud/edh-next-106.json', cloudEdhNext106], // edh-next-106 (concept lane mana-r2; code edhn106; path order: after edh-next-10.json, before edh-next-11.json): see the file
  ['zz-cloud/edh-next-108.json', cloudEdhNext108], // edh-next-108 (concept lane sac-random, EDHREC top 20,000; code edhn108; path order: after edh-next-102.json, before edh-next-11.json): see the file
  ['zz-cloud/edh-next-109.json', cloudEdhNext109], // edh-next-109 (concept lane walkers-small; code edhn109; path order: after edh-next-105, before edh-next-11): see the file
  ['zz-cloud/edh-next-11.json', cloudEdhNext11], // edh-next-11 (Commander lane edh-next, EDHREC ranks 10,001-12,500, third pass; path order: after edh-next-1, before edh-next-2): see the file
  ['zz-cloud/edh-next-110.json', cloudEdhNext110], // edh-next-110 (concept lane tokens-counters, EDHREC top 20,000; code edhn110; path order: after edh-next-11.json, before edh-next-12): see the file
  ['zz-cloud/edh-next-111.json', cloudEdhNext111], // edh-next-111 (concept round combat-r2, EDHREC top 20,000; code edhn111; path order: after edh-next-11.json, before edh-next-12.json)
  ['zz-cloud/edh-next-113.json', cloudEdhNext113], // edh-next-113 (third pass top-rank-t1, EDHREC top 20,000; code edhn113; path order: after edh-next-11, before edh-next-12): see the file
  ['zz-cloud/edh-next-114.json', cloudEdhNext114], // edh-next-114 (top-rank third pass 2, EDHREC top 20,000; code edhn114; path order: after edh-next-11.json, before edh-next-12.json): see the file
  ['zz-cloud/edh-next-115.json', cloudEdhNext115], // edh-next-115 (third pass over top-rank-t3, EDHREC top 20,000; code edhn115; path order: after edh-next-11.json, before edh-next-12): see the file
  ['zz-cloud/edh-next-116.json', cloudEdhNext116], // edh-next-116 (THIRD PASS 4 over top-rank-t4; code edhn116): see the file
  ['zz-cloud/edh-next-117.json', cloudEdhNext117], // edh-next-117 (third pass top-rank-t5; code edhn117; path order: after edh-next-111, before edh-next-12): see the file
  ['zz-cloud/edh-next-118.json', cloudEdhNext118], // edh-next-118 (third pass 6, EDHREC top 20,000; code edhn118; path order: after edh-next-111.json)
  ['zz-cloud/edh-next-119.json', cloudEdhNext119], // edh-next-119 (must-finish round, control changes and searches; code edhn119; path order: after edh-next-111.json, before edh-next-12.json): Opposition Agent's search rules
  ['zz-cloud/edh-next-12.json', cloudEdhNext12], // edh-next-12 (Commander lane edh-next, EDHREC ranks 5,001-6,500, fourth pass: engine statics): see the file
  ['zz-cloud/edh-next-120.json', cloudEdhNext120], // edh-next-120 (must-finish round, hidden and simultaneous choices; code edhn120; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-121.json', cloudEdhNext121], // edh-next-121 (must-finish round, dice, coins and random; code edhn121; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-122.json', cloudEdhNext122], // edh-next-122 (must-finish round, group copies; code edhn122; path order: after edh-next-12.json, before edh-next-16.json): see the file
  ['zz-cloud/edh-next-123.json', cloudEdhNext123], // edh-next-123 (must-finish round, exile and cast, villainous choice; code edhn123; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-124.json', cloudEdhNext124], // edh-next-124 (must-finish round, group planeswalkers; code edhn124; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-125.json', cloudEdhNext125], // edh-next-125 (must-finish round: becomes a creature, counters, artifacts; code edhn125; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-126.json', cloudEdhNext126], // edh-next-126 (MUST-FINISH round: library, manifest and the rest; code edhn126; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-127.json', cloudEdhNext127], // edh-next-127 (must-finish round, dice, coins and random; code edhn127; path order: after edh-next-12.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-128.json', cloudEdhNext128], // edh-next-128 (MUST-FINISH round, EDHREC 5,001-10,000, dice, coins and random; code edhn128; path order: after edh-next-126, before edh-next-13): see the file
  ['zz-cloud/edh-next-129.json', cloudEdhNext129], // edh-next-129 (must-finish round, EDHREC 5,001-10,000, dice, coins and random; code edhn129; path order: after edh-next-126.json, before edh-next-13.json): see the file
  ['zz-cloud/edh-next-13.json', cloudEdhNext13], // edh-next-13 (Commander lane edh-next, EDHREC ranks 13,751-15,000; path order: after edh-next-1, before edh-next-2): see the file
  ['zz-cloud/edh-next-130.json', cloudEdhNext130], // edh-next-130 (must-finish round, group copies; code edhn130; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-131.json', cloudEdhNext131], // edh-next-131 (must-finish round, group copies; code edhn131; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-132.json', cloudEdhNext132], // edh-next-132 (must-finish round, group copies; code edhn132; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-133.json', cloudEdhNext133], // edh-next-133 (must-finish round, group copies; code edhn133; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-134.json', cloudEdhNext134], // edh-next-134 (MUST-FINISH round, group control; code edhn134; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-135.json', cloudEdhNext135], // edh-next-135 (must-finish round, choices, votes and opponents; code edhn135; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-136.json', cloudEdhNext136], // edh-next-136 (must-finish round, group planeswalkers; code edhn136; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-137.json', cloudEdhNext137], // edh-next-137 (must-finish round, group planeswalkers; code edhn137; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-138.json', cloudEdhNext138], // edh-next-138 (must-finish round, tokens; code edhn138; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-139.json', cloudEdhNext139], // edh-next-139 (must-finish round, group tokens; code edhn139; path order: after edh-next-13.json, before edh-next-14.json): see the file
  ['zz-cloud/edh-next-14.json', cloudEdhNext14], // edh-next-14 (Commander lane edh-next, EDHREC ranks 11,251-12,500, third pass; path order: after edh-next-1, before edh-next-2): see the file
  ['zz-cloud/edh-next-140.json', cloudEdhNext140], // edh-next-140 (must-finish round, mana and costs; code edhn140; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-141.json', cloudEdhNext141], // edh-next-141 (MUST-FINISH round: mana and costs, EDHREC ranks 5,001-10,000; code edhn141; path order: after edh-next-14, before edh-next-15): see the file
  ['zz-cloud/edh-next-142.json', cloudEdhNext142], // edh-next-142 (must-finish round, library, draw and search; code edhn142; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-143.json', cloudEdhNext143], // edh-next-143 (MUST-FINISH round: library, draw and search; code edhn143; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-144.json', cloudEdhNext144], // edh-next-144 (MUST-FINISH round: library, draw and search; code edhn144; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-145.json', cloudEdhNext145], // edh-next-145 (must-finish round, group "other"; code edhn145; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-146.json', cloudEdhNext146], // edh-next-146 (must-finish round, group other, EDHREC 5,001-10,000; code edhn146; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-147.json', cloudEdhNext147], // edh-next-147 (MUST-FINISH round, group other, EDHREC 5,001-10,000; code edhn147; path order: after edh-next-14.json, before edh-next-15.json): see the file
  ['zz-cloud/edh-next-15.json', cloudEdhNext15], // edh-next-15 (Commander lane edh-next, EDHREC ranks 10,001-11,250, fourth pass; path order: 'edh-next-15' sorts after 'edh-next-1', before 'edh-next-2'): see the file
  ['zz-cloud/edh-next-16.json', cloudEdhNext16], // edh-next-16 (Commander lane edh-next, EDHREC ranks 12,501-13,750, fourth pass; path order: after edh-next-12, before edh-next-2): see the file
  ['zz-cloud/edh-next-17.json', cloudEdhNext17], // edh-next-17 (Commander lane edh-next, EDHREC ranks 13,751-15,000, second pass; path order: after edh-next-13, before edh-next-2): see the file
  ['zz-cloud/edh-next-18.json', cloudEdhNext18], // edh-next-18 (Commander lane edh-next, EDHREC ranks 5,001-6,500, fifth pass; path order: after edh-next-17, before edh-next-2): see the file
  ['zz-cloud/edh-next-19.json', cloudEdhNext19], // edh-next-19 (Commander lane edh-next, EDHREC ranks 11,251-12,500, fourth pass; path order: after edh-next-13, before edh-next-2): see the file
  ['zz-cloud/edh-next-2.json', cloudEdhNext2], // edh-next-2 (Commander lane edh-next; path order: after edh-misc-6, before edh-perms-1): see the file
  ['zz-cloud/edh-next-20.json', cloudEdhNext20], // edh-next-20 (Commander lane edh-next, EDHREC ranks 12,501-15,000, fifth pass; path order: after edh-next-2, before edh-next-3): see the file
  ['zz-cloud/edh-next-21.json', cloudEdhNext21], // edh-next-21 (Commander lane edh-next, EDHREC ranks 10,001-11,250, fifth pass; path order: after edh-next-2, before edh-next-3): see the file
  ['zz-cloud/edh-next-22.json', cloudEdhNext22], // edh-next-22 (Commander lane edh-next, EDHREC ranks 5,751-6,500, sixth pass; path order: 'edh-next-22' sorts after 'edh-next-2.json', before edh-next-3): see the file
  ['zz-cloud/edh-next-23.json', cloudEdhNext23], // edh-next-23 (Commander EDHREC ranks 7,251-8,000; path order: 'edh-next-23' sorts after 'edh-next-2x', before 'edh-next-3'): see the file
  ['zz-cloud/edh-next-24.json', cloudEdhNext24], // edh-next-24 (Commander lane edh-next, EDHREC ranks 9,001-10,000; path order: after edh-next-21, before edh-next-3): see the file
  ['zz-cloud/edh-next-25.json', cloudEdhNext25], // edh-next-25 (Commander lane edh-next, EDHREC ranks 8,001-9,000; path order: after edh-next-21, before edh-next-3): see the file
  ['zz-cloud/edh-next-26.json', cloudEdhNext26], // edh-next-26 (Commander lane edh-next, EDHREC ranks 6,501-7,250; path order: after edh-next-22, before edh-next-3): see the file
  ['zz-cloud/edh-next-27.json', cloudEdhNext27], // edh-next-27 (Commander lane edh-next, EDHREC ranks 5,001-5,750, seventh pass; path order: 'edh-next-27' sorts after 'edh-next-22', before 'edh-next-3'): see the file
  ['zz-cloud/edh-next-3.json', cloudEdhNext3], // edh-next-3 (Commander lane edh-next; path order: 'edh-n' sorts after 'edh-misc-6', before 'edh-p'): time travel, see the file
  ['zz-cloud/edh-next-30.json', cloudEdhNext30], // edh-next-30 (Commander lane edh-next, EDHREC ranks 5,001-6,250, thirtieth pass; path order: 'edh-next-30' sorts after 'edh-next-3.json', before 'edh-next-4'): see the file
  ['zz-cloud/edh-next-31.json', cloudEdhNext31], // edh-next-31 (Commander EDHREC ranks 6,251-7,500; code edhn31; path order: 'edh-next-3.json' < 'edh-next-31.json' < 'edh-next-4.json'): see the file
  ['zz-cloud/edh-next-32.json', cloudEdhNext32], // edh-next-32 (Commander EDHREC ranks 7,501-8,750; path order: after edh-next-3, before edh-next-4): see the file
  ['zz-cloud/edh-next-33.json', cloudEdhNext33], // edh-next-33 (Commander lane edh-next, EDHREC ranks 8,751-10,000; path order: 'edh-next-33' sorts after 'edh-next-3.json', before zz-push/): see the file
  ['zz-cloud/edh-next-34.json', cloudEdhNext34], // edh-next-34 (Commander EDHREC ranks 15,001-16,250; path order: after edh-next-3, before edh-next-4): see the file
  ['zz-cloud/edh-next-35.json', cloudEdhNext35], // edh-next-35 (Commander lane edh-next, EDHREC ranks 16,251-17,500; path order: 'edh-next-35' sorts after 'edh-next-3.json', before 'edh-next-4'): see the file
  ['zz-cloud/edh-next-36.json', cloudEdhNext36], // edh-next-36 (Commander lane edh-next, EDHREC ranks 17,501-18,750; path order: 'edh-next-36' sorts after 'edh-next-33', before 'edh-next-4'): see the file
  ['zz-cloud/edh-next-37.json', cloudEdhNext37], // edh-next-37 (Commander lane edh-next, EDHREC ranks 18,751-20,000; path order: 'edh-next-37' sorts after 'edh-next-33', before 'edh-next-4.json'): see the file
  ['zz-cloud/edh-next-38.json', cloudEdhNext38], // edh-next-38 (Commander EDHREC ranks 8,751-10,000, second pass; code edhn38; path order: after edh-next-34, before edh-next-4): see the file
  ['zz-cloud/edh-next-39.json', cloudEdhNext39], // edh-next-39 (Commander EDHREC ranks 5,001-6,250, second pass; path order: 'edh-next-34.json' < 'edh-next-39.json' < 'edh-next-4.json'): see the file
  ['zz-cloud/edh-next-4.json', cloudEdhNext4], // edh-next-4 (Commander lane edh-next; path order: after edh-next-3, before edh-perms-1): see the file
  ['zz-cloud/edh-next-40.json', cloudEdhNext40], // edh-next-40 (Commander EDHREC ranks 6,251-7,500, second pass; code edhn40; path order: after edh-next-4, before edh-next-5): see the file
  ['zz-cloud/edh-next-41.json', cloudEdhNext41], // edh-next-41 (Commander lane edh-next, EDHREC ranks 7,501-8,750, third pass; path order: 'edh-next-4.json' < 'edh-next-41.json' < 'edh-next-5.json'): see the file
  ['zz-cloud/edh-next-42.json', cloudEdhNext42], // edh-next-42 (Commander lane edh-next, EDHREC ranks 15,001-16,250, second pass; path order: after edh-next-4, before edh-next-5): see the file
  ['zz-cloud/edh-next-43.json', cloudEdhNext43], // edh-next-43 (Commander EDHREC ranks 17,501-18,750, second pass; code edhn43; path order: after edh-next-4, before edh-next-5)
  ['zz-cloud/edh-next-44.json', cloudEdhNext44], // edh-next-44 (Commander EDHREC ranks 16,251-17,500, second pass; code edhn44; path order: after edh-next-40, before edh-next-5): see the file
  ['zz-cloud/edh-next-45.json', cloudEdhNext45], // edh-next-45 (Commander EDHREC ranks 18,751-20,000, second pass; code edhn45; path order: after edh-next-41, before edh-next-5): see the file
  ['zz-cloud/edh-next-46.json', cloudEdhNext46], // edh-next-46 (Commander lane edh-next, EDHREC ranks 8,751-10,000, third pass; code edhn46; path order: after edh-next-42, before edh-next-5): see the file
  ['zz-cloud/edh-next-48.json', cloudEdhNext48], // edh-next-48 (Commander EDHREC ranks 7,501-8,750, third pass; code edhn48; path order: after edh-next-44, before edh-next-5): see the file
  ['zz-cloud/edh-next-49.json', cloudEdhNext49], // edh-next-49 (Commander EDHREC ranks 6,251-7,500, third pass; code edhn49; path order: after edh-next-45, before edh-next-5): see the file
  ['zz-cloud/edh-next-5.json', cloudEdhNext5], // edh-next-5 (Commander lane edh-next; path order: after edh-next-3, before edh-perms-1): see the file
  ['zz-cloud/edh-next-50.json', cloudEdhNext50], // edh-next-50 (Commander EDHREC ranks 15,001-16,250, third pass; code edhn50; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-51.json', cloudEdhNext51], // edh-next-51 (Commander EDHREC ranks 17,501-18,750, third pass; code edhn51; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-52.json', cloudEdhNext52], // edh-next-52 (Commander EDHREC ranks 16,251-17,500, third pass; code edhn52; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-53.json', cloudEdhNext53], // edh-next-53 (Commander lane edh-next, EDHREC ranks 8,751-10,000, fourth pass; code edhn53): see the file
  ['zz-cloud/edh-next-54.json', cloudEdhNext54], // edh-next-54 (Commander lane exchange: control exchange and "gain control of", EDHREC top 20,000; code edhn54; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-55.json', cloudEdhNext55], // edh-next-55 (Commander lane dice, die rolls; code edhn55; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-56.json', cloudEdhNext56], // edh-next-56 (Commander lane exile-play; code edhn56; path order: after edh-next-5.json, before edh-next-6): see the file
  ['zz-cloud/edh-next-57.json', cloudEdhNext57], // edh-next-57 (Commander lane copy, EDHREC top 20,000; code edhn57; path order: after edh-next-5, before edh-next-6): see the file
  ['zz-cloud/edh-next-58.json', cloudEdhNext58], // edh-next-58 (lane cost, code edhn58; path order: after edh-next-52): see the file
  ['zz-cloud/edh-next-59.json', cloudEdhNext59], // edh-next-59 (Commander lane graveyard; code edhn59; path order: after edh-next-53, before edh-next-6): see the file
  ['zz-cloud/edh-next-6.json', cloudEdhNext6], // edh-next-6 (Commander lane edh-next, EDHREC ranks 5,001-6,500, second pass; path order: after edh-next-3, before edh-perms-1): see the file
  ['zz-cloud/edh-next-60.json', cloudEdhNext60], // edh-next-60 (Commander lane prevent: damage prevention and redirection; code edhn60; path order: after edh-next-6, before edh-next-7): see the file
  ['zz-cloud/edh-next-61.json', cloudEdhNext61], // edh-next-61 (Commander lane instead, EDHREC top 20,000; code edhn61): see the file
  ['zz-cloud/edh-next-62.json', cloudEdhNext62], // edh-next-62 (Commander lane exile-play, second round; code edhn62; path order: after edh-next-6.json, before edh-next-7): see the file
  ['zz-cloud/edh-next-63.json', cloudEdhNext63], // edh-next-63 (Commander lane counters; code edhn63; path order: after edh-next-6.json, before edh-next-7): see the file
  ['zz-cloud/edh-next-64.json', cloudEdhNext64], // edh-next-64 (Commander lane tokens: token makers with unusual token specs, EDHREC top 20,000; code edhn64; path order: after edh-next-6.json, before edh-next-7): see the file
  ['zz-cloud/edh-next-65.json', cloudEdhNext65], // edh-next-65 (Commander lane copy, second round, EDHREC top 20,000; code edhn65; path order: after edh-next-6, before edh-next-7): see the file
  ['zz-cloud/edh-next-66.json', cloudEdhNext66], // edh-next-66 (Commander lane each-player: per-player and symmetric effects, EDHREC top 20,000; code edhn66; path order: after edh-next-60, before edh-next-7): see the file
  ['zz-cloud/edh-next-67.json', cloudEdhNext67], // edh-next-67 (lane cost round 2, code edhn67): see the file
  ['zz-cloud/edh-next-68.json', cloudEdhNext68], // edh-next-68 (Commander lane graveyard, second round; code edhn68; path order: after edh-next-64, before edh-next-7): see the file
  ['zz-cloud/edh-next-69.json', cloudEdhNext69], // edh-next-69 (Commander lane rest, EDHREC top 20,000; code edhn69): see the file
  ['zz-cloud/edh-next-7.json', cloudEdhNext7], // edh-next-7 (Commander lane edh-next, EDHREC ranks 5,001-6,500, third pass): see the file
  ['zz-cloud/edh-next-70.json', cloudEdhNext70], // edh-next-70 (Commander lane counters, second round; code edhn70; path order: after edh-next-7.json, before edh-next-8): see the file
  ['zz-cloud/edh-next-71.json', cloudEdhNext71], // edh-next-71 (Commander lane instead, second round; code edhn71; path order: after edh-next-7.json, before edh-next-8): see the file
  ['zz-cloud/edh-next-72.json', cloudEdhNext72], // edh-next-72 (Commander lane each-player, second round; code edhn72; path order: after edh-next-7, before edh-next-8): see the file
  ['zz-cloud/edh-next-73.json', cloudEdhNext73], // edh-next-73 (Commander lane exile-play, third round; code edhn73; path order: after edh-next-72, before edh-next-75): see the file
  ['zz-cloud/edh-next-74.json', cloudEdhNext74], // edh-next-74 (Commander lane copy, third round, EDHREC top 20,000; code edhn74; path order: after edh-next-7.json, before edh-next-8): see the file
  ['zz-cloud/edh-next-75.json', cloudEdhNext75], // edh-next-75 (Commander lane commander, EDHREC top 20,000; code edhn75; path order: after edh-next-7, before edh-next-8): see the file
  ['zz-cloud/edh-next-76.json', cloudEdhNext76], // edh-next-76 (Commander lane transform: transforming double-faced cards, EDHREC top 20,000; code edhn76; path order: after edh-next-7, before edh-next-8): see the file
  ['zz-cloud/edh-next-78.json', cloudEdhNext78], // edh-next-78 (cluster round, EDHREC top 20,000; code edhn78): final chapter ability triggers / resolves
  ['zz-cloud/edh-next-79.json', cloudEdhNext79], // edh-next-79 (Commander lane rest, second round; code edhn79; path order: after edh-next-71, before edh-next-8): see the file
  ['zz-cloud/edh-next-8.json', cloudEdhNext8], // edh-next-8 (Commander lane edh-next, EDHREC ranks 10,001-12,500, second pass; path order: after edh-next-6): see the file
];
const TEMPLATE_FILE_LIST_3: readonly (readonly [string, unknown])[] = [
  ['zz-cloud/edh-next-80.json', cloudEdhNext80], // edh-next-80 (Commander lane graveyard, third round; code edhn80; path order: after edh-next-8, before edh-next-9): see the file
  ['zz-cloud/edh-next-81.json', cloudEdhNext81], // edh-next-81 (Commander small clusters, EDHREC top 20,000; code edhn81; path order: after edh-next-8.json, before edh-next-9): see the file
  ['zz-cloud/edh-next-82.json', cloudEdhNext82], // edh-next-82 (Commander lane commander, second round; code edhn82; path order: after edh-next-8, before edh-next-9): see the file
  ['zz-cloud/edh-next-83.json', cloudEdhNext83], // edh-next-83 (Commander lane each-player, third round; code edhn83): see the file
  ['zz-cloud/edh-next-84.json', cloudEdhNext84], // edh-next-84 (top-rank lane, EDHREC top 20,000; code edhn84; path order: after edh-next-8, before edh-next-9): each gain <keyword> until end of turn and can't be blocked this turn except by <filter>
  ['zz-cloud/edh-next-85.json', cloudEdhNext85], // edh-next-85 (top-rank round, EDHREC top 20,000; code edhn85; path order: after edh-next-8, before edh-next-9): see the file
  ['zz-cloud/edh-next-86.json', cloudEdhNext86], // edh-next-86 (Commander top-rank part 2, EDHREC 6,001-7,500; code edhn86; path order: after edh-next-8.json, before edh-next-9): see the file
  ['zz-cloud/edh-next-89.json', cloudEdhNext89], // edh-next-89 (Commander top-rank part 5, EDHREC ranks 10,501-12,000; code edhn89; path order: after edh-next-88, before edh-next-9): see the file
  ['zz-cloud/edh-next-9.json', cloudEdhNext9], // edh-next-9 (Commander lane edh-next, EDHREC ranks 12,501-15,000, second pass; path order: after edh-next-6, before edh-perms-1): see the file
  ['zz-cloud/edh-next-90.json', cloudEdhNext90], // edh-next-90 (top-rank-6, EDHREC ranks 12,001-13,500; code edhn90): see the file
  ['zz-cloud/edh-next-92.json', cloudEdhNext92], // edh-next-92 (top-rank lane part 8, EDHREC top 20,000; code edhn92; path order: after edh-next-9.json, before edh-perms-1): see the file
  ['zz-cloud/edh-next-93.json', cloudEdhNext93], // edh-next-93 (top-rank lane second pass 1, EDHREC top 20,000; code edhn93; path order: after edh-next-9, before edh-perms-1): see the file
  ['zz-cloud/edh-next-94.json', cloudEdhNext94], // edh-next-94 (Commander top-rank second pass 2, EDHREC top 20,000; code edhn94; path order: after edh-next-9, before edh-perms-1): see the file
  ['zz-cloud/edh-next-95.json', cloudEdhNext95], // edh-next-95 (top-rank second pass 3, EDHREC ~5,000-6,000; code edhn95; path order: after edh-next-9.json, before edh-perms-1): see the file
  ['zz-cloud/edh-next-96.json', cloudEdhNext96], // edh-next-96 (top-rank round, second pass 4; code edhn96; path order: 'edh-next-96' sorts after 'edh-next-9'): see the file
  ['zz-cloud/edh-next-97.json', cloudEdhNext97], // edh-next-97 (top-rank second pass 6; code edhn97; path order: after edh-next-9.json, before edh-perms-1): see the file
  ['zz-cloud/edh-next-98.json', cloudEdhNext98], // edh-next-98 (top-rank second pass 8, EDHREC top 20,000; code edhn98; path order: after edh-next-9.json, before edh-perms-1)
  ['zz-cloud/edh-next-99.json', cloudEdhNext99], // edh-next-99 (top-rank second pass 5, EDHREC top 20,000; code edhn99; path order: after edh-next-9.json, before edh-perms-1): see the file
  ['zz-cloud/edh-perms-1.json', cloudEdhPm1], // edh-perms-1 (Commander lane edh-perms; path order: 'edh-p' sorts after 'edh-m', before 'look3'): see the file
  ['zz-cloud/edh-perms-10.json', cloudEdhPm10], // edh-perms-10 (Commander lane edh-perms; path order: 'edh-perms-10' sorts after 'edh-perms-1', before 'edh-perms-2'): moved permanents that enter with additional counters if they match a description
  ['zz-cloud/edh-perms-11.json', cloudEdhPm11], // edh-perms-11 (Commander lane edh-perms; path order: 'edh-perms-11' sorts after 'edh-perms-1', before 'edh-perms-2' by plain string order; see the file)
  ['zz-cloud/edh-perms-12.json', cloudEdhPm12], // edh-perms-12 (Commander lane edh-perms; path order: 'edh-perms-12' sorts after 'edh-perms-1' (10, 11), before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-13.json', cloudEdhPm13], // edh-perms-13 (Commander lane edh-perms; path order: 'edh-perms-13' sorts after 'edh-perms-11', before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-14.json', cloudEdhPm14], // edh-perms-14 (Commander lane edh-perms; sorts after 'edh-perms-13'): see the file
  ['zz-cloud/edh-perms-15.json', cloudEdhPm15], // edh-perms-15 (Commander lane edh-perms; path order: 'edh-perms-15' sorts after 'edh-perms-13', before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-16.json', cloudEdhPm16], // edh-perms-16 (Commander lane edh-perms; path order: 'edh-perms-16' sorts after 'edh-perms-15', before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-17.json', cloudEdhPm17], // edh-perms-17 (Commander lane edh-perms; path order: 'edh-perms-17' sorts after 'edh-perms-16', before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-18.json', cloudEdhPm18], // edh-perms-18 (Commander lane edh-perms; path order: 'edh-perms-18' sorts after 'edh-perms-15' (16, 17), before 'edh-perms-2'): see the file
  ['zz-cloud/edh-perms-2.json', cloudEdhPm2], // edh-perms-2 (Commander lane edh-perms; path order: after edh-perms-1, before look3): see the file
  ['zz-cloud/edh-perms-20.json', cloudEdhPm20], // edh-perms-20 (Commander lane edh-perms; path order: 'edh-perms-20' sorts after 'edh-perms-2', before 'edh-perms-3'): see the file
  ['zz-cloud/edh-perms-21.json', cloudEdhPm21], // edh-perms-21 (Commander lane edh-perms; path order: 'edh-perms-21' sorts after 'edh-perms-2' ('.' < '1'), before 'edh-perms-3'): see the file
  ['zz-cloud/edh-perms-22.json', cloudEdhPm22], // edh-perms-22 (Commander lane edh-perms; path order: 'edh-perms-22' sorts after 'edh-perms-20', before 'edh-perms-3'): see the file
  ['zz-cloud/edh-perms-23.json', cloudEdhPm23], // edh-perms-23 (Commander lane edh-perms; path order: 'edh-perms-23' sorts after 'edh-perms-22', before 'edh-perms-3'): see the file
  ['zz-cloud/edh-perms-24.json', cloudEdhPm24], // edh-perms-24 (Commander lane edh-perms; path order: 'edh-perms-24' sorts after 'edh-perms-21', before 'edh-perms-3'): see the file
  ['zz-cloud/edh-perms-3.json', cloudEdhPm3], // edh-perms-3 (Commander lane edh-perms; path order: 'edh-perms-3' sorts after 'edh-perms-1', before 'edh-players'): see the file
  ['zz-cloud/edh-perms-4.json', cloudEdhPm4], // edh-perms-4 (Commander lane edh-perms; path order: 'edh-perms-4' sorts after edh-perms-2 (3), before edh-players-1): Auras that enchant a card in a graveyard (Animate Dead, Dance of the Dead, Necromancy)
  ['zz-cloud/edh-perms-5.json', cloudEdhPm5], // edh-perms-5 (Commander lane edh-perms; path order: 'edh-perms-5' sorts after 'edh-perms-3', before 'edh-players'): see the file
  ['zz-cloud/edh-perms-6.json', cloudEdhPm6], // edh-perms-6 (Commander lane edh-perms; path order: 'edh-perms-6' sorts after 'edh-perms-3', before 'edh-players'): see the file
  ['zz-cloud/edh-perms-7.json', cloudEdhPm7], // edh-perms-7 (Commander lane edh-perms; path order: after edh-perms-5, before edh-players): see the file
  ['zz-cloud/edh-perms-8.json', cloudEdhPm8], // edh-perms-8 (Commander lane edh-perms; path order: 'edh-perms-8' sorts after 'edh-perms-5', before 'edh-players'): see the file
  ['zz-cloud/edh-perms-9.json', cloudEdhPm9], // edh-perms-9 (Commander lane edh-perms; path order: after edh-perms-6 (7, 8), before edh-players): see the file
  ['zz-cloud/edh-players-1.json', cloudEdhPlayers1], // edh-players-1 (Commander lane edh-players; path order: 'edh-' sorts after 'cmd', before 'look3'): "you may play two additional lands on each of your turns", "may draw up to N cards"
  ['zz-cloud/edh-players-10.json', cloudEdhPlayers10], // edh-players-10 (Commander lane edh-players; path order: after edh-players-1, before edh-players-2): see the file
  ['zz-cloud/edh-players-11.json', cloudEdhPlayers11], // edh-players-11 (Commander lane edh-players; path order: 'edh-players-11' sorts after 'edh-players-1', before 'edh-players-2'): the players who did an optional action, see the file
  ['zz-cloud/edh-players-12.json', cloudEdhPlayers12], // edh-players-12 (Commander lane edh-players; path order: after edh-players-10 and -11, before edh-players-2): see the file
  ['zz-cloud/edh-players-13.json', cloudEdhPlayers13], // edh-players-13 (Commander lane edh-players; path order: after edh-players-10 (11, 12), before edh-players-2): each player's own choice (a creature type, fame or fortune), "for each player who chose fame"
  ['zz-cloud/edh-players-14.json', cloudEdhPlayers14], // edh-players-14 (Commander lane edh-players; path order: 'edh-players-14' sorts after 'edh-players-11' (12, 13), before 'edh-players-2'): see the file
  ['zz-cloud/edh-players-15.json', cloudEdhPlayers15], // edh-players-15 (Commander lane edh-players; path order: after edh-players-13, before edh-players-2): see the file
  ['zz-cloud/edh-players-16.json', cloudEdhPlayers16], // edh-players-16 (Commander lane edh-players; path order: after edh-players-13 (14, 15), before edh-players-2): see the file
  ['zz-cloud/edh-players-17.json', cloudEdhPlayers17], // edh-players-17 (Commander lane edh-players; path order: after edh-players-13 (14, 15, 16), before edh-players-2): see the file
  ['zz-cloud/edh-players-18.json', cloudEdhPlayers18], // edh-players-18 (Commander lane edh-players; path order: after edh-players-17, before edh-players-2): see the file
  ['zz-cloud/edh-players-19.json', cloudEdhPlayers19], // edh-players-19 (Commander lane edh-players; path order: 'edh-players-19' sorts after 'edh-players-16', before 'edh-players-2'): see the file
  ['zz-cloud/edh-players-2.json', cloudEdhPlayers2], // edh-players-2 (Commander lane edh-players; path order: 'edh-players-2' sorts after 'edh-players-1', before 'edh-zones-1'): suppress only some permanents' abilities, hexproof from colors for you, life fixed, protection from everything, life lost per counter
  ['zz-cloud/edh-players-20.json', cloudEdhPlayers20], // edh-players-20 (Commander lane edh-players; path order: 'edh-players-20' sorts after 'edh-players-2.json', before 'edh-players-3'): see the file
  ['zz-cloud/edh-players-21.json', cloudEdhPlayers21], // edh-players-21 (Commander lane edh-players; path order: 'edh-players-21' sorts after 'edh-players-2' (and 20), before 'edh-players-3'): see the file
  ['zz-cloud/edh-players-22.json', cloudEdhPlayers22], // edh-players-22 (Commander lane edh-players; path order: 'edh-players-22' sorts after 'edh-players-20', before 'edh-players-3'): see the file
  ['zz-cloud/edh-players-23.json', cloudEdhPlayers23], // edh-players-23 (Commander lane edh-players; path order: 'edh-players-23' sorts after 'edh-players-2' (and 20-22), before 'edh-players-3'): see the file
  ['zz-cloud/edh-players-3.json', cloudEdhPlayers3], // edh-players-3 (Commander lane edh-players; path order: 'edh-players-3' sorts after 'edh-players-1', before 'edh-zones-1'): tokens tapped and attacking a player or a planeswalker they control, X/X creature lands (Lair of the Hydra), see the file
  ['zz-cloud/edh-players-4.json', cloudEdhPlayers4], // edh-players-4 (Commander lane edh-players; path order: 'edh-players-4' sorts after 'edh-players-2', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-players-5.json', cloudEdhPlayers5], // edh-players-5 (Commander lane edh-players; path order: after 'edh-players-3', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-players-6.json', cloudEdhPlayers6], // edh-players-6 (Commander lane edh-players; path order: 'edh-players-6' sorts after 'edh-players-4', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-players-7.json', cloudEdhPlayers7], // edh-players-7 (Commander lane edh-players; path order: after 'edh-players-5', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-players-8.json', cloudEdhPlayers8], // edh-players-8 (Commander lane edh-players; path order: after 'edh-players-6', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-players-9.json', cloudEdhPlayers9], // edh-players-9 (Commander lane edh-players; path order: after 'edh-players-7', before 'edh-replace-1'): see the file
  ['zz-cloud/edh-replace-1.json', cloudEdhReplace1], // edh-replace-1 (Commander lane edh-replace; path order: 'edh-r' sorts after 'edh-players', before 'look3'): see the file
  ['zz-cloud/edh-replace-2.json', cloudEdhReplace2], // edh-replace-2 (Commander lane edh-replace; path order: 'edh-r' sorts after 'edh-players', before 'edh-zones'): see the file
  ['zz-cloud/edh-replace-3.json', cloudEdhReplace3], // edh-replace-3 (Commander lane edh-replace; path order: after edh-replace-1, before edh-zones-1): see the file
  ['zz-cloud/edh-replace-4.json', cloudEdhReplace4], // edh-replace-4 (Commander lane edh-replace; path order: 'edh-replace-4' sorts after 'edh-replace-2', before 'edh-zones'): see the file
  ['zz-cloud/edh-replace-5.json', cloudEdhReplace5], // edh-replace-5 (Commander lane edh-replace; path order: after edh-replace-3, before edh-zones-1): see the file
  ['zz-cloud/edh-replace-6.json', cloudEdhReplace6], // edh-replace-6 (Commander lane edh-replace; path order: after edh-replace-5, before edh-top-1): see the file
  ['zz-cloud/edh-replace-7.json', cloudEdhReplace7], // edh-replace-7 (Commander lane edh-replace; path order: after edh-replace-6, before edh-top-1): see the file
  ['zz-cloud/edh-top-1.json', cloudEdhTop1], // edh-top-1 (the most played cards left in any lane; path order: 'edh-t' sorts after 'edh-replace', before 'edh-zones'): see the file
  ['zz-cloud/edh-top-10.json', cloudEdhTop10], // edh-top-10 (Commander lane edh-top; path order: 'edh-top-10' sorts after 'edh-top-1.json', before 'edh-top-2'): see the file
  ['zz-cloud/edh-top-13.json', cloudEdhTop13], // edh-top-13 (Commander lane edh-top; path order: after edh-top-10, before edh-top-2): see the file
  ['zz-cloud/edh-top-14.json', cloudEdhTop14], // edh-top-14 (Commander lane edh-top; path order: after edh-top-13, before edh-top-2): attach to another random opponent
  ['zz-cloud/edh-top-15.json', cloudEdhTop15], // edh-top-15 (Commander lane edh-top; path order: after edh-top-14, before edh-top-2): the unattach family
  ['zz-cloud/edh-top-16.json', cloudEdhTop16], // edh-top-16 (Commander lane edh-top; path order: after edh-top-15, before edh-top-2): die-roll readings
  ['zz-cloud/edh-top-2.json', cloudEdhTop2], // edh-top-2 (Commander lane edh-top; path order: after edh-top-1): soulbond statics
  ['zz-cloud/edh-top-3.json', cloudEdhTop3], // edh-top-3 (Commander lane edh-top; path order: after edh-top-2): different mana values, conditional divided total, optional sacrifice copies
  ['zz-cloud/edh-top-4.json', cloudEdhTop4], // edh-top-4 (Commander lane edh-top; path order: after edh-top-3): protection from the chosen card type, flash if it targets
  ['zz-cloud/edh-top-5.json', cloudEdhTop5], // edh-top-5 (Commander lane edh-top; path order: after edh-top-4): goad each creature that had counters put on it this way, attack bans on the owner
  ['zz-cloud/edh-top-6.json', cloudEdhTop6], // edh-top-6 (Commander lane edh-top; path order: after edh-top-4): a target for each opponent in a graveyard, they're Zombies in addition, join forces
  ['zz-cloud/edh-top-7.json', cloudEdhTop7], // edh-top-7 (Commander lane edh-top; path order: after edh-top-6): its owner may cast it
  ['zz-cloud/edh-top-8.json', cloudEdhTop8], // edh-top-8 (Commander lane edh-top; path order: after edh-top-7): play lands and cast spells from among a group
  ['zz-cloud/edh-top-9.json', cloudEdhTop9], // edh-top-9 (Commander lane edh-top; path order: after edh-top-8): double the counters you have
  ['zz-cloud/edh-zones-1.json', cloudEdhZones1], // edh-zones-1 (Commander effort, lane edh-zones; path order: 'edh' sorts after 'cmd5', before 'look3'): library and graveyard moves, see the file
  ['zz-cloud/edh-zones-10.json', cloudEdhZones10], // edh-zones-10 (Commander effort, lane edh-zones; path order: 'edh-zones-10' sorts after 'edh-zones-1.json', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-11.json', cloudEdhZones11], // edh-zones-11 (Commander effort, lane edh-zones; path order: 'edh-zones-11' sorts after 'edh-zones-1', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-12.json', cloudEdhZones12], // edh-zones-12 (Commander effort, lane edh-zones; path order: 'edh-zones-12' sorts after 'edh-zones-10', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-13.json', cloudEdhZones13], // edh-zones-13 (Commander effort, lane edh-zones; path order: 'edh-zones-13' sorts after 'edh-zones-1', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-14.json', cloudEdhZones14], // edh-zones-14 (Commander effort, lane edh-zones; path order: 'edh-zones-14' sorts after 'edh-zones-12', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-15.json', cloudEdhZones15], // edh-zones-15 (Commander effort, lane edh-zones; path order: 'edh-zones-15' sorts after 'edh-zones-12', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-16.json', cloudEdhZones16], // edh-zones-16 (Commander effort, lane edh-zones; path order: 'edh-zones-16' sorts after 'edh-zones-15', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-17.json', cloudEdhZones17], // edh-zones-17 (Commander effort, lane edh-zones; path order: 'edh-zones-17' sorts after 'edh-zones-14', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-18.json', cloudEdhZones18], // edh-zones-18 (Commander effort, lane edh-zones; path order: 'edh-zones-18' sorts after 'edh-zones-15', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-19.json', cloudEdhZones19], // edh-zones-19 (Commander effort, lane edh-zones; path order: 'edh-zones-19' sorts after 'edh-zones-17', before 'edh-zones-2'): see the file
  ['zz-cloud/edh-zones-2.json', cloudEdhZones2], // edh-zones-2 (Commander effort, lane edh-zones; path order: 'edh-zones-2' sorts right after 'edh-zones-1'): see the file
  ['zz-cloud/edh-zones-20.json', cloudEdhZones20], // edh-zones-20 (Commander effort, lane edh-zones; path order: 'edh-zones-20' sorts right after 'edh-zones-2.json'): see the file
  ['zz-cloud/edh-zones-21.json', cloudEdhZones21], // edh-zones-21 (Commander effort, lane edh-zones; path order: 'edh-zones-21' sorts after 'edh-zones-2.json', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-22.json', cloudEdhZones22], // edh-zones-22 (Commander effort, lane edh-zones; path order: 'edh-zones-22' sorts after 'edh-zones-21', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-24.json', cloudEdhZones24], // edh-zones-24 (Commander effort, lane edh-zones; path order: 'edh-zones-24' sorts after 'edh-zones-22', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-25.json', cloudEdhZones25], // edh-zones-25 (Commander effort, lane edh-zones; path order: 'edh-zones-25' sorts after 'edh-zones-22', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-26.json', cloudEdhZones26], // edh-zones-26 (Commander effort, lane edh-zones; path order: 'edh-zones-26' sorts after 'edh-zones-24', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-27.json', cloudEdhZones27], // edh-zones-27 (Commander effort, lane edh-zones; path order: 'edh-zones-27' sorts after 'edh-zones-25', before 'edh-zones-3'): see the file
  ['zz-cloud/edh-zones-3.json', cloudEdhZones3], // edh-zones-3 (Commander effort, lane edh-zones; path order: after 'edh-zones-1', before 'look3'): see the file
  ['zz-cloud/edh-zones-4.json', cloudEdhZones4], // edh-zones-4 (Commander effort, lane edh-zones; path order: after 'edh-zones-3', before 'look3'): see the file
  ['zz-cloud/edh-zones-5.json', cloudEdhZones5], // edh-zones-5 (Commander effort, lane edh-zones; path order: after 'edh-zones-3', before 'look3'): see the file
  ['zz-cloud/edh-zones-6.json', cloudEdhZones6], // edh-zones-6 (Commander effort, lane edh-zones; path order: after 'edh-zones-4', before 'look3'): see the file
  ['zz-cloud/edh-zones-7.json', cloudEdhZones7], // edh-zones-7 (Commander effort, lane edh-zones; path order: after 'edh-zones-4', before 'look3'): see the file
  ['zz-cloud/edh-zones-8.json', cloudEdhZones8], // edh-zones-8 (Commander effort, lane edh-zones; path order: after 'edh-zones-4', before 'look3'): see the file
  ['zz-cloud/edh-zones-9.json', cloudEdhZones9], // edh-zones-9 (Commander effort, lane edh-zones; path order: after 'edh-zones-6', before 'look3'): see the file
  ['zz-cloud/fix-dungeon-rooms.json', cloudFixDungeonRooms], // fix-dungeon-rooms (the dungeon rooms Oubliette, Runestone Caverns, Mad Wizard's Lair, Throne of the Dead Three; code fixdr; path order: after edh-zones-*, before look3): see the file
  ['zz-cloud/look3.json', cloudLook3], // LOOK3: "If you don't put the card onto the battlefield / into your hand, ..." after the card was looked at (CR 608.2c, 701.20e)
  ['zz-cloud/nau-1.json', cloudNau1], // spell copy exception adding Creature type, subtypes and base power/toughness (CR 707.9b, 707.10f, 205.1b, 613.4b)
  ['zz-cloud/nau-dune-1.json', cloudNauDune1], // nau-dune-1: Nauctis & Secret Lair x Dune preview patterns
  ['zz-cloud/p2-attack-block-1.json', cloudP2AttackBlock1], // p2-attack-block-1 (lane p2-attack-block; path order: 'p2-' sorts after 'look3', before 'r3-'): attack and block restrictions (CR 506.5, 508.1c, 509.1b, 702.14)
  ['zz-cloud/p2-attack-block-2.json', cloudP2AttackBlock2], // p2-attack-block-2 (lane p2-attack-block; path order: 'p2-' sorts after 'look3', before 'r3-'): attack and block restrictions II (CR 509.1b, 609.4, 702.3b)
  ['zz-cloud/p2-c-dieroll-1.json', cloudP2CDieroll1], // p2-c-dieroll-1 (Phase 2 lane p2-c-dieroll; path order: 'p2-c-' sorts after 'look3', before 'p2-copy'): die rolls and result tables (CR 706)
  ['zz-cloud/p2-coinflip-1.json', cloudP2Coinflip1], // p2-coinflip-1 (Phase 2 lane p2-coinflip; path order: 'p2-coinflip' sorts before 'p2-copy-perm'): random choices: return at random from your graveyard, reveal at random from a hand, damage to an object chosen at random (CR 608.2d)
  ['zz-cloud/p2-coinflip-2.json', cloudP2Coinflip2], // p2-coinflip-2 (Phase 2 lane p2-coinflip; path order: after 'p2-coinflip-1', before 'p2-copy-perm'): random discards after a draw, a reveal at random then a life loss (CR 701.9b, 701.20a)
  ['zz-cloud/p2-coinflip-3.json', cloudP2Coinflip3], // p2-coinflip-3 (Phase 2 lane p2-coinflip; path order: after 'p2-coinflip-2', before 'p2-copy-perm'): a random return to the battlefield, tokens for each flip you win (CR 608.2d, 705.2)
  ['zz-cloud/p2-combat-flow-1.json', cloudP2CombatFlow1], // p2-combat-flow-1 (Phase 2 lane p2-combat-flow; path order: 'p2-' sorts after 'look3', before 'r3-'): combat flow, see the file's templates
  ['zz-cloud/p2-combat-flow-2.json', cloudP2CombatFlow2], // p2-combat-flow-2 (Phase 2 lane p2-combat-flow; path order: 'p2-combat' sorts after 'look3', before 'p2-copy'): "becomes blocked" as an effect, tokens that are attacking
  ['zz-cloud/p2-copy-perm-1.json', cloudP2CopyPerm1], // p2-copy-perm-1 (lane p2-copy-perm; path order: 'p2-' sorts after 'look3', before 'r3-'): copy exceptions as one list hole, CopyExcept (CR 707.9b)
  ['zz-cloud/p2-copy-spell-1.json', cloudP2CopySpell1], // p2-copy-spell-1 (lane p2-copy-spell; path order: 'p2-copy-spell' sorts after 'p2-copy-perm', before 'p2-counters'): another player's optional copy of this spell, the Chain spells (CR 707.10c, 608.2d)
  ['zz-cloud/p2-copy-spell-3.json', cloudP2CopySpell3], // p2-copy-spell-3 (lane p2-copy-spell; path order: after 'p2-copy-spell-1', before 'p2-counters'): a copy of a spell another player makes and the new targets they may choose (CR 707.10c)
  ['zz-cloud/p2-cost-parts-1.json', cloudP2CostParts1], // p2-cost-parts-1 (lane p2-cost-parts; path order: 'p2-' sorts after 'look3', before 'r3-'): a choice of three additional costs (CR 601.2b, 118.8)
  ['zz-cloud/p2-cost-statics-1.json', cloudP2CostStatics1], // p2-cost-statics-1 (Phase 2 lane p2-cost-statics; path order: 'p2-cos' sorts after 'p2-cop', before 'p2-cou'): cost statics, reductions and increases by quantities and conditions, alternative costs with conditions (CR 601.2f, 118.7, 118.9)
  ['zz-cloud/p2-cost-statics-2.json', cloudP2CostStatics2], // p2-cost-statics-2 (Phase 2 lane p2-cost-statics; path order: 'p2-cos' sorts after 'p2-cop', before 'p2-cou'; p2-cost-statics-1 sorts before it): cost changes by what a spell or an ability targets (CR 601.2c, 601.2f, 115.9b)
  ['zz-cloud/p2-counters-move-1.json', cloudP2CountersMove1], // p2-counters-move-1 (Phase 2 lane p2-counters-move; path order: 'p2-counters-m' sorts before 'p2-counters-s'): moving counters of any kind, all counters, any number of counters (CR 122.5)
  ['zz-cloud/p2-counters-move-3.json', cloudP2CountersMove3], // p2-counters-move-3 (Phase 2 lane p2-counters-move; path order: 'p2-counters-m' sorts before 'p2-counters-s'): the count before a pump, 'For each <qty>, <obj> gets <pt> <dur>' (CR 613.4c)
  ['zz-cloud/p2-counters-move-4.json', cloudP2CountersMove4], // p2-counters-move-4 (Phase 2 lane p2-counters-move; path order after p2-counters-move-1 (and -3), before p2-counters-state-1): any number of counters moved onto a group, divided (CR 122.5)
  ['zz-cloud/p2-counters-state-1.json', cloudP2CountersState1], // p2-counters-state-1 (lane p2-counters-state; path order: 'p2-' sorts after 'look3', before 'r3-'): counters as state, exile with counters, pumps per counter on it (CR 122.1)
  ['zz-cloud/p2-counters-state-2.json', cloudP2CountersState2], // p2-counters-state-2 (lane p2-counters-state; path order: 'p2-' sorts after 'look3', before 'r3-'): counted quantities, see the file
  ['zz-cloud/p2-damage-1.json', cloudP2Damage1], // p2-damage-1 (Phase 2 lane p2-damage; path order: 'p2-damage-1' sorts after 'look3', before 'r3-choose'): damage effects, see the file's templates
  ['zz-cloud/p2-damage-2.json', cloudP2Damage2], // p2-damage-2 (Phase 2 lane p2-damage; path order: 'p2-damage-2' sorts after 'p2-counters-state-1', before 'p2-player-rules-1'): damage effects, see the file's templates
  ['zz-cloud/p2-damage-3.json', cloudP2Damage3], // p2-damage-3 (Phase 2 lane p2-damage; path order: 'p2-damage-3' sorts after 'p2-damage-2'): damage effects, see the file's templates
  ['zz-cloud/p2-dig-1.json', cloudP2Dig1], // p2-dig-1 (Phase 2 lane p2-dig; path order: 'p2-' sorts after 'look3', before 'r3-'): "play with the top card of your library revealed" (permit revealTop, CR 401.2) and the lane's digs
  ['zz-cloud/p2-exile-play-1.json', cloudP2ExilePlay1], // p2-exile-play-1 (Phase 2 lane p2-exile-play; path order: 'p2-' sorts after 'look3', before 'r3-'): play and cast from exile, cards exiled with ~ (CR 607.2a)
  ['zz-cloud/p2-graveyard-1.json', cloudP2Graveyard1], // p2-graveyard-1 (Phase 2 lane p2-graveyard; path order: 'p2-graveyard-1' sorts after 'look3', before 'r3-choose'): cast from the graveyard and graveyard riders, see the file
  ['zz-cloud/p2-graveyard-2.json', cloudP2Graveyard2], // p2-graveyard-2 (Phase 2 lane p2-graveyard; path order: 'p2-graveyard-2' sorts after 'p2-counters-state', before 'p2-player-rules'): "can't enter the battlefield" from graveyards and libraries, "can't cast spells from graveyards or libraries / exile" (CR 614.17d, 601.3)
  ['zz-cloud/p2-group-actions-1.json', cloudP2GroupActions1], // p2-group-actions-1 (lane p2-group-actions; path order: 'p2-group' sorts after 'p2-counters', before 'p2-player'): each player keeps what they choose, the rest go (CR 608.2d)
  ['zz-cloud/p2-group-actions-2.json', cloudP2GroupActions2], // p2-group-actions-2 (lane p2-group-actions; path order: 'p2-group' sorts after 'p2-counters', before 'p2-player'): each opponent may scry / put a card from their hand onto the battlefield (CR 608.2d)
  ['zz-cloud/p2-mana-1.json', cloudP2Mana1], // p2-mana-1 (Phase 2 lane p2-mana; path order: 'p2-mana-1' sorts after 'look3', before 'r3-'): mana abilities, see the file
  ['zz-cloud/p2-mana-2.json', cloudP2Mana2], // p2-mana-2 (Phase 2 lane p2-mana; path order: after 'p2-counters-state-1', before 'p2-player-rules-1'): devotion mana, see the file
  ['zz-cloud/p2-misc-1.json', cloudP2Misc1], // p2-misc-1 (Phase 2 lane p2-misc; path order: 'p2-' sorts after 'look3', before 'r3-'): day/night (CR 732), keyword actions and small mechanics
  ['zz-cloud/p2-misc-2.json', cloudP2Misc2], // p2-misc-2 (Phase 2 lane p2-misc; path order: 'p2-misc' sorts after 'p2-counters', before 'p2-player'): trigger doublers of spells, a player's protection from everything
  ['zz-cloud/p2-modal-1.json', cloudP2Modal1], // p2-modal-1 (Phase 2 lane p2-modal; path order: 'p2-modal' sorts after 'p2-counters', before 'p2-player'): "choose any number of <creatures> with different powers" (CR 208.1, 608.2d)
  ['zz-cloud/p2-player-rules-1.json', cloudP2PlayerRules1], // p2-player-rules-1 (Phase 2 lane p2-player-rules; path order: 'p2-' sorts after 'look3', before 'r3-'): player rules and riders: "lose K and can't have or gain K", detain, untap limits, draw limits
  ['zz-cloud/p2-player-rules-2.json', cloudP2PlayerRules2], // p2-player-rules-2 (Phase 2 lane p2-player-rules; path order: 'p2-' sorts after 'look3', before 'r3-'): clash with an opponent / defending player, "If you win, ... Otherwise, ..." (CR 701.30)
  ['zz-cloud/p2-player-rules-3.json', cloudP2PlayerRules3], // p2-player-rules-3 (Phase 2 lane p2-player-rules; path order: after 'p2-player-rules-2'): "As long as C, your opponents can't cast spells during your turn" (CR 611.3a)
  ['zz-cloud/p2-pt-1.json', cloudP2Pt1], // p2-pt-1 (Phase 2 lane p2-pt; path order: 'p2-' sorts after 'look3', before 'r3-'): power/toughness pumps and exchanges, see the file
  ['zz-cloud/p2-pt-2.json', cloudP2Pt2], // p2-pt-2 (Phase 2 lane p2-pt; path order: 'p2-pt' sorts after 'p2-player', before 'p2-replace'): group pumps with grants and per-object counts, see the file
  ['zz-cloud/p2-pt-3.json', cloudP2Pt3], // p2-pt-3 (Phase 2 lane p2-pt; path order: 'p2-pt' sorts after 'p2-player', before 'p2-replace'): group and attached pumps (counts, colors, conditions), see the file
  ['zz-cloud/p2-refs-1.json', cloudP2Refs1], // p2-refs-1 (Phase 2 lane p2-refs; path order: 'p2-refs-1' sorts after 'look3', before 'r3-choose'): plural "the exiled cards" links (CR 607.2a)
  ['zz-cloud/p2-refs-2.json', cloudP2Refs2], // p2-refs-2 (Phase 2 lane p2-refs; path order: 'p2-refs-2' sorts after 'look3', before 'r3-choose'): "<noun> destroyed this way can't be regenerated" (CR 701.19c)
  ['zz-cloud/p2-refs-3.json', cloudP2Refs3], // p2-refs-3 (Phase 2 lane p2-refs; path order: 'p2-refs-3' sorts after 'p2-refs-2', before 'p2-replace-damage-1'): "spells with the chosen name can't be cast" (CR 601.3, 607.2d)
  ['zz-cloud/p2-replace-damage-1.json', cloudP2ReplaceDamage1], // p2-replace-damage-1 (Phase 2 lane p2-replace-damage; path order: 'p2-' sorts after 'look3', before 'r3-'): damage prevention and replacement statics and shields (CR 615, 614.1a)
  ['zz-cloud/p2-replace-damage-2.json', cloudP2ReplaceDamage2], // p2-replace-damage-2 (Phase 2 lane p2-replace-damage; path order: 'p2-' sorts after 'look3', before 'r3-'): damage-increase replacements (CR 614.1a, 120.3)
  ['zz-cloud/p2-replace-damage-3.json', cloudP2ReplaceDamage3], // p2-replace-damage-3 (Phase 2 lane p2-replace-damage; path order: 'p2-' sorts after 'look3', before 'r3-'): damage redirection (CR 614.9)
  ['zz-cloud/p2-replace-damage-4.json', cloudP2ReplaceDamage4], // p2-replace-damage-4 (Phase 2 lane p2-replace-damage): prevention leftovers: during your turn, to a group by sources, the next time an object or a described source of your choice (CR 615)
  ['zz-cloud/p2-replace-events-1.json', cloudP2ReplaceEvents1], // p2-replace-events-1 (Phase 2 lane p2-replace-events; path order: 'p2-' sorts after 'look3', before 'r3-'): event replacements (CR 614.1a): counters, tokens, life, mill, draws
  ['zz-cloud/p2-replace-events-2.json', cloudP2ReplaceEvents2], // p2-replace-events-2 (Phase 2 lane p2-replace-events; path order: 'p2-' sorts after 'look3', before 'r3-'): event replacements (CR 614.1a): leave the battlefield, exile instead
  ['zz-cloud/p2-replace-events-3.json', cloudP2ReplaceEvents3], // p2-replace-events-3 (Phase 2 lane p2-replace-events; path order: 'p2-replace-events-3' sorts after 'p2-replace-events-1', before 'r3-'): event replacements (CR 614.1a): extra turns, draws, scry
  ['zz-cloud/p2-typechange-1.json', cloudP2Typechange1], // p2-typechange-1 (Phase 2 lane p2-typechange; path order: 'p2-' sorts after 'look3', before 'r3-'): type changes, see the file
  ['zz-cloud/p2-typechange-2.json', cloudP2Typechange2], // p2-typechange-2 (lane p2-typechange): colors and types added, becomes a <color> artifact, ~ becomes an enchantment
  ['zz-cloud/p2-typechange-3.json', cloudP2Typechange3], // p2-typechange-3 (Phase 2 lane p2-typechange; path order: 'p2-' sorts after 'p2-replace-', before 'r3-'): see the file
  ['zz-cloud/p2-typechange-4.json', cloudP2Typechange4], // p2-typechange-4 (lane p2-typechange): all creature types with a pump, see the file
  ['zz-cloud/p2-zone-moves-1.json', cloudP2ZoneMoves1], // p2-zone-moves-1 (Phase 2 lane p2-zone-moves; path order: 'p2-zone-moves-1' sorts after 'look3', before 'r3-choose'): wheels, "then draws that many cards minus N", "the greatest number of cards a player discarded this way" (CR 701.9a, 121.1)
  ['zz-cloud/p2-zone-moves-2.json', cloudP2ZoneMoves2], // p2-zone-moves-2 (Phase 2 lane p2-zone-moves; path order: 'p2-zone-moves-2' sorts after the other 'p2-' files, before 'r3-choose'): "put that card into your hand and the rest into your graveyard" after a reveal until (CR 701.20a, 608.2c)
  ['zz-cloud/pc-combat-1.json', cloudPcCombat1], // pc-combat-1 (Commander precon lane pc-combat; path order: 'pc-combat-1' sorts after 'p2-zone-moves-1', before 'r1'): combat triggers and riders, see the file's templates
  ['zz-cloud/pc-combat-2.json', cloudPcCombat2], // pc-combat-2 (precon lane pc-combat; path order: 'pc-combat-2' sorts before 'pc-exile-play-1'): put a card from hand onto the battlefield tapped and attacking
  ['zz-cloud/pc-combat-4.json', cloudPcCombat4], // pc-combat-4 (precon lane pc-combat; path order: 'pc-combat-4' sorts before 'pc-exile-play-1'): draw cards and gain control of this permanent, untap it
  ['zz-cloud/pc-counters-1.json', cloudPcCounters1], // pc-counters-1 (precon lane pc-counters; path order: 'pc-' sorts after 'p2-', before 'r3-'): counters and energy, see the file
  ['zz-cloud/pc-counters-2.json', cloudPcCounters2], // pc-counters-2 (precon lane pc-counters; path order: 'pc-' sorts after 'p2-', before 'r3-'): pumps counting counters, see the file
  ['zz-cloud/pc-counters-3.json', cloudPcCounters3], // pc-counters-3 (precon lane pc-counters; path order: 'pc-counters-3' after 'pc-counters-2'): energy per object, see the file
  ['zz-cloud/pc-exile-play-1.json', cloudPcExilePlay1], // pc-exile-play-1 (precon lane pc-exile-play; path order: 'pc-' sorts after 'p2-', before 'r3-'): casting and playing from exile, copies of spells
  ['zz-cloud/pc-exile-play-2.json', cloudPcExilePlay2], // pc-exile-play-2 (precon lane pc-exile-play; path order: after 'p2-', before 'r3-'): the first spell cast each turn
  ['zz-cloud/pc-exile-play-3.json', cloudPcExilePlay3], // pc-exile-play-3 (precon lane pc-exile-play; path order: after 'pc-exile-play-2', before 'r3-'): the next spell has cascade or storm
  ['zz-cloud/pc-exile-play-4.json', cloudPcExilePlay4], // pc-exile-play-4 (precon lane pc-exile-play; path order: after 'pc-exile-play-1', before 'r3-'): cast spells from among a group this turn, pay life
  ['zz-cloud/pc-keywords-mana-1.json', cloudPcKeywordsMana1], // pc-keywords-mana-1 (precon lane keywords-mana; path order: 'pc-' sorts after 'p2-', before 'r3-'): "Choose a color. Add one mana of that color for each <kind> counter on <object>"
  ['zz-cloud/pc-keywords-mana-2.json', cloudPcKeywordsMana2], // pc-keywords-mana-2 (precon lane keywords-mana; path order: 'pc-' sorts after 'p2-', before 'r3-'): mana riders and mana abilities, see the file
  ['zz-cloud/pc-keywords-mana-3.json', cloudPcKeywordsMana3], // pc-keywords-mana-3 (precon lane keywords-mana; path order: 'pc-' sorts after 'p2-', before 'r3-'): "faces a villainous choice"
  ['zz-cloud/pc-players-1.json', cloudPcPlayers1], // pc-players-1 (precon lane pc-players; path order: 'pc-' sorts after 'p2-zone-moves-1', before 'r3-'): imp gain life equal, draw N cards for each, loses life equal unless
  ['zz-cloud/pc-players-2.json', cloudPcPlayers2], // pc-players-2 (precon lane pc-players; path order after pc-players-1): draw N cards if <condition>
  ['zz-cloud/pc-players-3.json', cloudPcPlayers3], // pc-players-3 (precon lane pc-players; path order after pc-players-2): damage unless they control
  ['zz-cloud/pc-statics-1.json', cloudPcStatics1], // pc-statics-1 (precon lane pc-statics; path order: 'pc-' sorts after 'p2-zone-moves-1', before 'r3-choose'): see the file
  ['zz-cloud/pc-statics-2.json', cloudPcStatics2], // pc-statics-2 (precon lane pc-statics; path order: 'pc-' sorts after 'p2-zone-moves-1', before 'r3-choose'): see the file
  ['zz-cloud/pc-tokens-1.json', cloudPcTokens1], // pc-tokens-1 (lane pc-tokens, precon decks; path order: 'pc-tokens-1' sorts after 'p2-zone-moves-1', before 'r3-choose'): token and copy readings
  ['zz-cloud/pc-tokens-2.json', cloudPcTokens2], // pc-tokens-2 (lane pc-tokens, precon decks; path order: 'pc-tokens-2' sorts after 'pc-players-1', before 'r3-choose'): copies, replacements
  ['zz-cloud/pc-zones-1.json', cloudPcZones1], // pc-zones-1 (precon lane pc-zones; appended at the end of the zz-cloud block): library placement, reveal until and put all revealed, digs
  ['zz-cloud/pc-zones-2.json', cloudPcZones2], // pc-zones-2 (precon lane pc-zones; path order: 'pc-' sorts after 'p2-zone-moves-1', before 'r3-'): searches that share a land type, each player searches and puts onto the battlefield, manifest by another player, a color and a type added to a returned creature
  ['zz-cloud/pc-zones-3.json', cloudPcZones3], // pc-zones-3 (precon lane pc-zones; path order: 'pc-zones' sorts after 'pc-players', before 'r3-'): conditional permissions to play lands and cast spells from the top of the library
  ['zz-cloud/r3-choose.json', cloudR3Choose], // r3-choose (Standard round 3; path order: 'r3-' sorts after 'look3', before 'std-'): targets, choices and modes, on Cloud std-eoe's "choose <targets>" (CR 601.2b-c, 700.2)
  ['zz-cloud/r3-copy.json', cloudR3Copy], // r3-copy (Standard round 3, path order: 'r3-' sorts after 'look3', before 'std-'): copies and control: token copies made by another player, "becomes a copy" with a leading duration or an exception, "become copies" (CR 707, 706, 108.4)
  ['zz-cloud/r3-cost.json', cloudR3Cost], // r3-cost (Standard round 3, path order: 'r3-cost' sorts after 'look3', before 'std-'): costs and mana (CR 601.2f, 118, 605, 106)
  ['zz-cloud/r3-dig.json', cloudR3Dig], // r3-dig (Standard round 3): library digs and impulse play: reveal until, the rest, at random (CR 701.20, 401, 608.2c); path order: 'r3-dig' sorts after 'look3'
  ['zz-cloud/r3-fx.json', cloudR3Fx], // Standard round 3, r3-fx: conditions, turn history and one-shot effects no other slice reads (path order: 'r3-fx' sorts after 'look3', before 'std-')
  ['zz-cloud/r3-mech.json', cloudR3Mech], // Standard round 3 r3-mech (path order: 'r3-mech' sorts after 'look3', before 'std-'): set mechanics and words the lexicon lacks: coin flips, ...
  ['zz-cloud/r3-moved.json', cloudR3Moved], // Standard round 3, r3-moved: what an earlier instruction or a cost moved, beyond C7 and C8 (CR 608.2c, 608.2h; path order: 'r3-moved' sorts after 'r3-mech', before 'std-')
  ['zz-cloud/r3-refs.json', cloudR3Refs], // Standard round 3, r3-refs: references and durations, antecedents a template does not read (path order: 'r3-refs' sorts after 'r3-mech', before 'r3-repl'; CR 608.2c, 611.2)
  ['zz-cloud/r3-repl.json', cloudR3Repl], // Cloud r3-repl (Standard round 3, path order: 'r3-' sorts after 'look3', before 'std-'): replacement and prevention effects (CR 614, 615, 616)
  ['zz-cloud/r3-static.json', cloudR3Static], // r3-static (Standard round 3): static and continuous effects: "can't" rules, permissions, rule changes, granted abilities (CR 604, 609.4, 611.3a, 613)
  ['zz-cloud/r3-trig.json', cloudR3Trig], // Standard round 3, r3-trig: trigger conditions no template read (CR 603), intervening "if" clauses (CR 603.4), triggers of the card itself off the battlefield (CR 113.6k); path order: 'r3-trig' sorts after 'r3-fx', before 'std-'
  ['zz-cloud/r4-copy.json', cloudR4Copy], // r4-copy (Standard round 4, path order: 'r4-' sorts after 'r3-', before 'std-'): copies and control, held-out and leftover units: enters as a copy, becomes a copy, copy a card and cast the copy, gain control (CR 707, 706, 108.4)
  ['zz-cloud/r4-cost.json', cloudR4Cost], // r4-cost (Standard round 4; path order: 'r4-' sorts after 'r3-fx', before 'std-'): costs, mana and choices (CR 601.2b-f, 602.5, 106, 118, 605)
  ['zz-cloud/r4-dig.json', cloudR4Dig], // r4-dig (Standard round 4, path order: 'r4-dig' sorts after 'r3-static', before 'std-'): library digs and impulse play, held-out and leftover units (CR 401, 701.20, 601.3, 608.2c)
  ['zz-cloud/r4-fxb.json', cloudR4Fxb], // Standard round 4, r4-fxb: one-shot effects on the board and the turn (counters, damage, P/T, abilities lost, tokens, tap/untap, extra steps, life; path order: 'r4-fxb' sorts after 'r3-fx', before 'std-')
  ['zz-cloud/r4-fxz.json', cloudR4Fxz], // Standard round 4, r4-fxz: one-shot effects on cards, zones and players no other slice reads (path order: 'r4-fxz' sorts after 'r3-fx', before 'std-')
  ['zz-cloud/r4-mech.json', cloudR4Mech], // Standard round 4 r4-mech (path order: 'r4-mech' sorts after 'r3-', before 'std-'): set mechanics and words the lexicon lacks, both halves
  ['zz-cloud/r4-moved.json', cloudR4Moved], // Standard round 4, r4-moved: "this way" results of an earlier instruction, held-out units of r3-moved's family (CR 608.2c, 608.2h, 603.12; path order: 'r4-moved' sorts after 'r3-moved', before 'std-')
  ['zz-cloud/r4-refs.json', cloudR4Refs], // Standard round 4, r4-refs: references and durations, both halves of Standard (path order: 'r4-refs' sorts after 'r3-refs', before 'std-'; CR 608.2c, 611.2)
  ['zz-cloud/r4-repl.json', cloudR4Repl], // Cloud r4-repl (Standard round 4, path order: 'r4-' sorts after 'r3-', before 'std-'): replacement and prevention effects (CR 614, 615, 616)
  ['zz-cloud/r4-static.json', cloudR4Static], // r4-static (Standard round 4, both halves): static and continuous effects: compound statics, "as long as" conditions, granted abilities, combat restrictions (CR 604, 611, 613)
  ['zz-cloud/r4-trig.json', cloudR4Trig], // Standard round 4, r4-trig: trigger conditions (CR 603) and intervening "if" clauses (CR 603.4) of the round-4 backlog, both halves (path order: 'r4-trig' sorts after 'r3-trig', before 'std-')
  ['zz-cloud/r5-cost.json', cloudR5Cost], // r5-cost (Standard round 5; path order: 'r5-' sorts after 'r4-cost', before 'std-'): costs, mana and choices, the engine mechanisms r4-cost left (CR 601.2b-f, 602.5, 106, 118, 605, 700.2)
  ['zz-cloud/r5-dig.json', cloudR5Dig], // r5-dig (Standard round 5, path order: 'r5-dig' sorts after 'r4-dig', before 'std-'): the library digs and impulse play round 4 left: piles, "the revealed cards", opponents' choices among cards (CR 401, 608.2c-d, 701.20)
  ['zz-cloud/r5-fxb.json', cloudR5Fxb], // Standard round 5, r5-fxb: r4-fxb's family continued (one-shot effects on the board and the turn) and the engine mechanisms its skipped units needed (path order: 'r5-fxb' sorts after 'r4-fxb', before 'std-')
  ['zz-cloud/r5-fxz.json', cloudR5Fxz], // Standard round 5, r5-fxz: one-shot effects on cards, zones and players, continuing r4-fxz (path order: 'r5-fxz' sorts after 'r4-fxz', before 'std-')
  ['zz-cloud/r5-mech.json', cloudR5Mech], // Standard round 5 r5-mech (path order: 'r5-mech' sorts after 'r4-', before 'std-'): set mechanics, words the lexicon lacks and copy leftovers, both halves
  ['zz-cloud/r5-moved.json', cloudR5Moved], // Standard round 5, r5-moved: "this way" results round 4 left (CR 608.2c, 608.2h, 607.2a; path order: 'r5-moved' sorts after 'r4-moved', before 'std-')
  ['zz-cloud/r5-refs.json', cloudR5Refs], // Standard round 5, r5-refs: references and durations, the mechanisms r4-refs skipped (path order: 'r5-refs' sorts after 'r4-refs', before 'std-'; CR 608.2c, 611.2, 603.7, 607.2a)
  ['zz-cloud/r5-repl.json', cloudR5Repl], // Cloud r5-repl (Standard round 5, path order: 'r5-' sorts after 'r4-', before 'std-'): replacement and prevention effects (CR 614, 615, 616)
  ['zz-cloud/r5-static.json', cloudR5Static], // r5-static (Standard round 5): static and continuous effects: the costs to attack and block (CR 508.1h-j, 509.1d-f), ...
  ['zz-cloud/r5-trig.json', cloudR5Trig], // Standard round 5, r5-trig: trigger conditions (CR 603) and intervening "if" clauses (CR 603.4) the round-4 slice skipped (path order: 'r5-trig' sorts after 'r4-trig', before 'std-')
  ['zz-cloud/std-blb.json', cloudStdBlb], // std-blb: the Standard backlog of Bloomburrow (blb), path order ('std-blb' sorts before 'std-hob'): see the file's templates
  ['zz-cloud/std-cardcopy-1.json', cloudStdCardcopy1], // std-cardcopy-1 (lane std-cardcopy; path order: 'std-ca' sorts after 'std-blb', before 'std-dft'): copies of cards exiled with a source (CR 607.2a, 707.12), see the file
  ['zz-cloud/std-cardcopy-13.json', cloudStdCardcopy13], // std-cardcopy-13 (lane std-cardcopy; path order: 'std-cardcopy-13' sorts after 'std-cardcopy-1.', before 'std-cardcopy-2'): a described card exiled from your graveyard at random and a tapped token copy (CR 608.2d, 707.2, 110.5b); carried over from std-cardcopy-4
  ['zz-cloud/std-cardcopy-2.json', cloudStdCardcopy2], // std-cardcopy-2: copies of cards exiled with a source, linked across abilities (CR 607.2a, 707.2)
  ['zz-cloud/std-cardcopy-3.json', cloudStdCardcopy3], // std-cardcopy-3 (lane std-cardcopy; path order: 'std-ca' sorts after 'std-blb', before 'std-dft'): cards exiled as a permanent enters and copies of them (CR 614.12a, 607.2a, 707.9), see the file
  ['zz-cloud/std-cardcopy-5.json', cloudStdCardcopy5], // std-cardcopy-5 (lane std-cardcopy; path order: 'std-cardcopy-5' sorts after 'std-blb', before 'std-dft'): "one or more creatures you control and/or creature cards in your graveyard are put into exile", a choice from among them, a copy until end of turn with an exception (CR 603.2c, 707.9a)
  ['zz-cloud/std-cardcopy-7.json', cloudStdCardcopy7], // std-cardcopy-7 (lane std-cardcopy; path order: after 'std-cardcopy-5', before 'std-combat-1'): copies of cards cast up to N or within a total mana value, a target per card type, a cost totalling mana symbols (CR 707.12, 608.2d, 115.1), see the file
  ['zz-cloud/std-cardcopy-9.json', cloudStdCardcopy9], // std-cardcopy-9 (lane std-cardcopy; path order: after the other 'std-cardcopy-*' files, before 'std-dft'): the last chosen card and its activated and triggered abilities (CR 607.2d, 613.1f)
  ['zz-cloud/std-combat-1.json', cloudStdCombat1], // std-combat-1 (lane std-combat; path order: 'std-combat-1' sorts after 'std-blb', before 'std-dft'): combat and attack triggers, see the file's templates
  ['zz-cloud/std-combat-2.json', cloudStdCombat2], // std-combat-2 (lane std-combat; path order: 'std-combat-2' sorts after 'std-blb', before 'std-dft'): "Do the same for <keywords>" (CR 608.2c, 122.1b)
  ['zz-cloud/std-combat-5.json', cloudStdCombat5], // std-combat-5 (lane std-combat; path order: 'std-combat-5' sorts after 'std-blb' and 'std-combat-1', before 'std-dft'): a secret choice, three tokens, "if <obj> is the chosen type"
  ['zz-cloud/std-control-1.json', cloudStdControl1], // std-control-1 (lane std-control; path order: 'std-control-1' sorts after 'std-blb', before 'std-dft'): speed reduction, see the file's templates
  ['zz-cloud/std-control-3.json', cloudStdControl3], // std-control-3 (lane std-control; path order: 'std-control-3' sorts after 'std-blb', before 'std-dft'): controlling another player (CR 724)
  ['zz-cloud/std-copy-1.json', cloudStdCopy1], // std-copy-1 (lane std-copy; path order: 'std-copy-1' sorts after 'std-blb', before 'std-dft'): spell copies, "can't be copied" (CR 707.10)
  ['zz-cloud/std-copy-2.json', cloudStdCopy2], // std-copy-2 (lane std-copy; path order: 'std-copy-2' sorts after 'std-blb', before 'std-dft'): "each <filter> becomes prepared" (CR 723.3a)
  ['zz-cloud/std-copy-3.json', cloudStdCopy3], // std-copy-3 (lane std-copy; path order: 'std-copy-3' sorts after 'std-copy-1', before 'std-dft'): "When that mana is spent to cast ..." (CR 106.6, 603.2)
  ['zz-cloud/std-copy-4.json', cloudStdCopy4], // std-copy-4 (lane std-copy; path order: 'std-copy-4' sorts after 'std-blb', before 'std-dft'): an intervening "if it's the first <spell>, ... you've cast this turn" as cast patterns (CR 603.4)
  ['zz-cloud/std-copy-6.json', cloudStdCopy6], // std-copy-6 (lane std-copy; path order: 'std-copy-6' sorts after 'std-blb', before 'std-dft'): copy and exile the spell cast with counters, gaining suspend (CR 702.62)
  ['zz-cloud/std-costs-1.json', cloudStdCosts1], // std-costs-1 (lane std-costs; path order: 'std-costs-1' sorts after 'std-blb', before 'std-dft'): "search ... for any number of cards with that name and exile them" (CR 701.23a, 608.2c)
  ['zz-cloud/std-costs-2.json', cloudStdCosts2], // std-costs-2 (lane std-costs; path order: 'std-costs-2' sorts after 'std-blb', before 'std-dft'): "choose a creature you control or a warped creature card you own in exile" as an additional cost (CR 601.2b)
  ['zz-cloud/std-craft-1.json', cloudStdCraft1], // std-craft-1 (lane std-craft; path order: 'std-craft-1' sorts after 'std-blb', before 'std-dft'): "Craft with a X, a Y, a Z, and a W" (CR 702.167a), "you may put an exiled <card> used to craft ~ onto the battlefield ... tapped and attacking" (CR 702.167c)
  ['zz-cloud/std-craft-2.json', cloudStdCraft2], // std-craft-2 (lane std-craft; path order: after 'std-craft-1', before 'std-dft'): "~ has each activated ability of <the craft link>. You may activate each of those abilities only once each turn." (CR 602.5b, 613.1f)
  ['zz-cloud/std-dft.json', cloudStdDft], // std-dft: the Aetherdrift (dft) Standard backlog (tuning half)
  ['zz-cloud/std-dsk.json', cloudStdDsk], // std-dsk: the Standard backlog of Duskmourn (dsk): aura and equipment riders, counter-kind choices, ... (path order: 'std-dsk' before 'std-hob')
  ['zz-cloud/std-ecl.json', cloudStdEcl], // std-ecl: the Standard backlog of set ecl (Lorwyn Eclipsed); path order: 'std-ecl' sorts before 'std-hob'
  ['zz-cloud/std-eoe.json', cloudStdEoe], // std-eoe: the Standard backlog of Edge of Eternities (eoe), tuning half
  ['zz-cloud/std-exile-play-1-1.json', cloudStdExilePlay11], // std-exile-play-1-1 (lane std-exile-play-1; path order: 'std-exile-play-1-1' sorts after 'std-eoe', before 'std-fdn'): play and cast from exile and the top of a library: life costs, "the exiled cards", mana of any type (CR 601.3, 611.2, 118.9, 609.4b)
  ['zz-cloud/std-exile-play-1-2.json', cloudStdExilePlay12], // std-exile-play-1-2 (lane std-exile-play-1; path order: 'std-exile-play-1-2' sorts after 'std-exile-play-1-1' and 'std-eoe', before 'std-fdn'): "choose a card exiled this way" (CR 608.2c), cast and play permissions of exiled cards
  ['zz-cloud/std-exile-play-1-3.json', cloudStdExilePlay13], // std-exile-play-1-3 (lane std-exile-play-1; path order: 'std-exile-play-1-3' sorts after 'std-exile-play-1-2', before 'std-exile-play-2-2'): each opponent exiles a card from their hand and may play it (cost increase, lands enter tapped), players may play the cards they exiled (CR 601.3, 608.2c)
];
const TEMPLATE_FILE_LIST_4: readonly (readonly [string, unknown])[] = [
  ['zz-cloud/std-exile-play-2-1.json', cloudStdExilePlay21], // std-exile-play-2-1 (lane std-exile-play-2; path order: 'std-exile' sorts after 'std-eoe'): play from exile paying life, exile until each player's total mana value
  ['zz-cloud/std-exile-play-2-2.json', cloudStdExilePlay22], // std-exile-play-2-2 (lane std-exile-play-2; path order: 'std-exile' sorts after 'std-eoe'): a cast spell exiled with a counter as it resolves; cast from among your exiled cards with counters
  ['zz-cloud/std-exile-play-2-3.json', cloudStdExilePlay23], // std-exile-play-2-3 (lane std-exile-play-2; path order: 'std-exile' sorts after 'std-eoe'): exile up to N cards from a player's graveyard; a named cast permission paid by waterbending
  ['zz-cloud/std-exile-play-2-4.json', cloudStdExilePlay24], // std-exile-play-2-4 (lane std-exile-play-2; path order: 'std-exile' sorts after 'std-eoe'): a permission for the cards of a group a comparison picks; for each of those colors
  ['zz-cloud/std-fdn.json', cloudStdFdn], // std-fdn: the Standard backlog of Foundations (fdn): additional combat phase, first time each turn, the sacrificed object as an antecedent, ...
  ['zz-cloud/std-fin.json', cloudStdFin], // std-fin: the Final Fantasy (fin) slice of the Standard backlog (path order: 'std-fin' sorts before 'std-hob')
  ['zz-cloud/std-fra.json', cloudStdFra], // std-fra: the Standard backlog of set fra (design 6.12, tuning half)
  ['zz-cloud/std-freecast-1.json', cloudStdFreecast1], // std-freecast-1: free casts: the first spell each player casts during their turns, the next spell this turn (path order: 'std-freecast' sorts after 'std-fra')
  ['zz-cloud/std-freecast-2.json', cloudStdFreecast2], // std-freecast-2: one spell from your graveyard this turn, enters with a counter and as a subtype (path order: 'std-freecast' sorts after 'std-fra')
  ['zz-cloud/std-freecast-3.json', cloudStdFreecast3], // std-freecast-3: spells you cast that are one or more colors have web-slinging (path order: 'std-freecast' sorts after 'std-fra')
  ['zz-cloud/std-freecast-4.json', cloudStdFreecast4], // std-freecast-4: a face-up cost reduced for each <filter> (path order: 'std-freecast' sorts after 'std-fra')
  ['zz-cloud/std-freecast-5.json', cloudStdFreecast5], // std-freecast-5: plot from the top of your library (path order: after the other std-freecast files)
  ['zz-cloud/std-hob.json', cloudStdHob], // std-hob: the Standard backlog of The Hobbit set (hob): see the file's templates
  ['zz-cloud/std-lci.json', cloudStdLci], // std-lci (The Lost Caverns of Ixalan backlog): explores twice, mixed lists of kinds, ...
  ['zz-cloud/std-library-1.json', cloudStdLibrary1], // std-library-1 (account B lane std-library; path order: 'std-library-1' sorts after 'std-lci', before 'std-misc'): "put any number of <cards> with different powers from among them into your hand" (CR 208.1, 608.2d)
  ['zz-cloud/std-library-2.json', cloudStdLibrary2], // std-library-2 (lane std-library): "return another <card> to your hand", "each player may put any number of <cards> from their hand onto the battlefield", prevention reflexives
  ['zz-cloud/std-library-3.json', cloudStdLibrary3], // std-library-3 (account B lane std-library; path order: 'std-library-3' sorts after 'std-library-1' and 'std-lci', before 'std-misc'): "for each card type, you may exile a card of that type from among them" (CR 205.2a, 608.2d)
  ['zz-cloud/std-library-4.json', cloudStdLibrary4], // std-library-4 (lane std-library): "If you would pay life while your library has at least that many cards in it, exile that many cards ... instead" (the payLife proposal)
  ['zz-cloud/std-mana-1.json', cloudStdMana1], // std-mana-1 (lane std-mana; path order: 'std-mana-1' sorts after 'std-lci', before 'std-misc'): mana riders and mana abilities, see the file
  ['zz-cloud/std-mana-12.json', cloudStdMana12], // std-mana-12 (lane std-mana; path order: 'std-mana-12' sorts after 'std-lci', before 'std-misc'): colored cost reductions, mana abilities with more instructions, bending (CR 601.2f, 605, 701.65-701.67)
  ['zz-cloud/std-mana-2.json', cloudStdMana2], // std-mana-2 (lane std-mana; path order: 'std-mana-2' sorts after 'std-lci', before 'std-misc'): see the file
  ['zz-cloud/std-misc.json', cloudStdMisc], // std-misc: the Standard backlog of the commander and special sets (big, ecc, eoc, frc, inr, msc, soc, tdc, tle): see the file's templates
  ['zz-cloud/std-mkm.json', cloudStdMkm], // std-mkm: the Standard backlog of Murders at Karlov Manor (tuning half)
  ['zz-cloud/std-msh.json', cloudStdMsh], // std-msh (Batch 2, Standard backlog of msh): "until end of turn, ~'s base power and toughness become 6/6 and they gain trample", ...
  ['zz-cloud/std-otj.json', cloudStdOtj], // std-otj: the Outlaws of Thunder Junction backlog (tuning half): 'an additional ... for each' and scaled 'for each' pumps, search-then-top, half rounded up / down (sacrifice, discard), mill and lose life, destroy if no other creature has greater power, put a card from among the milled cards into your hand
  ['zz-cloud/std-r10.json', cloudStdR10], // Standard round 10 (path order: 'std-r10' sorts after 'std-otj', before 'std-sos'): "the next spell you cast this turn can't be countered" (CR 601.2i, 611.2)
  ['zz-cloud/std-r6.json', cloudStdR6], // std-r6: Standard round 6, single-sentence gaps of Standard cards: domain power, ...
  ['zz-cloud/std-r9.json', cloudStdR9], // std-r9: Standard round 9, new templates and template status: "you can't cast ~ during your first, second, or third turns of the game", "when you next attack this turn"
  ['zz-cloud/std-r9b.json', cloudStdR9b], // std-r9b: Standard round 9, second lane (cloud): a search of a player's graveyard, hand and library for cards with the same name as an object; all cards exiled with ~ into their owners' hands; the chosen creature type of a group
  ['zz-cloud/std-rD.json', cloudStdRD], // std-rD: Standard round D (slot D of five parallel rounds): choosing among listed card types
  ['zz-cloud/std-ra.json', cloudStdRa], // std-ra (Standard round, slot A of five parallel rounds): a group pumped for each counter of a kind on ~ (Banner of Kinship)
  ['zz-cloud/std-rb.json', cloudStdRb], // std-rB: Standard round B (slot B of five parallel rounds): see the file's templates
  ['zz-cloud/std-rc.json', cloudStdRc], // std-rc: Standard round C (slot C of the parallel rounds A-E): path order: 'std-rc' sorts after 'std-rb', before 'std-sos'; "This ability costs {X} less to activate, where X is ..." (CR 602.2b, 601.2f)
  ['zz-cloud/std-re.json', cloudStdRe], // std-re: Standard round E (path order: 'std-re' sorts after 'std-rc', before 'std-sos'): a search for three cards of three descriptions; "you scry N"; "you may cast an Ally spell from among cards you own exiled with ~" (one paid cast, CR 608.2g, 607.2a)
  ['zz-cloud/std-rf.json', cloudStdRf], // std-rf (Standard round F, slot F of F-J): spells cast from your hand have cascade, an Aura that makes the permanent a colorless land, "transforms into ~ and at ..." triggers
  ['zz-cloud/std-rg.json', cloudStdRg], // std-rg (Standard round G, slot G of the parallel rounds F-J; path order: 'std-rg' sorts after 'std-re', before 'std-rl'): see the file's templates
  ['zz-cloud/std-rh.json', cloudStdRh], // std-rh (Standard round H, slot H of the parallel rounds F-J): see the file's templates (path order: 'std-rh' sorts after 'std-re', before 'std-rl')
  ['zz-cloud/std-ri.json', cloudStdRi], // std-ri (Standard round I, slot I of the parallel rounds F-J): see the file's templates (path order: 'std-ri' sorts after 'std-re', before 'std-rl')
  ['zz-cloud/std-rj.json', cloudStdRj], // std-rj: Standard round J (slot J of the parallel rounds F-J): see the file's templates (path order: 'std-rj' sorts after 'std-ri', before 'std-rl')
  ['zz-cloud/std-rl.json', cloudStdRl], // std-rl: precon round L (slot L of the Commander-precon rounds): "enchanted|equipped creature gets +X/+X|-X/-X, where X is ..."
  ['zz-cloud/std-rm.json', cloudStdRm], // std-rm (Commander precon lane M, path order: 'std-rm' sorts after 'std-r9', before 'std-sos'): "<object> phases out", "<group> phase out" (CR 702.26), "<object> gets +N/+N for each <kind> counter you have" (CR 122.1)
  ['zz-cloud/std-rn.json', cloudStdRn], // std-rn: precon round N (slot N of the Commander-precon rounds; path order: 'std-rn' sorts after 'std-rm', before 'std-ro'): activation "during the <step>" of any turn (CR 602.5b), addendum "you cast ~ during your main phase" (CR 601.2i), "each player shuffles their [hand and] graveyard into their library[, then draws N cards]" (CR 701.24a)
  ['zz-cloud/std-ro.json', cloudStdRo], // std-ro: precon round O (path order: 'std-ro' sorts after 'std-r9', before 'std-sos'): "put all <cards> revealed this way into your hand and the rest ..." (CR 701.20a, 608.2c)
  ['zz-cloud/std-rp.json', cloudStdRp], // std-rp: Standard round P (Commander precon cards, tuning half; path order: 'std-rp' sorts after 'std-re', before 'std-sos'): "prevent all damage that would be dealt to <filter>" as a static ability (CR 615.1)
  ['zz-cloud/std-rq.json', cloudStdRq], // std-rq: Standard round std-rq (card wave 2, slice s1; path order: 'std-rq' sorts after 'std-rp', before 'std-sos'): "<object> gets +N/+M <duration> for each <filter>" with any P/T (CR 611.2a, 613.4c)
  ['zz-cloud/std-rr.json', cloudStdRr], // std-rr: wave 2 slice s2 (path order: 'std-rr' sorts after 'std-rq', before 'std-sos'): "its base power and toughness become equal to <object>'s power and toughness <duration>" (CR 613.4b)
  ['zz-cloud/std-rs.json', cloudStdRs], // std-rs: Standard round S (wave 2 slice s3; path order: 'std-rs' sorts after 'std-rp', before 'std-sos'): "<player> exiles cards from the top of their library until they exile <card>", "you may cast a card exiled with ~ without paying its mana cost" (CR 607.2a)
  ['zz-cloud/std-rt.json', cloudStdRt], // std-rt: Standard card wave 2, slice s4 (path order: 'std-rt' sorts after 'std-rq', before 'std-sos'): "until the end of your next turn, whenever E, X" (a delayed trigger with that duration, CR 603.7b, 611.2a)
  ['zz-cloud/std-ru.json', cloudStdRu], // std-ru: card wave 2, slice s5 (path order: 'std-ru' sorts after 'std-rp', before 'std-sos'): a dig that reveals one card, then "you may put it onto the battlefield if C"; "as long as C, ~ can't be attacked and has ..."; "during your turn, you may play cards exiled with ~" with its life cost
  ['zz-cloud/std-rw6.json', cloudStdRw6], // std-rw6: card wave 2, slice s6 (path order: 'std-rw6' sorts after 'std-rp', before 'std-sos'): "each opponent may discard a card or sacrifice a <permanent>" with "<src> deals N damage to each opponent who didn't"
  ['zz-cloud/std-rw7.json', cloudStdRw7], // std-rw7: card wave 2 slice s7 (path order: 'std-rw7' sorts after 'std-rp', before 'std-sos'): "you may cast a <spell> from your hand without paying its mana cost" / "from your graveyard" during a resolution (CR 608.2g); "If an instant or sorcery spell cast this way would be put into your graveyard, exile it instead" (CR 614.1a)
  ['zz-cloud/std-rw8.json', cloudStdRw8], // std-rw8: card wave 2 slice s8 (path order: 'std-rw8' sorts after 'std-rp', before 'std-sos'): an activation cost part that is a choice between two costs, "Sacrifice an artifact or discard a nonland card" (CR 601.2b, 602.2b)
  ['zz-cloud/std-rw9.json', cloudStdRw9], // std-rw9: card wave 2, slice s9 (path order: 'std-rw9' sorts after 'std-rw6', before 'std-sos'): any number of <cards> from among them onto the battlefield tapped and the rest into your graveyard
  ['zz-cloud/std-rx1.json', cloudStdRx1], // std-rx1: Standard round rx1 (wave 2 slice s26; path order: 'std-rx1' sorts after 'std-rp', before 'std-sos'): "during combat, players can't cast spells or activate abilities that aren't mana abilities"
  ['zz-cloud/std-rx10.json', cloudStdRx10], // std-rx10 (wave 2, slice s17; path order: 'std-rx10' sorts after 'std-rp', before 'std-sos'): "choose target A and target B", "those creatures fight each other"
  ['zz-cloud/std-rx11.json', cloudStdRx11], // std-rx11: card wave 2, slice s16 (path order: 'std-rx11' sorts after 'std-rw6', before 'std-sos'): "whenever <obj> deals combat damage this turn, X" (a delayed trigger, any recipient)
  ['zz-cloud/std-rx12.json', cloudStdRx12], // std-rx12: card wave 2, slice s15 (path order: 'std-rx12' sorts after 'std-rw6', before 'std-sos'): "~ has <abilities> as long as it hasn't dealt damage yet" (CR 611.3a, 120.1, 400.7)
  ['zz-cloud/std-rx13.json', cloudStdRx13], // std-rx13: card wave 2, slice s14 (path order: 'std-rx13' sorts after 'std-rx12', before 'std-rx3'): "You may choose not to untap ~ during your untap step" (rule mayNotUntap, CR 502.3)
  ['zz-cloud/std-rx14.json', cloudStdRx14], // std-rx14: card wave 2, slice s13 (path order: 'std-rx14' sorts after 'std-rx13', before 'std-rx18'): "remove a <kind> counter from each of any number of <permanents>"
  ['zz-cloud/std-rx15.json', cloudStdRx15], // std-rx15 (wave 2, slice s12; path order: 'std-rx15' sorts after 'std-rx14', before 'std-rx3'): "<obj> becomes a <subtypes> with base power and toughness N/M [and <abilities>]" with no duration (CR 611.2a, 205.1b, 613.4b)
  ['zz-cloud/std-rx16.json', cloudStdRx16], // std-rx16 (wave 2, slice s11; path order: 'std-rx16' sorts after 'std-rx15', before 'std-rx18'): "each <spell> you cast with toughness greater than its power costs {N} less to cast" (CR 208.1, 601.2f)
  ['zz-cloud/std-rx18.json', cloudStdRx18], // std-rx18 (wave 2, Commander precon lane rx18; path order: 'std-rx18' sorts after 'std-rw6', before 'std-rx9'): "<obj> becomes an artifact in addition to its other types", attached base P/T with abilities, see the file
  ['zz-cloud/std-rx19.json', cloudStdRx19], // std-rx19 (wave 2, precon lane rx19; path order: 'std-rx19' sorts after 'std-rw6', before 'std-rx9'): "Whenever you cast your first spell during each opponent's turn" (CR 601.2i, 603.2)
  ['zz-cloud/std-rx2.json', cloudStdRx2], // std-rx2: wave 2 slice s25 (path order: 'std-rx2' sorts after 'std-rx19', before 'std-rx20'): "if a creature attacking causes a triggered ability ... to trigger, that ability triggers an additional time" (CR 603.2d, 508.1m)
  ['zz-cloud/std-rx20.json', cloudStdRx20], // std-rx20: wave 2, Commander lane rx20 (path order: 'std-rx20' sorts after 'std-rx19', before 'std-rx21'): a bare "search your library for <SearchDesc>" (CR 701.23a), "If <Cond>, ~ enters tapped" (CR 614.1c), "scry X, where X is <Qty>" (CR 701.22a)
  ['zz-cloud/std-rx21.json', cloudStdRx21], // std-rx21: EDH lane rx21 (path order: 'std-rx21' sorts after 'std-rx12', before 'std-rx3'): "<player> can't cast <spells>", "<player> can't play lands" (CR 601.3, 305.2), "gains protection from colorless or from the color of your choice" (CR 702.16a), "<object> can't be the target of spells or abilities your opponents control" (CR 115.1)
  ['zz-cloud/std-rx22.json', cloudStdRx22], // std-rx22: card wave 2, EDH lane rx22 (path order: 'std-rx22' sorts after 'std-rx12', before 'std-sos'): "counter <spell> if <Cond>" (CR 701.6a, 608.2c)
  ['zz-cloud/std-rx23.json', cloudStdRx23], // std-rx23: card wave 2, EDHREC lane rx23 (path order: 'std-rx23' sorts after 'std-rx22', before 'std-rx24'): "prevent all [combat] damage that would be dealt [this turn] by <group> [this turn]" (CR 615.1a)
  ['zz-cloud/std-rx24.json', cloudStdRx24], // std-rx24 (wave 2, EDH lane rx24; path order: 'std-rx24' sorts after 'std-rx18', before 'std-rx3'): "~ enters with your choice of a <kind> counter or a <kind> counter on it"
  ['zz-cloud/std-rx25.json', cloudStdRx25], // std-rx25 (wave 2, EDH lane rx25; path order: 'std-rx25' sorts after 'std-rx24', before 'std-rx3'): "whenever you cycle another card", see the file
  ['zz-cloud/std-rx26.json', cloudStdRx26], // std-rx26: card wave 2, slice s10 (path order: 'std-rx26' sorts after 'std-rx24', before 'std-rx3'): "the next <spell> you cast this turn has affinity for <filter> | convoke | improvise" (CR 601.2a, 601.2f, 613.1f)
  ['zz-cloud/std-rx27.json', cloudStdRx27], // std-rx27 (wave 2, Standard lane rx27, cast and play permissions; path order: 'std-rx27' sorts after 'std-rx19', before 'std-rx3'): static linked cast permissions with riders (flash, any type of mana, owner and qualities, "enters with", once each turn, free)
  ['zz-cloud/std-rx28.json', cloudStdRx28], // std-rx28 (wave 2, Standard lane rx28; path order: 'std-rx28' sorts after 'std-rx19', before 'std-rx3'): "As ~ enters, look at an opponent's hand, then choose a card type other than creature"
  ['zz-cloud/std-rx29.json', cloudStdRx29], // std-rx29 (wave 2, Standard lane rx29, computed quantities; path order: 'std-rx29' sorts after 'std-rx19', before 'std-rx3'): "choose exactly N <permanents> you control", see the file
  ['zz-cloud/std-rx3.json', cloudStdRx3], // std-rx3: Standard round rx3 (wave 2, slice s24; path order: 'std-rx3' sorts after 'std-rp', before 'std-sos'): a search for any number of cards (CR 701.23a)
  ['zz-cloud/std-rx30.json', cloudStdRx30], // std-rx30 (wave 2, lane rx30: other players' choices and per-player effects; path order: 'std-rx30' sorts after 'std-rx3', before 'std-rx5'): see the file's templates
  ['zz-cloud/std-rx31.json', cloudStdRx31], // std-rx31 (wave 2, Standard lane rx31: exile, copies and returns; path order: 'std-rx31' sorts after 'std-rx3', before 'std-rx5'): see the file
  ['zz-cloud/std-rx32.json', cloudStdRx32], // std-rx32 (wave 2, Standard lane rx32; path order: 'std-rx32' sorts after 'std-rx3' ('2' > '.'), before 'std-rx5'): durations of the affected object (whileObject), see the file
  ['zz-cloud/std-rx33.json', cloudStdRx33], // std-rx33: EDH lane rx33 (path order: 'std-rx33' sorts after 'std-rx3', before 'std-rx5'): "<src> deals N damage to <recipient> and M damage to each <filter>" (CR 120.1)
  ['zz-cloud/std-rx34.json', cloudStdRx34], // std-rx34: EDH lane rx34 (path order: 'std-rx34' sorts after 'std-rx3', before 'std-rx5'): "<object> becomes the color of your choice <duration>" (CR 105.3, 608.2d), "during turns other than yours, <objects> get +N/+N" (CR 611.3a, 500.1)
  ['zz-cloud/std-rx35.json', cloudStdRx35], // std-rx35: EDH lane rx35 (path order: 'std-rx35' sorts after 'std-rx3', before 'std-rx5'): "put N cards from your hand on the bottom of your library" (CR 401.4), see the file
  ['zz-cloud/std-rx5.json', cloudStdRx5], // std-rx5: wave-2 slice s22 (path order: 'std-rx5' sorts after 'std-rp', before 'std-sos'): "put <cards> onto the battlefield tapped under your control with N additional counters on it", "becomes a P/T <subtypes> artifact creature" (no duration), "As ~ enters, choose a number between N and M"
  ['zz-cloud/std-rx6.json', cloudStdRx6], // std-rx6: wave-2 slice s21: "As ~ enters, choose a card name" (and the look at an opponent's hand first); activated abilities of a group can't be activated unless they're mana abilities; "<group> can't attack you [or block <group>]"
  ['zz-cloud/std-rx7.json', cloudStdRx7], // std-rx7: wave 2 slice s20 (path order: 'std-rx7' sorts after 'std-rw6', before 'std-sos'): "Each <spells> you cast has casualty N" (CR 702.153a)
  ['zz-cloud/std-rx8.json', cloudStdRx8], // std-rx8: card wave 2, slice s19 (path order: 'std-rx8' sorts after 'std-rx7', before 'std-rx9'): "exile cards equal to <Qty> from the top of <player>'s library"
  ['zz-cloud/std-rx9.json', cloudStdRx9], // std-rx9 (wave 2, slice s18; path order: 'std-rx9' sorts after 'std-rp', before 'std-sos'): "As ~ enters, choose a basic land type. Then you may <cost>. If you don't, it enters tapped."; "~ is the chosen type" (a basic land type set, CR 305.7)
  ['zz-cloud/std-ry10.json', cloudStdRy10], // std-ry10 (wave 2, Commander lane ry10; path order: 'std-ry10' sorts after 'std-rx9', before 'std-sos'): "prevent all combat damage that would be dealt to and dealt by <obj> <dur>" (CR 615.1a), "If ~ would die, exile it instead" (CR 614.1a)
  ['zz-cloud/std-ry3.json', cloudStdRy3], // std-ry3 (wave 2, Commander lane ry3; path order: 'std-ry3' sorts after 'std-rx9', before 'std-sos'): "<player> skips their next combat phase" (a one-use skip shield, CR 614.10a)
  ['zz-cloud/std-ry4.json', cloudStdRy4], // std-ry4 (wave 2 top-down, Commander lane ry4; path order: 'std-ry4' sorts after 'std-ry10', before 'std-sos'): "you may have <object(s)> gain <abilities> <duration>" (CR 603.5, 613.1f)
  ['zz-cloud/std-ry5.json', cloudStdRy5], // std-ry5 (wave 2, Commander fresh lane ry5; path order: 'std-ry5' sorts after 'std-ry10', before 'std-sos'): "you skip your next [two] turn(s)" (CR 614.10)
  ['zz-cloud/std-ry6.json', cloudStdRy6], // std-ry6 (wave 2, Commander lane ry6; path order: 'std-ry6' sorts after 'std-ry10', before 'std-sos'): "~ can't attack alone", "~ can't block alone" (CR 506.5)
  ['zz-cloud/std-ry8.json', cloudStdRy8], // std-ry8 (wave 2, Commander lane ry8; path order: 'std-ry8' sorts after 'std-ry6', before 'std-sos'): "You may exert ~ as it attacks. [When you do, X.]" (rule mayExertAsAttacks, CR 701.43a, 603.12)
  ['zz-cloud/std-sos.json', cloudStdSos], // std-sos: the not-full Standard cards of Secrets of Strixhaven (tuning half): searches for N cards, ...
  ['zz-cloud/std-spm.json', cloudStdSpm], // std-spm: the Standard backlog of Marvel's Spider-Man (spm): see the file's templates
  ['zz-cloud/std-tdm.json', cloudStdTdm], // std-tdm: the Standard backlog of Tarkir: Dragonstorm (tdm): see the file's templates (path order: 'std-tdm' sorts after 'std-otj')
  ['zz-cloud/std-tla.json', cloudStdTla], // std-tla: the Standard backlog of Avatar: The Last Airbender (tla): see the file's templates
  ['zz-cloud/std-tmt.json', cloudStdTmt], // std-tmt: the Teenage Mutant Ninja Turtles backlog (tmt, tuning half): see the file's templates
  ['zz-cloud/std-typechange-1.json', cloudStdTypechange1], // std-typechange-1 (lane std-typechange; path order: 'std-ty' sorts after 'std-tmt', before 'std-woe'): type and ability changes, see the file
  ['zz-cloud/std-typechange-2.json', cloudStdTypechange2], // std-typechange-2 (lane std-typechange; path order: 'std-ty' sorts after 'std-tmt', before 'std-woe'): see the file
  ['zz-cloud/std-woe.json', cloudStdWoe], // std-woe: the Standard backlog of Wilds of Eldraine (woe): see the file's templates
  ['zz-cloud/trek-1.json', cloudTrek1], // trek-1 (lane trek, Star Trek; path order: 'trek' sorts after 'std-woe', before zz-fast1/): beam me up, assimilate, "gets +N/+N and becomes a <type>"
  ['zz-cloud/trek-11.json', cloudTrek11], // trek-11 (lane trek; path order: 'trek-11' sorts after 'trek-1.json', before 'trek-2'): "Once during each of your turns, you may play a permanent card you own from outside the game or from your graveyard" (CR 400.11, 305.1, 601.3)
  ['zz-cloud/trek-12.json', cloudTrek12], // trek-12 (lane trek; path order: 'trek-12' sorts after 'trek-1', before 'trek-2'): "create a copy of ~" of the card an exile-only ability is on (with r4-copy's "you may cast the copy")
  ['zz-cloud/trek-13.json', cloudTrek13], // trek-13 (lane trek, Star Trek cards; path order: 'trek-13' sorts after 'trek-12', before 'trek-2'): Borg and assimilate; replicate and undaunted granted to spells, a group's protection from a chosen color
  ['zz-cloud/trek-14.json', cloudTrek14], // trek-14 (lane trek; path order: 'trek-14' sorts after 'trek-12', before 'trek-2'): Star Trek counters and creature types
  ['zz-cloud/trek-15.json', cloudTrek15], // trek-15 (lane trek, Star Trek cards; path order: 'trek-15' sorts after 'trek-12', before 'trek-2'): a resolved goad for as long as you control ~, "if they don't, ..." after a player's refusal, a tapped and attacking token for each
  ['zz-cloud/trek-16.json', cloudTrek16], // trek-16 (lane trek, Star Trek; path order: 'trek-16' sorts after 'trek-12', before 'trek-2'): "if one or more tokens would be created under your control, that many <tokens> are created instead"; "each <objects> becomes a copy of <object> <dur>"
  ['zz-cloud/trek-17.json', cloudTrek17], // trek-17 (lane trek; path order: 'trek-17' sorts after 'trek-12', before 'trek-2'): library: reveal and put (untapped typed those, all revealed this way tapped), sacrifice then search that many, owner draws and shuffles, dilemma
  ['zz-cloud/trek-18.json', cloudTrek18], // trek-18 (lane trek; path order: 'trek-18' sorts after 'trek-12', before 'trek-2'): once-a-turn casts from the graveyard and from the top of the library, player hexproof until end of turn
  ['zz-cloud/trek-19.json', cloudTrek19], // trek-19 (lane trek; path order: 'trek-19' sorts after 'trek-12', before 'trek-2'): the rest of the new Star Trek cards: see the file's templates
  ['zz-cloud/trek-2.json', cloudTrek2], // trek-2 (lane trek; path order: 'trek-2' sorts after 'std-woe', before zz-fast1/): "if you gaining life causes a triggered ability ... to trigger" (CR 603.2d)
  ['zz-cloud/trek-20.json', cloudTrek20], // trek-20 (lane trek, Star Trek reprints; path order: 'trek-20' sorts after 'trek-2.json', before 'trek-3'): "creatures can't attack you until your next turn" (Chronomantic Escape)
  ['zz-cloud/trek-21.json', cloudTrek21], // trek-21 (lane trek, Star Trek cards of 2026-11-03; path order: 'trek-21' sorts after 'trek-20', before 'trek-3')
  ['zz-cloud/trek-22.json', cloudTrek22], // trek-22 (lane trek, group D; path order: 'trek-22' sorts after 'trek-20', before 'trek-3'): see the file
  ['zz-cloud/trek-23.json', cloudTrek23], // trek-23 (lane trek, group D; path order: 'trek-23' sorts after 'trek-22', before 'trek-3'): Vulcan Mind-Meld, see the file
  ['zz-cloud/trek-3.json', cloudTrek3], // trek-3 (lane trek, Star Trek cards; path order: 'trek-3' sorts after 'std-woe', before zz-fast1/): "<obj> [also] gains <abilities> <dur> if <cond>", "<player> exiles that card, then draws a card", "<player> may search their library for a <card>, reveal it, put it into their hand, then shuffle"
  ['zz-cloud/trek-4.json', cloudTrek4], // trek-4 (lane trek; path order: 'trek-4' sorts after 'std-woe', before zz-fast1/): "If you do, it enters with additional counters ... the copied permanent has on it" (CR 614.1c), "<permanents> can't phase in" (CR 702.26c)
  ['zz-cloud/trek-5.json', cloudTrek5], // trek-5 (lane trek, Star Trek cards; path order: 'trek-5' sorts after 'std-woe', before zz-fast1/): "You have no maximum hand size <dur>", "double <player>'s life total", "<player> can't sacrifice <filter>", "~'s base power and toughness become N/M"
  ['zz-cloud/trek-6.json', cloudTrek6], // trek-6 (lane trek; path order: 'trek-6' sorts after 'trek-4', before zz-fast1/): "If you would put one or more [kind] counters on <permanent>, put twice that many ... on that <permanent> instead" (CR 614.1a, 122.6)
  ['zz-cloud/trek-7.json', cloudTrek7], // trek-7 (lane trek, Star Trek cards; path order: 'trek-7' sorts after 'trek-4', before zz-fast1/): "you may cast ~ from exile", beam me up granted to the cards of a graveyard, owner's permission to play an exiled card, assimilate after an exile-until
  ['zz-cloud/trek-8.json', cloudTrek8], // trek-8 (lane trek; path order: 'trek-8' sorts after 'std-woe', before zz-fast1/): see the file's templates
  ['zz-cloud/trek-9.json', cloudTrek9], // trek-9 (lane trek; path order: 'trek-9' sorts after 'trek-4', before zz-fast1/): library, graveyard and Star Trek odd ones
  // FAST1 (docs/ROADMAP.md): one file per template package under zz-fast1/ (path order puts it before zz-push/)
  ['zz-fast1/t4.json', fast1T4], // T4: triggered and activated ability shapes
  ['zz-fast1/t5.json', fast1T5], // T5: static and continuous ability shapes
  ['zz-fast1/t6.json', fast1T6], // T6: one-shot spell and ETB effect shapes (family C)
  // FAST2 (docs/ROADMAP.md): one file per template package under zz-fast2/ (path order: after zz-fast1/, before zz-push/; t10 sorts before t7)
  ['zz-fast2/t10.json', fast2T10], // T10: library searches, zone moves, event-bound and anaphoric object instructions
  ['zz-fast2/t7.json', fast2T7], // T7: mana abilities, cost modifiers, keyword lines and conditional statics
  ['zz-fast2/t8.json', fast2T8], // T8: one-shot damage, life, draws, counters and keyword actions
  ['zz-fast2/t9.json', fast2T9], // T9: continuous effects (until-end-of-turn P/T, abilities, types and colors), P/T statics and lords
  // FAST3 (docs/ROADMAP.md): one file per template package under zz-fast3/ (path order: after zz-fast2/, before zz-push/)
  ['zz-fast3/t11.json', fast3T11], // T11: cost modifiers and mana abilities with counted costs
  ['zz-fast3/t12.json', fast3T12], // T12: static P/T, keywords and characteristic-defining counts with conditions; simple block restrictions
  ['zz-fast3/t13.json', fast3T13], // T13: type, color and ability changes and their choices (layers 4-6 resolved effects and Aura statics)
  ['zz-fast3/t14.json', fast3T14], // T14: pay-or-sacrifice and counter-unless payments, graveyard and library targets, combat-damage-bound triggers
  ['zz-fast3/t15.json', fast3T15], // T15: player rules (can't gain life, can't cast during your turn, player hexproof and shroud), cast-as-though-flash permissions, enters-tapped and enters-with statics
  ['zz-fast3/t16.json', fast3T16], // T16: combat and targeting restrictions on objects (R2-B)
  ['zz-fast3/t17.json', fast3T17], // T17: token creation with computed counts, choices and Roles; library searches with reveal and put references
  ['zz-fast3/t18.json', fast3T18], // T18: effects whose object or amount is a reference (it, them, those, that much, the sacrificed creature)
  // FAST4 (docs/ROADMAP.md): one file per template package under zz-fast4/ (path order: after zz-fast3/, before zz-m6/)
  ['zz-fast4/mx2.json', fast4Mx2], // MX2: exchange of control, protection from a chosen quality, own-and-control conditions, Vesuvan Doppelganger
  ['zz-fast4/t19.json', fast4T19], // T19: replacement, prevention, redirection and game-end shapes (M6-1 bodies)
  ['zz-fast4/t20.json', fast4T20], // T20: tap and stun, untap, phase out and one-shot keyword-action shapes
  ['zz-fast4/t21.json', fast4T21], // T21: cost modifiers with repeated or target-dependent amounts, spells that target ~, a casting-timing restriction
  ['zz-fast4/t22.json', fast4T22], // T22: power/toughness, counters and keyword-grant shapes (doubling, for each attached, put counters where X is)
  ['zz-fast4/t23.json', fast4T23], // T23: trigger clauses (cast a colored spell or a permanent enters, both colors, the chosen color) and base P/T with a keyword
  ['zz-fast4/t24.json', fast4T24], // T24: statics for spell keyword grants, attack/block permissions, restrictions and conditional P/T
  ['zz-fast4/t25.json', fast4T25], // T25: one-shot effects on permanents and spells: damage, removal, control, prevention shields
  ['zz-fast4/t26.json', fast4T26], // T26: one-shot effects on cards, life and tokens with back-references and counted quantities (draw then discard of them, that many, where X is)
  ['zz-fast4/t27.json', fast4T27], // T27: trigger clauses with a condition of the event (while, during a turn), first time each turn, and their intervening ifs
  ['zz-fast4/t28.json', fast4T28], // T28: +1/+1 and keyword counters: put on several objects, move a left object's counters, double, distribute, enters with (additional) counters
  ['zz-fast4/t29.json', fast4T29], // T29: P/T and keyword statics (self, equipped, enchanted, lords, job Equipment) and pumps with a computed X
  ['zz-fast4/t30.json', fast4T30], // T30: one-shot damage, life loss, drawing, milling, bounce, tutors and removal (two damage recipients, half rounded up, may have target player, search with mana value)
  ['zz-fast4/t31.json', fast4T31], // T31: zone moves: tutor variants, flicker, reanimation, impulse-play permissions, library reorder, counter removal
  ['zz-fast4/t32.json', fast4T32], // T32: casting statics: conditional cost modifiers, alternative and free costs, cast restrictions
  ['zz-fast4/t33.json', fast4T33], // T33: permanent statics: aura and equipment restrictions and type changes, evasion and blocking statics, combat pump riders
  ['zz-fast4/t34.json', fast4T34], // T34: one-shot player effects: punisher choices, life lost and spell-count quantities, divided damage, wheels, 'if it was ...' riders
  // FAST5 (docs/ROADMAP.md): one file per template package under zz-fast5/ (path order: after zz-fast4/, before zz-m6/)
  ['zz-fast5/mx3.json', fast5Mx3], // MX3: the Ring tempts you, Ring-bearers (CR 701.54)
  ['zz-fast5/mx4.json', fast5Mx4], // MX4: venture into the dungeon, the initiative, "whenever you complete a dungeon" (CR 701.49, 727, 309.7)
  ['zz-fast5/mx5.json', fast5Mx5], // MX5: block, activation and untap riders ("doesn't untap during its controller's next untap step")
  ['zz-fast5/mx6.json', fast5Mx6], // MX6: endure (CR 701.63), earthbend (CR 701.66), empower Jace N
  ['zz-fast5/mx7.json', fast5Mx7], // FAST5 MX7: learn (CR 701.48a)
  ['zz-fast5/t35.json', fast5T35], // T35: keyword-ability lines with costs and thresholds (for mirrodin!, power-up, station)
  ['zz-fast5/t36.json', fast5T36], // T36: prevention, next-spell and spell-cast restrictions
  ['zz-fast5/t37.json', fast5T37], // T37: monstrosity, 'assign combat damage as though it weren't blocked', colors-spent counters and other static shapes
  ['zz-fast5/t38.json', fast5T38], // T38: cost reductions (a party, bargain, an ability's cost), mana added of a produced type, storage counters, Attractions
  ['zz-fast5/t39.json', fast5T39], // T39: Role tokens (Monster, Young Hero, Sorcerer) attached to an object; enchanted creatures you control
  ['zz-fast5/t40.json', fast5T40], // T40: replacement, prevention and trigger-doubling variants (damage of a filtered source doubled or raised, life loss, counters, prevention)
  ['zz-fast5/t41.json', fast5T41], // T41: until-end-of-turn grants and compound pump / grant / type changes ("that many" draw and life loss, each of several targets, in addition to its other types, two pumps, loses all creature types, a choice of two keywords, a counter and a grant, double the power of)
  ['zz-fast5/t42.json', fast5T42], // T42: returns and searches with relative mana value, distinct names, attached or transformed entry
  ['zz-fast5/t43.json', fast5T43], // T43: library dig: look at or reveal the top N cards, choose from among them, put the rest on the bottom or into the graveyard
  ['zz-fast5/t44.json', fast5T44], // T44: optional costs during resolution (you may sacrifice another, pay life, exile from your graveyard) with their if-you-do followers
  ['zz-fast5/t45.json', fast5T45], // T45: copy spells and abilities: 'when you next cast ... copy that spell', copies, new targets for the copies, copy target ability
  ['zz-fast5/t46.json', fast5T46], // T46: hand disruption: reveal or look at a hand, choose a card from it, that player discards it or you exile it (CR 701.20, 701.9)
  ['zz-fast5/t47.json', fast5T47], // T47: 'becomes a creature' animation, 'it's still a land' riders, Enduring return as an enchantment
  ['zz-fast5/t48.json', fast5T48], // T48: mana-spend restrictions, four mana in any combination, X of one of two colors, a mana per color among permanents, exiled cards' colors, Heartwood tokens
  ['zz-fast5/t49.json', fast5T49], // T49: damage with computed amounts, split recipients, each-deals-its-power, 'then' damage
  ['zz-fast5/t50.json', fast5T50], // T50: turn-scoped delayed triggers: 'until end of turn, whenever ...', 'whenever ... this turn', 'when it dies this turn'
  ['zz-fast5/t51.json', fast5T51], // T51: mana spent to cast: pumps 'for each color of mana spent to cast that spell', 'enters with a number of counters equal to the amount of mana spent to cast it'
  ['zz-fast5/t52.json', fast5T52], // T52: Delirium-style 'N or more card types among cards in your graveyard' (CR 205.2a): leading-condition anthems, hand size, draw X
  ['zz-fast5/t53.json', fast5T53], // T53: investigate once for each opponent who has more cards in hand than you (CR 402.1, 701.16a)
  ['zz-fast5/t54.json', fast5T54], // T54: station rows with abilities (CR 722.2): an artifact becomes an artifact creature with base power and toughness and gains abilities
  ['zz-fast5/t55.json', fast5T55], // T55: tokens with quoted abilities, keyword-N riders and names (Mercenary, Spirit, Drone, legendary named tokens, named Equipment tokens)
  ['zz-fast5/t56.json', fast5T56], // T56: spell riders: discard-unless, fight follow-ups, counter-exile, granted flashback cost, wheel-N
  ['zz-fast5/t57.json', fast5T57], // T57: static and land riders: a land that enters tapped and chooses a color, "can't be blocked except by N or more creatures", "can't be blocked by <filter> this turn", "damage can't be prevented this turn", lockdown Auras (loses all abilities and doesn't untap), identity Auras (a subtype with base power and toughness, loses all abilities)
  ['zz-fast5/t58.json', fast5T58], // T58: short names that are subtypes (CR 201.5c, 205.3j); "draw a card for each color among", counters on a target "if it's a <type>"
  ['zz-fast5/t59.json', fast5T59], // T59: R6-A removal and counterspell filters: counter unless a counted cost, 'destroy it' after two events, stun counters on those targets, shuffle into owners' libraries, return a spell or creature
  ['zz-fast5/t60.json', fast5T60], // T60: static continuous grants: equipment that loses, types and grants quoted abilities, spells you cast have delve or affinity, toughness assigns combat damage, base P/T from life or a count
  ['zz-fast5/t61.json', fast5T61], // T61: resolution riders: 'then draw', 'if you control that <type>, draw', untap that land, counters on each / for each, if-you-do counter and draw, delayed return, mill and take all
  ['zz-fast5/t62.json', fast5T62], // T62: trigger clauses and intervening-if shapes: another outlaw, 'and when you sacrifice it', turned face up, exhaust activations, noncombat damage to opponents, becomes a creature in addition to its other types
  ['zz-fast5/t63.json', fast5T63], // T63: casting permissions and free casts (a noncreature spell from your hand, a card from your graveyard this turn), first-spell cost and flash statics, history-conditioned cost and evasion statics, conditional enters tapped
  ['zz-fast5/t64.json', fast5T64], // T64: copy effects: token copies with an added subtype, 'becomes a copy' of one or several permanents, enters as a copy with a kept name or from a graveyard, copies of the entering permanent, one copy per target
  ['zz-fast5/t65.json', fast5T65], // T65: counter placement and card-draw steps (a keyword counter with +1/+1 counters, distribute-then-double, 'without dying' leaves, explores X times, ...)
  ['zz-fast5/t66.json', fast5T66], // T66: removal, control change and library/graveyard-to-battlefield shapes (isn't-a lists, shuffle into library, manifest dread by another player, total mana value)
  ['zz-fast5/t67.json', fast5T67], // T67: counted token creation ("for each X, create", tapped, per counter on ~), "Choose a creature type." with "of that type" (parser/lower/links.ts), "each X gets" pumps, emblems (CR 111.1, 114, 608.2c-d)
  ['zz-fast5/t68.json', fast5T68], // T68: counter-threshold type changes (War Balloon), nonbasic lands are Mountains (Zhao), pump per color among a group, base P/T grants to enchanted creatures, "during your turn, ~ and X have", "~ can't be sacrificed", "each X can't attack you or planeswalkers you control", "as long as you own a card in exile that has an Adventure"
  ['zz-fast5/t69.json', fast5T69], // T69: one-shot 'becomes' effects, base power setting and X-quantified pumps
  ['zz-fast5/t70.json', fast5T70], // T70: impulse play permissions (plural, a leading 'until end of turn', until you exile another card with ~), 'then if' cast-origin and prepared follow-ups, X from a sacrificed permanent's mana value
  ['zz-fast5/t71.json', fast5T71], // T71: mill N cards, then put / return a card from among them (into your hand, on top of your library)
  ['zz-fast5/t72.json', fast5T72], // T72: a leading until-end-of-turn with base power and toughness; becomes an artifact (creature), a Golem artifact creature in addition to its other types
  ['zz-fast5/t74.json', fast5T74], // T74: another player (its controller, that land's controller, that player) may search for a basic land card and put it onto the battlefield (tapped); that many; gains life, then searches
  ['zz-fast5/t75.json', fast5T75], // T75: look at / reveal the top N, then pick a card from among them with a richer filter (two descriptions joined by "or", {X} in the mana cost, noncreature nonland, a random card, a mana value against a count), searches for one of two kinds of card
  ['zz-fast5/t76.json', fast5T76], // T76: pronoun antecedents after counters, tokens and blinks (the focus rule, model/focus.ts): a permanent "it gains haste", "they gain menace and haste until end of turn", "sacrifice them", "if it's a creature, it also has base power and toughness"
  ['zz-fast5/t77.json', fast5T77], // T77: type-adding effects: 'it's / it becomes / that creature is a <subtype> in addition to its other types' after a move, 'they are 5/5 Elemental creatures', Phantom Train, Puppet Crafting, Beorn's Hospitality, all colors, every basic land type, Hydro-Man, equipment that adds a subtype and a quoted ability
  ['zz-fast5/t78.json', fast5T78], // T78: optional cost-like instructions followed by 'if you do' / 'when you do': tap N untapped, 'then you may sacrifice', pay life equal to its power, discard or sacrifice, 'draw a card and' riders (pinned scope), lookbacks
  // FAST5X (docs/ROADMAP.md): engine mechanic packages, one file per package under zz-fast5x/ (path order: after zz-fast4/ and zz-fast5/, before zz-m6/)
  ['zz-fast5x/e1.json', fast5xE1], // E1: optional cast-time costs with a resolution flag: gift, bargain, spree (CR 702.174, 702.166, 702.172)
  ['zz-fast5x/e10.json', fast5xE10], // E10 (path order: e10 sorts after e1): waterbend and airbend (CR 701.67, 701.65): "unless you waterbend {N}", airbend effects, "whenever you waterbend"
  ['zz-fast5x/e11.json', fast5xE11], // E11: behold, teamwork and tiered (CR 701.4, 702.194, 702.183): 'if a <quality> was beheld', 'cast using teamwork', counter-unless amounts replaced
  ['zz-fast5x/e12.json', fast5xE12], // E12: suspect and collect evidence (CR 701.60, 701.59): suspect X, collect evidence N, "if evidence was collected"
  ['zz-fast5x/e13.json', fast5xE13], // E13 (path order: e13 sorts after e1): craft (CR 702.167), "Exile ~" costs (CR 118.3, 602.2), finality counters (CR 122.1h) and graveyard returns with a counter
  // E14 sorts here (path order: 'e14' before 'e2')
  ['zz-fast5x/e14.json', fast5xE14], // E14: the top of your library: look at it any time, play and cast from it (CR 401.5, 601.3, 305.1)
  ['zz-fast5x/e15.json', fast5xE15], // E15 (MX18): the greatest / least <stat> among a set, "with the greatest <stat> among", "N or Q, whichever is greater" (CR 208.1, 202.3, 608.2d) (path order: e15 sorts before e2)
  ['zz-fast5x/e16.json', fast5xE16], // E16: excess damage (CR 120.4a, 120.10): "one or more ... are dealt excess [noncombat] damage" triggers, amass X where X is the excess (the quantity and condition are in the Qty and Cond holes, parser/holes/excess.ts)
  ['zz-fast5x/e17.json', fast5xE17], // E17 (path order: e17 sorts after e1): resolution history and last-known control: "if this is the first time this ability has resolved this turn", "if you controlled it", survival's second main phase
  ['zz-fast5x/e18.json', fast5xE18], // E18 (path order: e18 sorts before e2): recruit (reminder text, connive's shape) and Storied's enduring story (reminder text, ascend's CR 702.131b-c)
  ['zz-fast5x/e19.json', fast5xE19], // E19 (path order: e19 sorts after e1): mana spent to cast a spell (opus, CR 601.2h, 207.2c), unspent mana that isn't lost (CR 106.4, 500.5, 614.1)
  ['zz-fast5x/e2.json', fast5xE2], // E2: warp and void (CR 702.185, 207.2c): "X instead if C" self-replacements, "draw another card"
  ['zz-fast5x/e20.json', fast5xE20], // E20 (path order: e20 sorts after e2): commit a crime, outlaws, expend N, exhaust and loyalty activations, tapping an opponent's creature (CR 700.12-700.14, 702.177, 606.3, 701.26a)
  // E21 sorts here (path order: 'e21' after 'e2', before 'e3')
  ['zz-fast5x/e21.json', fast5xE21], // E21: counters II (CR 122.6, 122.8, 603.4, 603.8, 603.10a): who put the counters, the Nth counter, counters of a creature that left and moving them
  // E22 sorts here (path order: 'e22' after 'e2', before 'e3')
  ['zz-fast5x/e22.json', fast5xE22], // E22: descend and turn history II (CR 700.11, 207.2c, 603.4, 603.2c): graveyard-leave triggers during your turn, "an additional" P/T while descended 8, -X/-0 where X
  ['zz-fast5x/e23.json', fast5xE23], // E23 (path order: e23 sorts after e22, before e24): mana spending restrictions as general filters (CR 106.6): spells of a description, abilities of sources, equip abilities, turning face up, "can't be spent to cast"
  ['zz-fast5x/e24.json', fast5xE24], // E24 (path order: e24 sorts after e2): gendered pronouns of a character card as "~" (CR 201.5, design 6.4; parser/front/selfref.ts): enters with counters on ~, returns under ~'s owner's control, ~'s owner shuffles ~
  ['zz-fast5x/e25.json', fast5xE25], // E25: face-down II (CR 701.40, 701.58, 701.62, 708, 406.3): manifest dread by another player, cloak from a hand or a look, the manifested object as 'that creature', exiled face down, looking at face-down permanents, 'can't be turned face up'
  ['zz-fast5x/e26.json', fast5xE26], // E26 (path order: e26 sorts after e24, before e3): casting keywords impending, paradigm, improvise, miracle, hideaway (CR 702.176, 702.192, 702.126, 702.94, 702.75): granted improvise, hideaway's free play of the exiled card
  ['zz-fast5x/e27.json', fast5xE27], // E27 (path order: e27 sorts after e24, before e3): emblems from planeswalkers (CR 114) and keyword costs II: ward and equip with non-mana and 'or' costs (CR 702.21a, 702.6a, 118.12), devour land (CR 702.82b), typecycling by any subtype (CR 702.29e)
  ['zz-fast5x/e28.json', fast5xE28], // E28 (path order: e28 sorts after e24, before e3): forage and exert as effects (CR 701.61a, 701.43a); keywords persist, undying, riot, decayed, battle cry and extort are keyword data
  // E29 sorts here (path order: 'e29' after 'e24', before 'e3')
  ['zz-fast5x/e29.json', fast5xE29], // E29: impulse-draw permissions (CR 611.2, 601.3, 305.1, 400.7): "until the end of your next turn", "until your next end step", "for as long as it remains exiled", "from exile"
  ['zz-fast5x/e3.json', fast5xE3], // E3: saddle and the saddled designation (CR 702.171): attacks while saddled, becomes saddled, crew and saddle power statics
  ['zz-fast5x/e3xp.json', fast5xE3xp], // E3XP (path order: e3xp sorts after e3, before e4): the cards only the local FAST5X E30-E32 and M12F branches made full, on main's mechanisms: "you may choose new targets for it" (CR 115.7d)
  ['zz-fast5x/e4.json', fast5xE4], // E4: speed (start your engines!, max speed): "where X is" anthems and cost reductions, damage to each player without max speed, searches for up to X
  ['zz-fast5x/e6.json', fast5xE6], // E6: plot, mayhem and harmonize (CR 702.170, 702.187, 702.180): "when ~ becomes plotted" (the keyword lines are kw.line)
  ['zz-fast5x/e7.json', fast5xE7], // E7: sneak and web-slinging (CR 702.190, 702.188): "if ~'s sneak cost was paid, they enter tapped and attacking"
  ['zz-fast5x/e8.json', fast5xE8], // E8: Rooms (CR 709.5): when you unlock this door, whenever you fully unlock a Room, unlock doors, mana for unlock costs
  ['zz-fast5x/e9.json', fast5xE9], // E9: blight (CR 701.68) as an effect; mobilize, job select, increment are keyword data; history statics read by statics/match.ts
  ['zz-fast5x/gy1.json', fast5xGy1], // GY1 (path order: gy1 sorts after e9): "You may play lands from your graveyard" as a static ability (CR 305.1, 305.2, 305.9, 116.2a)
  // Milestone 11 (m11 design 8, M11-4): the commander-card templates under zz-m11/ (path order: after zz-fast*/, before zz-m6/ ('zz-m1' sorts before 'zz-m6'))
  ['zz-m11/cmdf.json', m11Cmdf], // CMDF: "for each time you've cast your / a commander from the command zone this game" tokens, pumps, anthems, enters-with counters, cost reductions (CR 903.8)
  ['zz-m11/commander.json', m11Commander], // M11-4: commander color identity mana, commander casts, your commander from the command zone (CR 903)
  // Milestone 12 (m12 design 9, M12-3): the multiplayer-card templates under zz-m12/ (path order: after zz-m11/, before zz-m6/ ('zz-m12' sorts before 'zz-m6'))
  ['zz-m12/goad.json', m12Goad], // M12-3: goad (CR 701.15), "a goaded creature"
  ['zz-m12/players.json', m12Players], // M12-3: "the player to your left / right gains control of" (CR 101.4, 103.1; m12 design D6)
  ['zz-m12/vote.json', m12Vote], // M12-3: votes for words and objects, additional votes (CR 701.38)
  // Milestone 6 (m6 design 4.2): one file per package under zz-m6/ (path order: after zz-fast*/, before zz-push/)
  ['zz-m6/copy.json', zzM6Copy], // M6-2: token copies with exceptions (CR 707.9b)
  ['zz-m6/costs.json', m6Costs], // M6-5: additional and alternative costs (kicker and/or, grouped costs, kicked counts, escape)
  ['zz-m6/dfc.json', m6Dfc], // M6-4: transform triggers and the double-faced shapes of family D (m6 design 3.6)
  ['zz-m6/face.json', m6Face], // M6-3: manifest, cloak, manifest dread, turning face up / down, "as ~ is turned face up"
  ['zz-m6/gate.json', m6Gate], // M6-10: the acceptance cards' remaining copy, replacement and layout shapes (m6 design 5 "M6-10", 6)
  ['zz-m6/layouts.json', m6Layouts], // M6-6: "enters prepared", "becomes prepared / unprepared", "when ~ becomes level N" (CR 723.3, 717.2a)
  ['zz-m6/merge.json', m6Merge], // M6-9: "whenever this creature mutates" (CR 702.140d)
  ['zz-m6/replace.json', m6Replace], // M6-1: replacement shapes of family R (m6 design 8.3)
  ['zz-m6/requirements.json', m6Requirements], // M6-7: attack and block requirements (CR 508.1d, 509.1c)
  ['zz-m6/text.json', m6Text], // M6-8: text-changing effects (CR 612): one color word, basic land type or creature type with another
  ['zz-m6/triggers.json', m6Triggers], // M6-12: "If <a permanent> entering causes a triggered ability ... to trigger, that ability triggers an additional time" (CR 603.2d)
  // PUSH1 (docs/ROADMAP.md): one file per coverage-push package under zz-push/, loaded last so packages never edit the same template file
  ['zz-push/k1.json', zzPushK1], // M6-5a (push wave package K1): alternative costs; zz-push/ loads last (m6 design 4.2)
  ['zz-push/t1.json', pushT1],
  ['zz-push/t2.json', pushT2],
  ['zz-push/t3.json', pushT3],
];
const TEMPLATE_FILE_LIST: readonly (readonly [string, unknown])[] = [...TEMPLATE_FILE_LIST_1, ...TEMPLATE_FILE_LIST_2, ...TEMPLATE_FILE_LIST_3, ...TEMPLATE_FILE_LIST_4];

/** The template files in path order (relative to parser/templates), with their templates. */
export const TEMPLATE_FILES: readonly { file: string; templates: readonly Template[] }[] = Object.freeze(
  TEMPLATE_FILE_LIST.map(([file, templates]) => Object.freeze({ file, templates: Object.freeze(templates as Template[]) })),
);

/** Every committed template, in path order: what the default compiler parses with. */
export const TEMPLATE_SET: readonly Template[] = Object.freeze(TEMPLATE_FILES.flatMap((f) => f.templates));
