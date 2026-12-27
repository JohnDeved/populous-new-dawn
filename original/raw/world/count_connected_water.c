#include "../original.h"

// 004f6fd0
/* Count connected water cells up to a limit; -1 without water, 101 when too many */

int count_connected_water(ushort param_1,int param_2)

{
  byte bVar1;
  ushort uVar2;
  char cVar3;
  char cVar4;
  undefined1 uVar5;
  int iVar6;
  int iVar7;
  ushort uVar8;
  ushort *puVar9;
  ushort *puVar10;
  byte *pbVar11;
  undefined2 local_e;
  undefined2 local_c;
  undefined2 local_a;
  ushort *local_4;

  iVar7 = 0;
  cell_mark_value = cell_mark_value + 1;
  if (cell_mark_value == 0) {
    pbVar11 = cell_marks;
    for (iVar6 = 0x1000; iVar6 != 0; iVar6 = iVar6 + -1) {
      pbVar11[0] = 0;
      pbVar11[1] = 0;
      pbVar11[2] = 0;
      pbVar11[3] = 0;
      pbVar11 = pbVar11 + 4;
    }
    cell_mark_value = 1;
  }
  local_a = param_1;
  if ((terrain_categories
       [(&game_state.cells[0].category)[((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 4] & 0xf].kind &
      2) == 0) {
    PART(local_a,0,1) = (char)param_1;
    cVar4 = (char)local_a;
    PART(local_a,1,1) = (char)(param_1 >> 8);
    cVar3 = PART(local_a,1,1);
    local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    if (((((terrain_categories
            [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].
            kind & 2) == 0) &&
         (local_a = CONCAT11(PART(local_a,1,1),cVar4 + -2),
         (terrain_categories
          [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].
          kind & 2) == 0)) &&
        (local_a = CONCAT11(PART(local_a,1,1) + '\x02',cVar4),
        (terrain_categories
         [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].kind
        & 2) == 0)) &&
       (local_a = CONCAT11(cVar3 + -2,cVar4),
       (terrain_categories
        [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].kind
       & 2) == 0)) {
      return -1;
    }
  }
  puVar9 = &DAT_00a68e8a;
  water_cells_to_visit = local_a;
  local_4 = &water_cells_to_visit;
  do {
    if (param_2 <= iVar7) {
      return iVar7;
    }
    uVar2 = *local_4;
    local_4 = local_4 + 1;
    uVar8 = uVar2 & 0xfe;
    if (((terrain_categories
          [(&game_state.cells[0].category)[((uint)uVar8 * 2 | uVar2 & 0xfe00) * 4] & 0xf].kind & 2)
         != 0) &&
       (cell_marks[(int)(((uint)uVar8 * 2 | uVar2 & 0xfe00) << 2) >> 4] != cell_mark_value)) {
      iVar7 = iVar7 + 1;
      cell_marks[(int)((uint)((ushort)((uVar2 & 0xfe03) >> 1 | uVar8) >> 1) << 4) >> 4] =
           cell_mark_value;
    }
    PART(local_a,0,1) = (char)uVar2;
    cVar4 = (char)local_a;
    PART(local_a,1,1) = (char)(uVar2 >> 8);
    uVar5 = PART(local_a,1,1);
    local_a = CONCAT11(PART(local_a,1,1),(char)local_a + -2);
    bVar1 = terrain_categories
            [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].
            kind;
    while ((((bVar1 & 2) != 0 &&
            (cell_marks[(int)((local_a & 0xfe00 | (uint)(local_a & 0xfe) * 2) << 2) >> 4] !=
             cell_mark_value)) && (iVar7 < param_2))) {
      iVar7 = iVar7 + 1;
      cell_marks[(int)((uint)((ushort)((local_a & 0xfe03) >> 1 | local_a & 0xfe) >> 1) << 4) >> 4] =
           cell_mark_value;
      PART(local_e,1,1) = (char)(local_a >> 8);
      cVar3 = PART(local_e,1,1);
      PART(local_e,0,1) = (char)local_a;
      local_e = CONCAT11(PART(local_e,1,1) + '\x02',(char)local_e);
      puVar10 = puVar9;
      if (((terrain_categories
            [(&game_state.cells[0].category)[((local_e & 0xfe) * 2 | local_e & 0xfe00) * 4] & 0xf].
            kind & 2) != 0) &&
         (cell_marks[(int)(((local_e & 0xfe) * 2 | local_e & 0xfe00) << 2) >> 4] != cell_mark_value)
         ) {
        *puVar9 = local_e;
        puVar10 = puVar9 + 1;
        if (puVar9 == (ushort *)0xa68f4e) {
          return 0x65;
        }
      }
      local_c = CONCAT11(cVar3 + -2,(char)local_e);
      puVar9 = puVar10;
      if (((terrain_categories
            [(&game_state.cells[0].category)[((local_c & 0xfe) * 2 | local_c & 0xfe00) * 4] & 0xf].
            kind & 2) != 0) &&
         (cell_marks[(int)(((local_c & 0xfe) * 2 | local_c & 0xfe00) << 2) >> 4] != cell_mark_value)
         ) {
        *puVar10 = local_c;
        puVar9 = puVar10 + 1;
        if (puVar10 == (ushort *)0xa68f4e) {
          return 0x65;
        }
      }
      local_a = CONCAT11(cVar3,(char)local_e + -2);
      bVar1 = terrain_categories
              [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf]
              .kind;
    }
    local_a = CONCAT11(uVar5,cVar4 + '\x02');
    bVar1 = terrain_categories
            [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].
            kind;
    while ((((bVar1 & 2) != 0 &&
            (cell_marks[(int)((local_a & 0xfe00 | (uint)(local_a & 0xfe) * 2) << 2) >> 4] !=
             cell_mark_value)) && (iVar7 < param_2))) {
      iVar7 = iVar7 + 1;
      cell_marks[(int)((uint)((ushort)((local_a & 0xfe03) >> 1 | local_a & 0xfe) >> 1) << 4) >> 4] =
           cell_mark_value;
      PART(local_e,1,1) = (char)(local_a >> 8);
      cVar4 = PART(local_e,1,1);
      PART(local_e,0,1) = (char)local_a;
      local_e = CONCAT11(PART(local_e,1,1) + '\x02',(char)local_e);
      puVar10 = puVar9;
      if (((terrain_categories
            [(&game_state.cells[0].category)[((local_e & 0xfe) * 2 | local_e & 0xfe00) * 4] & 0xf].
            kind & 2) != 0) &&
         (cell_marks[(int)(((local_e & 0xfe) * 2 | local_e & 0xfe00) << 2) >> 4] != cell_mark_value)
         ) {
        *puVar9 = local_e;
        puVar10 = puVar9 + 1;
        if (puVar9 == (ushort *)0xa68f4e) {
          return 0x65;
        }
      }
      local_c = CONCAT11(cVar4 + -2,(char)local_e);
      puVar9 = puVar10;
      if (((terrain_categories
            [(&game_state.cells[0].category)[((local_c & 0xfe) * 2 | local_c & 0xfe00) * 4] & 0xf].
            kind & 2) != 0) &&
         (cell_marks[(int)(((local_c & 0xfe) * 2 | local_c & 0xfe00) << 2) >> 4] != cell_mark_value)
         ) {
        *puVar10 = local_c;
        puVar9 = puVar10 + 1;
        if (puVar10 == (ushort *)0xa68f4e) {
          return 0x65;
        }
      }
      local_a = CONCAT11(cVar4,(char)local_e + '\x02');
      bVar1 = terrain_categories
              [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf]
              .kind;
    }
  } while (local_4 != puVar9);
  return iVar7;
}
