#include "../original.h"

// 00478500
/* Give every fighter the attack order for the arena */

void start_arena_fight(T_object *object)

{
  T_tribe *tribe;
  T_person *person;
  int i;
  uint orders [4];
  struct {
    ushort cell;
    byte width;
    byte height;
  } area;

  for (i = 0; i < 4; i = i + 1) {
    orders[i] = allocate_person_order() & 0xffff;
    if (orders[i] == 0) {
      return;
    }
  }
  area.cell = CONCAT11(object->y >> 8,object->x >> 8) & 0xfefe;
  area.width = 0xe;
  area.height = 0xe;
  for (i = 0; i < 4; i = i + 1) {
    fill_order((short)orders[i],0xb,(uint *)&area,0);
  }
  tribe = game_state.tribes;
  for (i = 0; i < (int)(uint)game_state.tribe_count; i = i + 1) {
    if ((char)is_tribe_out(i) == '\0') {
      for (person = tribe->people; person != (T_person *)0x0;
          person = (T_person *)person->next_in_list) {
        if (person->model != 7) {
          person->flags2 = person->flags2 | 0x10;
          attach_person_order(person,(ushort)orders[i],'\0');
        }
      }
      play_sound(tribe->people,0x30,0);
    }
    tribe = tribe + 1;
  }
}
