#include "../original.h"

// 004f9180
/* First empty own or enemy vehicle away from home that no task is using */

T_object * find_vehicle_to_fetch(T_tribe *param_1)

{
  byte bVar1;
  byte bVar2;
  T_object *object;
  byte bVar3;
  char cVar4;
  int iVar5;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  struct __attribute__((packed)) { int local_8; int local_4; } frame_8;

  count_idle_boats_and_balloons(param_1,&frame_8.local_8,&frame_8.local_4);
  bVar1 = game_state.computer_attributes[param_1->index][0x26];
  bVar2 = game_state.computer_attributes[param_1->index][0x25];
  object = objects_active;
  while( true ) {
    if (object == (T_object *)0x0) {
      return (T_object *)0x0;
    }
    if (((object->class == 4) &&
        ((((frame_8.local_8 < (int)(uint)bVar1 && ((object->model == 3 || (object->model == 4)))) ||
          ((frame_8.local_4 < (int)(uint)bVar2 && ((object->model == 1 || (object->model == 2)))))) ||
         ((object->field_0x93 & 2) == 0)))) &&
       (((((iVar5 = vehicle_task(object), iVar5 == 0 && (object->field_0x9e == '\0')) &&
          (((int)param_1->index == (uint)(byte)object->field_0xa1 ||
           (bVar3 = is_ally(param_1,object->field_0xa1), CONCAT31(extraout_var,bVar3) == 0)))) &&
         ((((*(uint *)&object->field_0x92 & 1 << (param_1->index + 10U & 0x1f)) == 0 &&
           (cVar4 = vehicle_boardable(object), cVar4 != '\0')) &&
          (bVar3 = is_vehicle_at_home(param_1,object), CONCAT31(extraout_var_00,bVar3) == 0)))) &&
        (iVar5 = vehicle_not_being_fetched(param_1,object), iVar5 != 0)))) break;
    object = object->next;
  }
  return object;
}
