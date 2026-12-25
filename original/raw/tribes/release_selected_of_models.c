#include "../original.h"

// 0041b180
/* Put people in a given state and of up to 3 models back to their default state */

void __cdecl
release_selected_of_models(T_tribe *tribe,char param_2,uint param_3,uint param_4,uint param_5)

{
  uint uVar1;
  byte bVar2;
  T_person *object;

  object = tribe->people;
  if (object != (T_person *)0x0) {
    do {
      if ((((uint)object->state == (int)param_2) &&
          (((uVar1 = (uint)object->model, uVar1 == param_3 || (uVar1 == param_4)) ||
           (uVar1 == param_5)))) &&
         (cancel_obstacle_steering((T_object *)object), (object->flags2 & 0x100000) == 0)) {
        object->previous_state = object->state;
        if (((byte)game_state.game_flags & 2) == 0) {
          bVar2 = object->model;
LAB_0041b1fd:
          bVar2 = person_types[bVar2].default_state;
        }
        else {
          bVar2 = object->model;
          if (bVar2 != 7) goto LAB_0041b1fd;
          bVar2 = 0x27;
        }
        empty_unit_function(object);
        object->state = bVar2;
        init_object_state((T_object *)object);
      }
      object = (T_person *)object->next_in_list;
    } while (object != (T_person *)0x0);
  }
  return;
}
