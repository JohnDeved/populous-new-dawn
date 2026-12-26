#include "../original.h"

// 005092e0
/* Whether a school of the local player trains or its people pray at a Vault or Head */

byte is_activity_panel_wanted(T_building *building)

{
  byte bVar1;
  uint in_EAX;
  uint uVar2;
  int3 iVar3;
  T_object *poVar4;
  undefined2 local_2;

  uVar2 = in_EAX & 0xffffff00;
  bVar1 = building->class;
  iVar3 = (int3)(player_tribe >> 7);
  if (bVar1 == 2) {
    if (building->model == 0x12) {
      local_2 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
      for (poVar4 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
          poVar4 != (T_object *)0x0; poVar4 = object_by_id[poVar4->cell_next]) {
        if ((poVar4->class == 6) && (poVar4->model == 6)) goto LAB_00509395;
      }
      poVar4 = (T_object *)0x0;
LAB_00509395:
      if (poVar4 != (T_object *)0x0) {
        return CONCAT31(iVar3,(&poVar4->field_0x86)[player_tribe * 2]);
      }
    }
    else if (building->tribe == player_tribe) {
      return CONCAT31((int3)(CONCAT22((short)(in_EAX >> 0x10),building->building_flags) >> 8),
                      (char)building->building_flags) & 0xffffff80;
    }
  }
  else if (bVar1 == 5) {
    local_2 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
    for (poVar4 = object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]]; poVar4 != (T_object *)0x0;
        poVar4 = object_by_id[poVar4->cell_next]) {
      if ((poVar4->class == 6) && (poVar4->model == 6)) goto LAB_00509413;
    }
    poVar4 = (T_object *)0x0;
LAB_00509413:
    if (poVar4 != (T_object *)0x0) {
      return CONCAT31(iVar3,(&poVar4->field_0x86)[player_tribe * 2]);
    }
  }
  else {
    if (bVar1 != 6) {
      return uVar2;
    }
    uVar2 = CONCAT31(iVar3,(char)building->occupants[player_tribe]);
  }
  return uVar2;
}
