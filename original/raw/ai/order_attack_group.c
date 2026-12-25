#include "../original.h"

// 004ce0a0
/* Attack orders by kind: fighters attack the area, Spies disguise first, Preachers preach, the
   Shaman walks */

void order_attack_group(T_tribe *tribe,uint param_2,ushort param_3,uint param_4,int param_5)

{
  char cVar1;
  ushort uVar2;
  T_person *object;
  byte bVar3;
  undefined3 extraout_var;
  int iVar4;
  undefined3 extraout_var_00;

  object = tribe->people;
  if (param_5 == 0) {
    for (; object != (T_person *)0x0; object = (T_person *)object->next_in_list) {
      bVar3 = is_person_in_task((T_building *)object,param_2);
      if ((CONCAT31(extraout_var_00,bVar3) != 0) && ((object->flags2 & 0x100000) == 0)) {
        object->previous_state = object->state;
        empty_unit_function(object);
        object->state = 0xe;
        init_object_state((T_object *)object);
      }
    }
  }
  else {
    for (; object != (T_person *)0x0; object = (T_person *)object->next_in_list) {
      bVar3 = is_person_in_task((T_building *)object,param_2);
      if (((CONCAT31(extraout_var,bVar3) != 0) && (iVar4 = is_reserved_driver(object), iVar4 == 0))
         && ((object->flags2 & 0x100000) == 0)) {
        object->previous_state = object->state;
        empty_unit_function(object);
        object->state = 0xe;
        init_object_state((T_object *)object);
      }
    }
  }
  uVar2 = *(ushort *)((int)&tribe->tasks[param_2 - 1].elapsed + 2);
  if ((uVar2 != 0xffff) &&
     ((cVar1 = tribe->tasks[param_2 - 1].field_0x2d, cVar1 == '\x03' || (cVar1 == '\x01')))) {
    stage_order(tribe,3,0,uVar2);
  }
  stage_order(tribe,0x13,0x808,param_3);
  commit_person_orders(tribe,2,3,6);
  release_selected_of_models(tribe,'\x0e',2,3,6);
  uVar2 = *(ushort *)((int)&tribe->tasks[param_2 - 1].elapsed + 2);
  if ((uVar2 != 0xffff) &&
     ((cVar1 = tribe->tasks[param_2 - 1].field_0x2d, cVar1 == '\x03' || (cVar1 == '\x01')))) {
    stage_order(tribe,3,0,uVar2);
  }
  stage_order(tribe,0x10,param_4,0);
  stage_order(tribe,0x13,0x808,param_3);
  commit_person_orders(tribe,5,0xffffffff,0xffffffff);
  release_selected_of_models(tribe,'\x0e',5,0xffffffff,0xffffffff);
  uVar2 = *(ushort *)((int)&tribe->tasks[param_2 - 1].elapsed + 2);
  if ((uVar2 != 0xffff) &&
     ((cVar1 = tribe->tasks[param_2 - 1].field_0x2d, cVar1 == '\x03' || (cVar1 == '\x01')))) {
    stage_order(tribe,3,0,uVar2);
  }
  stage_order(tribe,0x11,0,param_3);
  commit_person_orders(tribe,4,0xffffffff,0xffffffff);
  release_selected_of_models(tribe,'\x0e',4,0xffffffff,0xffffffff);
  uVar2 = *(ushort *)((int)&tribe->tasks[param_2 - 1].elapsed + 2);
  if ((uVar2 != 0xffff) &&
     ((cVar1 = tribe->tasks[param_2 - 1].field_0x2d, cVar1 == '\x03' || (cVar1 == '\x01')))) {
    stage_order(tribe,3,0,uVar2);
  }
  stage_order(tribe,3,0,param_3);
  commit_person_orders(tribe,7,0xffffffff,0xffffffff);
  release_selected_of_models(tribe,'\x0e',7,0xffffffff,0xffffffff);
  return;
}
