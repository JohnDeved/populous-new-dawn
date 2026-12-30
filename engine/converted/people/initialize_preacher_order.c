#include "../original.h"

// 004deff0
/* Replace a person's orders by a sermon at his anchor or in the building he occupies. */

void initialize_preacher_order(T_person *person)

{
  ushort order_index;
  T_building *object;
  int iVar1;
  byte bVar2;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  bVar2 = 0x11;
  order_index = allocate_person_order();
  if (order_index == 0) {
    return;
  }
  PART(frame_8.local_8,0,2) = person->anchor_x;
  PART(frame_8.local_8,2,2) = person->anchor_y;
  if (((person->flags2 & 0x800000) != 0) &&
     (object = (T_building *)building_at_person((T_object *)person,'\x04'), object != (T_building *)0x0))
  {
    bVar2 = 0x1f;
    building_inside_point(object,(short *)&frame_8.local_8);
  }
  frame_8.local_4 = frame_8.local_8;
  fill_order(order_index,bVar2,&frame_8.local_4,0);
  iVar1 = person_task_2(person);
  if (iVar1 == 0) {
    person->flags3 = person->flags3 | 1;
  }
  clear_person_orders(person);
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
      goto LAB_004df0c4;
    }
  }
  bVar2 = person_types[bVar2].default_state;
LAB_004df0c4:
  empty_unit_function(person);
  person->state = bVar2;
  init_object_state((T_object *)person);
  return;
}
