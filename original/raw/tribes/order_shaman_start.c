#include "../original.h"

// 00419880
/* Give a Shaman her start order (18); inside the Prison make her a captive instead */

void order_shaman_start(T_tribe *tribe)

{
  T_person *person;
  ushort order_index;
  T_object *poVar1;
  byte bVar2;
  ushort local_4;
  ushort local_2;

  person = tribe->shaman;
  if ((person == (T_person *)0x0) || (order_index = allocate_person_order(), order_index == 0)) {
    return;
  }
  clear_person_orders(person);
  poVar1 = building_at_person((T_object *)person,'\x13');
  if (poVar1 != (T_object *)0x0) {
    if ((person->flags2 & 0x100000) == 0) {
      person->previous_state = person->state;
      empty_unit_function(person);
      person->state = 0x2a;
      init_object_state((T_object *)person);
    }
    tribe->flags = tribe->flags | 0x10000;
    mark_reincarnation_site(&tribe->start_x,0xffffffff,0);
    return;
  }
  local_4 = tribe->start_x;
  local_2 = tribe->start_y;
  fill_order(order_index,0x12,(uint *)&local_4,0x20);
  attach_person_order(person,order_index,'\0');
  cancel_obstacle_steering((T_object *)person);
  if ((person->flags2 & 0x100000) != 0) {
    return;
  }
  person->previous_state = person->state;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar2 = person->model;
  }
  else {
    bVar2 = person->model;
    if (bVar2 == 7) {
      bVar2 = 0x27;
      goto LAB_00419945;
    }
  }
  bVar2 = person_types[bVar2].default_state;
LAB_00419945:
  empty_unit_function(person);
  person->state = bVar2;
  init_object_state((T_object *)person);
  return;
}
