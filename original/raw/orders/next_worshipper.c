#include "../original.h"

// 0043c600
/* Find the next standing person of a tribe on a stone head's worship places */

T_object * next_worshipper(T_object *head,int *index,sbyte tribe)

{
  undefined2 uVar1;
  undefined2 uVar3;
  T_object *poVar2;
  short sVar4;
  bool bVar5;
  ushort uVar6;
  ushort uVar7;
  undefined2 local_1e;
  ushort uStack_1a;
  short local_18;
  short local_16;
  int local_14;
  undefined4 *local_10;
  short sStack_a;

  uVar1 = head->x;
  uVar3 = head->y;
  local_14 = *index;
  if (local_14 < 0x32) {
    local_10 = (undefined4 *)((uint8_t *)&DAT_00974048 + local_14 * 4);
    do {
      sVar4 = (short)*local_10;
      sStack_a = (short)((uint)*local_10 >> 0x10);
      switch((short)((int)((int)(short)head->angle + ((int)(short)head->angle >> 0x1f & 0x1ffU)) >>
                    9)) {
      case 0:
        local_16 = sStack_a;
        local_18 = sVar4;
        break;
      case 1:
        local_16 = -sVar4;
        local_18 = sStack_a;
        break;
      case 2:
        local_16 = -sStack_a;
        local_18 = -sVar4;
        break;
      case 3:
        local_18 = -sStack_a;
        local_16 = sVar4;
      }
      bVar5 = false;
      uVar7 = (uVar1 & 0xfe00) + 0x100 + local_18;
      uVar6 = (uVar3 & 0xfe00) + 0x100 + local_16;
      local_1e = CONCAT11((char)(uVar6 >> 8),(char)(uVar7 >> 8));
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_1e & 0xfe) * 2 | local_1e & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((((poVar2->class == 1) && (poVar2->tribe == tribe)) && (poVar2->speed == 0)) &&
           ((poVar2->x == uVar7 && (poVar2->y == uVar6)))) {
          bVar5 = true;
          break;
        }
      }
      if (bVar5) {
        *index = local_14;
        return poVar2;
      }
      local_10 = local_10 + 1;
      local_14 = local_14 + 1;
    } while (local_10 < &DAT_00974110);
  }
  return (T_object *)0x0;
}
