#include "../original.h"

// 004513e0
/* Task group of a person for the Followers tab, from his vehicle, order, state and building */

int classify_follower_task(T_person *person)

{
  T_object *poVar1;
  char cVar2;
  ushort uVar3;
  uint uVar4;
  T_object *poVar5;
  int iVar6;
  undefined2 local_2;

  if (person->vehicle != 0) {
    if (person_state_types[person->state].hud_category == 1) {
      return 1;
    }
    return 5;
  }
  uVar4 = (uint)person->state;
  if (uVar4 == 10) {
    iVar6 = (int)order_types[person->order_state].task_group;
  }
  else {
    if ((uVar4 == 0x15) && ((person->flags2 & 0x800000) != 0)) {
      local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      poVar5 = (T_object *)0x0;
      uVar3 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff
      ;
      if ((uVar3 != 0) &&
         ((poVar1 = object_by_id[uVar3], (poVar1->flags2 & 1) == 0 && (poVar1->class != 0)))) {
        poVar5 = poVar1;
      }
      if (poVar5 != (T_object *)0x0) {
        iVar6 = (int)(char)unit_type_array_building[poVar5->model].field_0x32;
        goto LAB_0045149e;
      }
    }
    iVar6 = (int)(char)person_state_types[uVar4].hud_category;
  }
LAB_0045149e:
  if ((((person->model == 4) && (cVar2 = has_sermon_order(person), cVar2 != '\0')) &&
      ((person->assignment & 0x40) == 0)) && ((person->flags2 & 0x800000) == 0)) {
    return 2;
  }
  return iVar6;
}
