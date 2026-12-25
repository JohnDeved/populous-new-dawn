#include "../original.h"

// 00403c10
/* Recompute the shading of the ground cells that scenery covers. */

void refresh_scenery_shadow(T_object *object)

{
  T_cell *cell;
  byte bVar1;
  ushort uVar2;
  byte bVar3;
  short sVar4;
  uint uVar5;
  undefined3 extraout_var;
  int iVar6;
  uint uVar7;
  byte *pbVar8;
  int iVar9;
  T_shape_entry *psVar10;
  uint uVar11;
  undefined2 local_10;
  char local_e;
  char cStack_d;
  byte bStack_c;
  undefined1 uStack_b;
  undefined2 uStack_a;

  iVar9 = (int)objs0_mem[(short)object->sprite].shapes[0];
  if (iVar9 == 0) {
    iVar9 = 1;
  }
  psVar10 = shapes + iVar9;
  uVar2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  pbVar8 = psVar10->mask;
  local_e = (char)uVar2;
  cStack_d = (char)(uVar2 >> 8);
  local_e = local_e - psVar10->origin_x;
  cStack_d = cStack_d - psVar10->origin_y;
  bVar1 = psVar10->width;
  bStack_c = psVar10->depth;
  uVar7 = (uint)bStack_c;
  if (uVar7 != 0) {
    uStack_b = 0;
    uStack_a = 0;
    PART(local_10,1,1) = cStack_d;
    do {
      local_10 = CONCAT11(PART(local_10,1,1),local_e);
      uVar2 = local_10;
      for (uVar11 = (uint)bVar1; PART(local_10,1,1) = (char)(uVar2 >> 8), uVar11 != 0;
          uVar11 = uVar11 - 1) {
        if ((*pbVar8 & 1) != 0) {
          uVar5 = (uVar2 & 0xfe) * 2 | uVar2 & 0xfe00;
          iVar9 = uVar5 * 4;
          cell = (T_cell *)(&game_state.cells[0].flags + uVar5);
          cell->flags = cell->flags | 0x10;
          bVar3 = calc_cell_shade(cell);
          iVar6 = CONCAT31(extraout_var,bVar3);
          if (0xf < iVar6) {
            iVar6 = 0xf;
          }
          (&game_state.cells[0].object_shadow)[iVar9] =
               (&game_state.cells[0].object_shadow)[iVar9] & 0xf0 | (byte)iVar6;
        }
        PART(local_10,0,1) = (char)uVar2;
        local_10 = CONCAT11(PART(local_10,1,1),(char)local_10 + '\x02');
        pbVar8 = pbVar8 + 1;
        uVar2 = local_10;
      }
      PART(local_10,1,1) = PART(local_10,1,1) + '\x02';
      iVar9 = CONCAT22(uStack_a,CONCAT11(uStack_b,bStack_c)) + -1;
      bStack_c = (byte)iVar9;
      uStack_b = (undefined1)((uint)iVar9 >> 8);
      uStack_a = (undefined2)((uint)iVar9 >> 0x10);
    } while (iVar9 != 0);
  }
  uVar7 = (int)uVar7 >> 1;
  uVar11 = (int)(uint)bVar1 >> 1;
  sVar4 = (short)uVar7;
  if (uVar7 <= uVar11) {
    sVar4 = (short)uVar11;
  }
  update_cell_shading(CONCAT11(cStack_d + psVar10->origin_y,local_e + psVar10->origin_x),sVar4);
  return;
}
