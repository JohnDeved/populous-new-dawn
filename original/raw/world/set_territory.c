#include "../original.h"

// 004f6cc0
/* Set or clear a tribe's territory bit on the land cells around a building */

void set_territory(T_object *object,int param_2,int param_3)

{
  byte *pbVar1;
  char cVar2;
  sbyte sVar3;
  int iVar4;
  uint uVar5;
  int iVar6;
  undefined2 local_8;
  undefined2 local_6;
  byte *local_4;

  sVar3 = object->tribe;
  if (param_2 == 5) {
    local_4 = territory_rows_5;
  }
  else if (param_2 == 7) {
    local_4 = territory_rows_7;
  }
  else if (param_2 == 9) {
    local_4 = territory_rows_9;
  }
  else {
    local_4 = territory_rows_11;
    param_2 = 0xb;
  }
  local_8 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  cVar2 = PART(local_8,1,1) + ('\x01' - (char)param_2) * '\x02';
  PART(local_8,1,1) = cVar2;
  if (param_3 == 0) {
    iVar6 = 0;
    if (0 < param_2) {
      do {
        local_6 = CONCAT11(PART(local_8,1,1),(char)local_8 + local_4[iVar6] * -2);
        for (iVar4 = (uint)local_4[iVar6] * 2 + 1; iVar4 != 0; iVar4 = iVar4 + -1) {
          uVar5 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
          if ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 1) != 0)
          {
            pbVar1 = &game_state.cells[0].territory + uVar5 * 4;
            *pbVar1 = *pbVar1 | '\x01' << (sVar3 + 4U & 0x1f);
          }
          local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
        }
        PART(local_8,1,1) = PART(local_8,1,1) + '\x02';
        iVar6 = iVar6 + 1;
      } while (iVar6 < param_2);
    }
    while (param_2 = param_2 + -1, param_2 != 0) {
      local_6 = CONCAT11(PART(local_8,1,1),(char)local_8 + local_4[param_2] * -2);
      for (iVar6 = (uint)local_4[param_2] * 2 + 1; iVar6 != 0; iVar6 = iVar6 + -1) {
        uVar5 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
        if ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 1) != 0) {
          pbVar1 = &game_state.cells[0].territory + uVar5 * 4;
          *pbVar1 = *pbVar1 | '\x01' << (sVar3 + 4U & 0x1f);
        }
        local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
      }
      PART(local_8,1,1) = PART(local_8,1,1) + '\x02';
    }
  }
  else {
    iVar6 = 0;
    if (0 < param_2) {
      do {
        local_6 = CONCAT11(PART(local_8,1,1),(char)local_8 + local_4[iVar6] * -2);
        for (iVar4 = (uint)local_4[iVar6] * 2 + 1; iVar4 != 0; iVar4 = iVar4 + -1) {
          uVar5 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
          if ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 1) != 0)
          {
            pbVar1 = &game_state.cells[0].territory + uVar5 * 4;
            *pbVar1 = *pbVar1 & ~('\x01' << (sVar3 + 4U & 0x1f));
          }
          local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
        }
        PART(local_8,1,1) = PART(local_8,1,1) + '\x02';
        iVar6 = iVar6 + 1;
      } while (iVar6 < param_2);
    }
    iVar6 = param_2 + -1;
    if (iVar6 != 0) {
      do {
        local_6 = CONCAT11(PART(local_8,1,1),(char)local_8 + local_4[iVar6] * -2);
        for (iVar4 = (uint)local_4[iVar6] * 2 + 1; iVar4 != 0; iVar4 = iVar4 + -1) {
          uVar5 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
          if ((terrain_categories[(&game_state.cells[0].category)[uVar5 * 4] & 0xf].kind & 1) != 0)
          {
            pbVar1 = &game_state.cells[0].territory + uVar5 * 4;
            *pbVar1 = *pbVar1 & ~('\x01' << (sVar3 + 4U & 0x1f));
          }
          local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
        }
        PART(local_8,1,1) = PART(local_8,1,1) + '\x02';
        iVar6 = iVar6 + -1;
      } while (iVar6 != 0);
      return;
    }
  }
  return;
}
