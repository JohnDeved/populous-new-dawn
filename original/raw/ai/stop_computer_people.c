#include "../original.h"

// 00461ec0
/* Put all people of computer tribes back in their default state when the level flag is set */

void stop_computer_people(void)

{
  T_person *person;
  byte bVar1;
  int iVar2;
  byte local_1;

  if ((PART(level_flags_2,2,1) & 0x10) != 0) {
    local_1 = 0;
    iVar2 = 0x89d1c8;
    if (game_state.tribes_in_level != 0) {
      do {
        if (*(char *)(iVar2 + 0xc1f) == '\x01') {
          for (person = *(T_person **)(iVar2 + 0x881); person != (T_person *)0x0;
              person = (T_person *)person->next_in_list) {
            clear_person_orders(person);
            cancel_obstacle_steering((T_object *)person);
            if ((person->flags2 & 0x100000) == 0) {
              person->previous_state = person->state;
              if (((byte)game_state.game_flags & 2) == 0) {
                bVar1 = person->model;
LAB_00461f4b:
                bVar1 = person_types[bVar1].default_state;
              }
              else {
                bVar1 = person->model;
                if (bVar1 != 7) goto LAB_00461f4b;
                bVar1 = 0x27;
              }
              empty_unit_function(person);
              person->state = bVar1;
              init_object_state((T_object *)person);
            }
          }
        }
        iVar2 = iVar2 + 0xc65;
        local_1 = local_1 + 1;
      } while (local_1 < game_state.tribes_in_level);
    }
  }
  return;
}
