#include "../original.h"

// 00450b30
/* Lower the burn strength of one mark, or wipe it */

undefined1 fade_burnt_ground(int param_1,char param_2)

{
  uint *puVar1;
  bool bVar2;
  char cVar3;
  undefined4 *puVar4;
  uint uVar5;
  byte bVar6;
  uint uVar7;
  int iVar8;
  int iVar9;
  undefined1 local_327;
  char local_326;
  char cStack_325;
  undefined2 uStack_324;
  undefined2 uStack_322;
  undefined2 local_320;

  local_327 = 1;
  if (*(char *)(param_1 + 2) == '\x01') {
    shape_cells(CONCAT22((short)((uint)&local_320 >> 0x10),(short)*(char *)(param_1 + 4)),
                CONCAT22((short)((uint)&uStack_324 >> 0x10),*(undefined2 *)(param_1 + 6)),&local_320
                ,&uStack_324);
    iVar8 = 0;
    if (0 < CONCAT22(uStack_322,uStack_324)) {
      puVar4 = (undefined4 *)&local_320;
      do {
        puVar1 = (uint *)*puVar4;
        bVar2 = false;
        if (param_2 == '\x02') {
          if ((0x5b < *(byte *)((int)puVar1 + 10)) && ((*puVar1 & 0x4000000) != 0)) {
            bVar2 = true;
            bVar6 = *(byte *)((int)puVar1 + 10) - 2;
            *(byte *)((int)puVar1 + 10) = bVar6;
            if (bVar6 < 0x5d) goto LAB_00450bb7;
          }
        }
        else {
LAB_00450bb7:
          *puVar1 = *puVar1 & 0xfbffffff;
        }
        if (bVar2) {
          local_327 = 0;
        }
        puVar4 = puVar4 + 2;
        iVar8 = iVar8 + 1;
      } while (iVar8 < CONCAT22(uStack_322,uStack_324));
    }
    uVar7 = ((int)(shapes[*(char *)(param_1 + 4)].depth + 1) >> 1) + 1;
    uVar5 = ((int)(shapes[*(char *)(param_1 + 4)].width + 1) >> 1) + 1;
    if (uVar7 <= uVar5) {
      uVar7 = uVar5;
    }
  }
  else {
    if (*(char *)(param_1 + 2) != '\x02') {
      return 1;
    }
    local_320 = *(ushort *)(param_1 + 6);
    local_326 = (char)local_320;
    for (iVar8 = (int)*(char *)(param_1 + 5); iVar8 != 0; iVar8 = iVar8 + -1) {
      for (iVar9 = (int)*(char *)(param_1 + 4); iVar9 != 0; iVar9 = iVar9 + -1) {
        bVar2 = false;
        if (param_2 == '\x02') {
          uVar7 = (local_320 & 0xfe) * 2 | local_320 & 0xfe00;
          bVar6 = (&game_state.cells[0].cliff)[uVar7 * 4];
          if ((0x5b < bVar6) &&
             ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 3) & 4) != 0)) {
            bVar2 = true;
            bVar6 = bVar6 - 2;
            (&game_state.cells[0].cliff)[uVar7 * 4] = bVar6;
            if (bVar6 < 0x5d) {
              puVar1 = &game_state.cells[0].flags + uVar7;
              *puVar1 = *puVar1 & 0xfbffffff;
            }
          }
        }
        else {
          puVar1 = &game_state.cells[0].flags + ((local_320 & 0xfe) * 2 | local_320 & 0xfe00);
          *puVar1 = *puVar1 & 0xfbffffff;
        }
        if (bVar2) {
          local_327 = 0;
        }
        local_320 = CONCAT11(PART(local_320,1,1),(char)local_320 + '\x02');
      }
      local_320 = CONCAT11(PART(local_320,1,1) + '\x02',local_326);
    }
    uVar7 = (int)*(char *)(param_1 + 4) + 1;
    uVar5 = (int)*(char *)(param_1 + 5) + 1;
    if ((int)uVar7 <= (int)uVar5) {
      uVar7 = uVar5;
    }
  }
  local_326 = (char)*(undefined2 *)(param_1 + 6);
  cStack_325 = (char)((ushort)*(undefined2 *)(param_1 + 6) >> 8);
  cVar3 = (char)uVar7 * '\x02';
  queue_terrain_update(CONCAT22(uStack_324,CONCAT11(cStack_325 + cVar3,local_326 + cVar3)),uVar7,1);
  return local_327;
}
