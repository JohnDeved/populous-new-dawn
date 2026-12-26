#include "../original.h"

// 004f6c20
/* Mark territory around all buildings of a tribe, once every 128 turns per tribe */

void refresh_building_territory(T_tribe *tribe)

{
  int iVar1;
  T_building *pbVar2;
  byte *pbVar3;

  if ((tribe->index * 8 + game_state.turn + 0x11 & 0x7f) == 0) {
    if (cell_mark_value == 0xfe) {
      cell_mark_value = 0xff;
    }
    cell_mark_value = cell_mark_value + 1;
    if (cell_mark_value == 0) {
      pbVar3 = cell_marks;
      for (iVar1 = 0x1000; iVar1 != 0; iVar1 = iVar1 + -1) {
        pbVar3[0] = 0;
        pbVar3[1] = 0;
        pbVar3[2] = 0;
        pbVar3[3] = 0;
        pbVar3 = pbVar3 + 4;
      }
      cell_mark_value = 1;
    }
    if (tribe->player_type == 1) {
      for (pbVar2 = tribe->buildings; pbVar2 != (T_building *)0x0;
          pbVar2 = (T_building *)pbVar2->next_in_list) {
        set_territory((T_object *)pbVar2,(uint)tribe->defense_radius,0);
      }
    }
    else {
      pbVar2 = tribe->buildings;
      if (pbVar2 != (T_building *)0x0) {
        do {
          set_territory((T_object *)pbVar2,0xb,0);
          pbVar2 = (T_building *)pbVar2->next_in_list;
        } while (pbVar2 != (T_building *)0x0);
        return;
      }
    }
  }
  return;
}
