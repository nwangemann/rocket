// The rank ladder of each playlist: the rating at which every division begins.
//
// The figures are the entry cutoffs published in the OmniStats MMR chart (see
// docs/data-sources.md). A rank is entered at its cutoff but kept for a while below it, so a
// rating just under a cutoff can still carry the higher rank.

/** One playlist's ladder: a row per tier from Bronze I, each with the start of its divisions. */
export type Ladder = readonly (readonly number[])[];

/** The date the cutoffs were last read from the published chart, YYYY-MM-DD. */
export const LADDER_AS_OF = '2026-12-01';

/** By playlist id. Row 0 is tier 1 (Bronze I); the last row is Supersonic Legend, one division. */
const LADDERS: Readonly<Record<number, Ladder>> = {
  // Ranked Duel 1v1
  10: [
    [-100, 114, 128, 143],
    [145, 159, 178, 197],
    [215, 219, 238, 257],
    [275, 279, 298, 317],
    [335, 339, 358, 377],
    [395, 399, 418, 437],
    [455, 459, 478, 497],
    [515, 519, 538, 557],
    [575, 579, 598, 617],
    [635, 639, 658, 677],
    [695, 699, 718, 737],
    [755, 759, 778, 797],
    [815, 819, 838, 857],
    [875, 879, 898, 917],
    [934, 939, 958, 977],
    [994, 999, 1018, 1037],
    [1048, 1059, 1078, 1097],
    [1107, 1119, 1138, 1157],
    [1166, 1180, 1198, 1217],
    [1226, 1240, 1258, 1277],
    [1288, 1300, 1319, 1336],
    [1341],
  ],
  // Ranked Doubles 2v2
  11: [
    [-100, 119, 138, 157],
    [169, 179, 198, 217],
    [232, 239, 258, 277],
    [291, 299, 318, 337],
    [352, 359, 378, 397],
    [411, 419, 438, 457],
    [472, 479, 498, 517],
    [533, 539, 558, 577],
    [593, 599, 618, 637],
    [653, 659, 678, 697],
    [712, 719, 738, 757],
    [772, 779, 798, 817],
    [835, 844, 868, 892],
    [914, 924, 948, 972],
    [994, 1004, 1028, 1052],
    [1075, 1095, 1128, 1162],
    [1195, 1214, 1248, 1282],
    [1314, 1335, 1368, 1402],
    [1435, 1462, 1498, 1537],
    [1575, 1601, 1638, 1677],
    [1715, 1744, 1788, 1832],
    [1860],
  ],
  // Ranked Standard 3v3
  13: [
    [-100, 119, 138, 157],
    [175, 179, 198, 217],
    [235, 239, 258, 277],
    [295, 299, 318, 337],
    [355, 359, 378, 397],
    [415, 419, 438, 457],
    [475, 479, 498, 517],
    [535, 539, 558, 577],
    [595, 599, 618, 637],
    [655, 659, 678, 697],
    [715, 719, 738, 757],
    [775, 779, 798, 817],
    [835, 844, 868, 892],
    [915, 924, 948, 972],
    [995, 1004, 1028, 1052],
    [1075, 1094, 1128, 1162],
    [1195, 1214, 1248, 1282],
    [1315, 1335, 1368, 1402],
    [1435, 1460, 1500, 1537],
    [1575, 1600, 1638, 1677],
    [1712, 1745, 1788, 1832],
    [1862],
  ],
  // Hoops
  27: [
    [-116, 132, 168, 189],
    [204, 220, 238, 257],
    [276, 279, 298, 317],
    [322, 335, 348, 365],
    [375, 379, 398, 418],
    [424, 435, 448, 462],
    [475, 479, 498, 518],
    [521, 535, 548, 562],
    [575, 579, 598, 617],
    [621, 635, 648, 662],
    [675, 679, 698, 717],
    [721, 735, 748, 762],
    [775, 779, 798, 817],
    [821, 835, 848, 862],
    [875, 879, 898, 917],
    [921, 935, 948, 962],
    [975, 979, 998, 1017],
    [1035, 1039, 1058, 1077],
    [1095, 1099, 1118, 1137],
    [1147, 1160, 1178, 1197],
    [1204, 1219, 1238, 1258],
    [1267],
  ],
  // Rumble
  28: [
    [-100, 108, 129, 142],
    [147, 161, 179, 197],
    [207, 221, 238, 257],
    [275, 279, 298, 317],
    [335, 339, 358, 377],
    [395, 399, 418, 437],
    [455, 459, 478, 497],
    [515, 519, 538, 557],
    [575, 579, 598, 618],
    [635, 639, 658, 678],
    [695, 699, 718, 737],
    [755, 759, 778, 797],
    [815, 819, 838, 857],
    [875, 879, 898, 917],
    [935, 939, 958, 977],
    [995, 999, 1018, 1037],
    [1055, 1059, 1078, 1097],
    [1115, 1124, 1148, 1172],
    [1195, 1204, 1228, 1252],
    [1274, 1287, 1308, 1332],
    [1346, 1371, 1399, 1427],
    [1446],
  ],
  // Dropshot
  29: [
    [-100, 120, 138, 159],
    [175, 180, 198, 219],
    [235, 239, 258, 277],
    [295, 299, 318, 337],
    [341, 355, 368, 382],
    [395, 399, 418, 437],
    [442, 455, 468, 482],
    [495, 499, 518, 537],
    [542, 555, 568, 582],
    [595, 599, 618, 637],
    [642, 655, 668, 682],
    [695, 699, 718, 737],
    [742, 755, 768, 782],
    [795, 799, 818, 837],
    [841, 855, 868, 882],
    [895, 899, 918, 937],
    [942, 955, 968, 982],
    [995, 999, 1018, 1037],
    [1055, 1059, 1078, 1097],
    [1106, 1120, 1138, 1157],
    [1168, 1180, 1198, 1217],
    [1227],
  ],
  // Snowday
  30: [
    [-100, 135, 158, 198],
    [211, 224, 243, 260],
    [275, 280, 298, 317],
    [321, 336, 348, 362],
    [375, 379, 398, 418],
    [421, 435, 448, 462],
    [475, 479, 498, 517],
    [521, 536, 548, 563],
    [575, 579, 598, 618],
    [621, 635, 648, 662],
    [675, 679, 698, 717],
    [721, 735, 748, 763],
    [775, 779, 798, 817],
    [822, 835, 848, 862],
    [875, 879, 898, 917],
    [921, 935, 948, 962],
    [975, 979, 998, 1017],
    [1035, 1039, 1058, 1077],
    [1095, 1099, 1118, 1137],
    [1147, 1160, 1178, 1197],
    [1200, 1219, 1238, 1257],
    [1263],
  ],
  // Tournament Matches
  34: [
    [-4, 119, 138, 157],
    [162, 179, 198, 217],
    [221, 239, 258, 277],
    [283, 299, 318, 337],
    [342, 359, 378, 397],
    [403, 419, 438, 457],
    [461, 478, 498, 517],
    [521, 539, 558, 577],
    [581, 598, 618, 637],
    [641, 659, 678, 697],
    [701, 719, 738, 757],
    [761, 779, 798, 817],
    [824, 844, 868, 892],
    [901, 924, 948, 972],
    [981, 1004, 1028, 1052],
    [1061, 1096, 1128, 1162],
    [1181, 1215, 1254, 1282],
    [1301, 1337, 1368, 1402],
    [1421, 1460, 1498, 1537],
    [1561, 1600, 1638, 1677],
    [1701, 1745, 1788, 1832],
    [1861],
  ],
  // Heatseeker
  63: [
    [-100, 119, 138, 157],
    [175, 179, 198, 217],
    [235, 239, 258, 277],
    [295, 299, 318, 337],
    [355, 359, 378, 397],
    [401, 415, 428, 442],
    [455, 459, 478, 497],
    [515, 519, 538, 557],
    [575, 579, 598, 617],
    [621, 635, 648, 662],
    [675, 679, 698, 717],
    [735, 739, 758, 777],
    [795, 799, 818, 837],
    [855, 859, 878, 897],
    [901, 915, 928, 942],
    [955, 959, 978, 997],
    [1012, 1019, 1038, 1057],
    [1068, 1079, 1098, 1117],
    [1133, 1139, 1160, 1177],
    [1185, 1199, 1218, 1237],
    [1246, 1260, 1278, 1296],
    [1303],
  ],
};

