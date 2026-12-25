#include "../original.h"

// 00418ce0
/* Stop a tribe's people that are in a given state and return them to their default state */

uint32_t release_people_in_state(T_tribe *tribe,sbyte state)

{
  byte bVar1;
  T_person *object;

  object = tribe->people;
  if (object != (T_person *)0x0) {
    do {
      if (((uint)object->state == (int)state) &&
         (cancel_obstacle_steering((T_object *)object), (object->flags2 & 0x100000) == 0)) {
        object->previous_state = object->state;
        if (((byte)game_state.game_flags & 2) == 0) {
          bVar1 = object->model;
LAB_00418d44:
          bVar1 = person_types[bVar1].default_state;
        }
        else {
          bVar1 = object->model;
          if (bVar1 != 7) goto LAB_00418d44;
          bVar1 = 0x27;
        }
        empty_unit_function(object);
        object->state = bVar1;
        init_object_state((T_object *)object);
      }
      object = (T_person *)object->next_in_list;
    } while (object != (T_person *)0x0);
  }
  return;
}
