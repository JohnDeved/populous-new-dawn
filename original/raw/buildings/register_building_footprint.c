#include "../original.h"

// 00403a00
/* Write or clear a building's id, tribe and flags in the ground cells it covers. */

void register_building_footprint(T_building *object,char mode)

{
  int iVar1;
  T_cell *cell;
  byte bVar2;
  byte bVar3;
  ushort uVar4;
  ushort uVar5;
  bool bVar6;
  ushort uVar7;
  byte bVar8;
  short sVar9;
  uint uVar10;
  undefined3 extraout_var;
  int iVar11;
  uint uVar12;
  T_shape_entry *psVar13;
  uint uVar14;
  byte *pbVar15;
  undefined2 local_20;
  char local_1e;
  char cStack_1d;
  uint local_18;
  byte local_14;

  local_14 = 0;
  uVar4 = 0;
  bVar6 = false;
  if (mode == '\0') {
    local_14 = 0;
  }
  else {
    if (mode != '\x01') goto LAB_00403a7a;
    local_14 = object->tribe + 1;
    uVar4 = object->id;
  }
  bVar6 = true;
LAB_00403a7a:
  psVar13 = shapes + objs0_mem[(short)object->sprite].shapes
                     [(short)((int)((int)(short)object->angle +
                                   ((int)(short)object->angle >> 0x1f & 0x1ffU)) >> 9)];
  local_18 = (CONCAT11((char)(object->anchor_y >> 8),(char)(object->anchor_x >> 8)) & 0xfffe) &
             0xfffffeff;
  pbVar15 = psVar13->mask;
  local_1e = (char)local_18;
  cStack_1d = (char)(local_18 >> 8);
  local_1e = local_1e - psVar13->origin_x;
  cStack_1d = cStack_1d - psVar13->origin_y;
  bVar2 = psVar13->width;
  bVar3 = psVar13->depth;
  PART(local_20,1,1) = cStack_1d;
  uVar12 = (uint)bVar3;
  do {
    if (uVar12 == 0) {
      uVar14 = (int)(uint)bVar2 >> 1;
      uVar12 = (int)(uint)bVar3 >> 1;
      sVar9 = (short)uVar12;
      if (uVar12 <= uVar14) {
        sVar9 = (short)uVar14;
      }
      update_cell_shading(CONCAT11(cStack_1d + psVar13->origin_y,local_1e + psVar13->origin_x),
                          sVar9 + 1);
      return;
    }
    local_20 = CONCAT11(PART(local_20,1,1),local_1e);
    uVar7 = local_20;
    for (uVar14 = (uint)bVar2; PART(local_20,1,1) = (char)(uVar7 >> 8), uVar14 != 0; uVar14 = uVar14 - 1
        ) {
      if ((*pbVar15 & 1) != 0) {
        uVar10 = (uVar7 & 0xfe) * 2 | uVar7 & 0xfe00;
        iVar1 = uVar10 * 4;
        cell = (T_cell *)(&game_state.cells[0].flags + uVar10);
        (&game_state.cells[0].site_and_towers)[iVar1] =
             (&game_state.cells[0].site_and_towers)[uVar10 * 4] & 0xf0 | local_14;
        uVar5 = (&game_state.cells[0].building)[uVar10 * 2];
        (&game_state.cells[0].building)[uVar10 * 2] = (uVar5 ^ uVar4) & 0x3ff ^ uVar5;
        uVar10 = cell->flags;
        cell->flags = uVar10 | 0x10;
        if (mode == '\0') {
          uVar10 = uVar10 & 0xfffffdff | 0x10;
LAB_00403b76:
          cell->flags = uVar10;
        }
        else {
          if (mode == '\x01') {
            uVar10 = uVar10 | 0x210;
            goto LAB_00403b76;
          }
          if (mode == '\x04') {
            uVar10 = uVar10 & 0xfffdffff | 0x10;
            goto LAB_00403b76;
          }
        }
        if (bVar6) {
          bVar8 = calc_cell_shade(cell);
          iVar11 = CONCAT31(extraout_var,bVar8);
          if (0xf < iVar11) {
            iVar11 = 0xf;
          }
          (&game_state.cells[0].object_shadow)[iVar1] =
               (&game_state.cells[0].object_shadow)[iVar1] & 0xf0 | (byte)iVar11;
        }
      }
      PART(local_20,0,1) = (char)uVar7;
      local_20 = CONCAT11(PART(local_20,1,1),(char)local_20 + '\x02');
      pbVar15 = pbVar15 + 1;
      uVar7 = local_20;
    }
    PART(local_20,1,1) = PART(local_20,1,1) + '\x02';
    uVar12 = uVar12 - 1;
  } while( true );
}
