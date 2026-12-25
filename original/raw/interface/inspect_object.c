#include "../original.h"

// 0047b1d0
/* Open the info panel of a thing the player may see; for an enemy person that shows his colour send
   command 0x4e */

undefined1 inspect_object(T_object *object,uint param_2,char param_3)

{
  ushort uVar1;
  bool bVar2;
  uint uVar3;
  int iVar4;
  int iVar5;
  ushort *puVar6;
  undefined1 local_1;

  local_1 = 0;
  switch(object->class) {
  case 1:
    if (object->tribe != player_tribe) {
      iVar5 = (int)player_tribe;
      iVar4 = shown_tribe(object);
      if (iVar4 != iVar5) {
        return 0;
      }
      uVar1 = object->id;
      set_tribe_command(player_tribe,0x4e,0,(uint)uVar1);
      return 0;
    }
    local_1 = open_info_panel((T_building *)object,(ushort *)param_2);
    if (param_3 == '\0') {
      return local_1;
    }
    goto LAB_0047b3c1;
  default:
    goto sw_0047b1f7_caseD_2;
  case 4:
    bVar2 = true;
    iVar4 = 0;
    if (object->field_0x9e != '\0') {
      bVar2 = false;
      if (0 < unit_type_array_vehicle[object->model].seats) {
        puVar6 = (ushort *)&object->field_0x7a;
        do {
          if (bVar2) goto LAB_0047b31c;
          if ((object_by_id[*puVar6] != (T_object *)0x0) &&
             (object_by_id[*puVar6]->tribe == player_tribe)) {
            bVar2 = true;
          }
          puVar6 = puVar6 + 1;
          iVar4 = iVar4 + 1;
        } while (iVar4 < unit_type_array_vehicle[object->model].seats);
      }
    }
    if (!bVar2) {
      return 0;
    }
LAB_0047b31c:
    local_1 = open_info_panel((T_building *)object,(ushort *)param_2);
    break;
  case 5:
    if (object->model == 9) {
      iVar4 = vault_trigger(object);
      if (iVar4 == 0) {
        return 0;
      }
      if (*(int *)(iVar4 + 0x9a) < 1) {
        return 0;
      }
      local_1 = open_info_panel((T_building *)object,(ushort *)param_2);
    }
    else {
      if ((unit_type_array_scenery[object->model].flags & 4) == 0) {
        return 0;
      }
      local_1 = open_info_panel((T_building *)object,(ushort *)param_2);
    }
    break;
  case 10:
    if (object->model != 0x10) {
      return 0;
    }
    local_1 = open_info_panel((T_building *)object,(ushort *)param_2);
  }
  if (param_3 != '\0') {
LAB_0047b3c1:
    mark_inspected_place(0,object->id);
  }
sw_0047b1f7_caseD_2:
  return local_1;
}