/** The ladder of a playlist; null for a playlist without ranks or without published cutoffs. */
export function ladderOf(playlistId: number): Ladder | null {
  return LADDERS[playlistId] ?? null;
}

/** The rating at which each tier of a playlist begins, ascending by tier; null without a ladder. */
export function ladderFloors(playlistId: number): { tierId: number; rating: number }[] | null {
  const ladder = ladderOf(playlistId);
  if (!ladder) return null;
  return ladder.flatMap((divisions, row) => {
    const rating = divisions[0];
    return rating === undefined ? [] : [{ tierId: row + 1, rating }];
  });
}

/** The rating at which a division begins; null when the ladder has no such division. */
export function divisionStart(ladder: Ladder, tierId: number, divisionId: number): number | null {
  return ladder[tierId - 1]?.[divisionId] ?? null;
}

/**
 * The rank a rating enters on a ladder: the last division whose cutoff is at or below it.
 * Unranked (tier 0) below the first cutoff.
 */
export function rankAt(ladder: Ladder, rating: number): { tierId: number; divisionId: number } {
  let rank = { tierId: 0, divisionId: 0 };
  ladder.forEach((divisions, row) =>
    divisions.forEach((cutoff, divisionId) => {
      if (cutoff <= rating) rank = { tierId: row + 1, divisionId };
    }),
  );
  return rank;
}

/** The cutoff of the division after this one, in this tier or the next; null from the top. */
export function nextDivisionStart(
  ladder: Ladder,
  tierId: number,
  divisionId: number,
): number | null {
  return divisionStart(ladder, tierId, divisionId + 1) ?? divisionStart(ladder, tierId + 1, 0);
}
