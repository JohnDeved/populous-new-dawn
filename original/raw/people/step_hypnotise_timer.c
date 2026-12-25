#include "../original.h"

// 004d92b0
/* Count Hypnotise down every 8 turns and give the person back to the real tribe */

void step_hypnotise_timer(T_building *building)

{
  byte bVar1;
  T_person *person;
  ushort local_6;
  struct __attribute__((packed)) { short local_4; ushort local_2; } place_4;

  if ((building->flags4 & 0x4000) != 0) {
    if (game_state.tribes[building->entering].defeat_timer != 0) {
      building->queue_from = 0;
      building->flags4 = building->flags4 & 0xffffbfff;
      return;
    }
    if (((building->counter & 7) == 0) &&
       (bVar1 = building->queue_from - 1, building->queue_from = bVar1, bVar1 == 0)) {
      *(int *)creation_args_top = (int)(short)building->x;
      *(int *)&creation_args_top->field_0x4 = (int)(short)building->y;
      creation_args_top->unit_ptr = (T_object *)(int)(short)building->heading;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      person = (T_person *)
               create_object(1,building->model,building->entering,(T_position *)&building->x);
      if (game_state.tribes[person->tribe].player_type == 1) {
        place_4.local_2 = computer_base_cell(game_state.tribes + person->tribe);
        local_6 = place_4.local_2 & 0xfffe;
        place_4.local_4 = local_6 << 8;
        place_4.local_2 = place_4.local_2 & 0xfe00;
        order_walk_to(person,(uint *)&place_4.local_4);
      }
      if (person != (T_person *)0x0) {
        person->life = building->roll;
        person->max_life = building->tilt;
        person->cargo = *(short *)&building->stage;
        delete_object(building);
        return;
      }
      building->queue_from = 1;
    }
  }
  return;
}
