#include "../original.h"

// 004d56f0
/* Renumber the resting places in a cell when the number of people changed. */

void rebuild_resting_slots(ushort cell)

{
  T_object *poVar1;
  bool bVar2;
  uint uVar3;
  byte bVar4;
  int iVar5;
  int iVar6;
  uint uVar7;
  ushort local_a;
  byte local_8 [8];

  bVar2 = false;
  local_8[0] = 0;
  local_8[1] = 0;
  local_8[2] = 0;
  local_8[3] = 0;
  local_8[4] = 0;
  local_8[5] = 0;
  local_a = cell & 0xfefe;
  local_8[6] = 0;
  uVar7 = 0;
  uVar3 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
  for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar3 * 2]];
      poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
    if ((((poVar1->class == 1) && ((poVar1->field_0x76 & 1) != 0)) &&
        ((person_types[poVar1->model].flags & 0x400) == 0)) &&
       (((poVar1->field_0x82 & 0xf) != 0 && (*(ushort *)&poVar1->field_0x80 == local_a)))) {
      uVar7 = uVar7 + 1;
      poVar1->flags3 = poVar1->flags3 | 0x10;
      bVar4 = poVar1->field_0x82 & 0xf;
      local_8[bVar4] = bVar4;
    }
  }
  if (uVar7 != 0) {
    for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar3 * 2]];
        poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
      if (((poVar1->flags3 & 0x10) != 0) && ((byte)poVar1->field_0x82 >> 4 != uVar7)) {
        bVar2 = true;
        break;
      }
    }
    if (6 < (int)uVar7) {
      uVar7 = 6;
    }
    if (bVar2) {
      iVar5 = 1;
      do {
        iVar6 = iVar5;
        if (local_8[iVar5] == 0) {
          while (iVar6 + 1 < 7) {
            local_8[iVar6 + 1] = local_8[iVar6 + 1] - 1;
            iVar6 = iVar6 + 1;
          }
        }
        iVar5 = iVar5 + 1;
      } while (iVar5 < 7);
    }
    iVar5 = 0;
    for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar3 * 2]];
        poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
      iVar6 = iVar5;
      if (((poVar1->flags3 & 0x10) != 0) && (poVar1->flags3 = poVar1->flags3 & 0xffffffef, bVar2)) {
        poVar1->field_0x76 = poVar1->field_0x76 | 2;
        iVar6 = iVar5 + 1;
        if (iVar5 < (int)uVar7) {
          bVar4 = poVar1->field_0x82;
          bVar4 = (local_8[bVar4 & 0xf] ^ bVar4) & 0xf ^ bVar4;
          poVar1->field_0x82 = bVar4;
          poVar1->field_0x82 = bVar4 & 0xf ^ (char)uVar7 << 4;
        }
        else {
          poVar1->field_0x82 = poVar1->field_0x82 & 0xf0;
          poVar1->field_0x82 = 0;
        }
      }
      iVar5 = iVar6;
    }
  }
  return;
}
