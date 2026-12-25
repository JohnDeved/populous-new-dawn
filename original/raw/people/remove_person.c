#include "../original.h"

// 004d4b50
/* Remove a person of any model: leave route, building slot and orders, lower the wild or tribe
   count, free the reservation. A ghost leaves a puff and a sound, an Angel its visible model, a
   Shaman clears the tribe's pointer */

uint32_t remove_person(T_person *person)

{
  short *psVar1;
  T_object *object;
  undefined2 local_2;

  release_route((T_object *)person);
  if ((person->flags2 & 0x800000) != 0) {
    local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    leave_building_slot(object_by_id
                        [(&game_state.cells[0].building)
                         [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff],(int)person);
  }
  if ((person_types[person->model].flags & 2) != 0) {
    clear_person_orders(person);
  }
  if (person->model == 1) {
    if (wild_people_count != 0) {
      wild_people_count = wild_people_count - 1;
    }
  }
  else {
    psVar1 = (short *)(person->tribe * 0xc65 + 0x89dbef + (uint)person->model * 2);
    *psVar1 = *psVar1 + -1;
    if ((person->flags4 & 0x800) != 0) {
      play_sound(person,0x22,0);
      object = create_object(7,0x20,person->tribe,(T_position *)&person->x);
      if (object != (T_object *)0x0) {
        if ((object->flags2 & 0x100000) == 0) {
          empty_unit_function(object);
          object->state = 0x24;
          init_object_state(object);
        }
        *(undefined2 *)&object->field_0x6c = 0xf;
        set_object_model(&object->sprite,0x2c,0x579);
        if (person->tribe == -1) {
          object->palette = 0;
        }
        else {
          object->palette = tribe_palette[person->tribe][3] - 2;
        }
      }
    }
    if (person->reservation_next != 0) {
      leave_queue(person,object_by_id[(short)person->target]);
    }
    if ((person->model == 8) && (person->work_target != 0)) {
      delete_object(object_by_id[person->work_target]);
    }
    if (person->model == 7) {
      game_state.tribes[person->tribe].shaman = (T_person *)0x0;
    }
  }
  remove_object((T_object *)person);
  return;
}
