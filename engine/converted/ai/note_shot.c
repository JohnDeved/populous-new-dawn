#include "../original.h"

// 004f1d00
/* A Firewarrior shot hit a computer person: remember the cells of victim and shot, so that
   Firewarriors are posted there */

void note_shot(T_tribe *tribe,T_object *object,T_object *object2)

{
  ushort local_2;

  if ((object->class == 1) && (object->model == 7)) {
    tribe->computer_flags = tribe->computer_flags | 0x1000;
  }
  if (((tribe->computer_flags & 0x80000) == 0) &&
     (local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe,
     (1 << (tribe->index + 4U & 0x1f) &
     (uint)(&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0)) {
    tribe->computer_flags = tribe->computer_flags | 0x80000;
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    tribe->shot_victim_cell = local_2;
    local_2 = CONCAT11((char)(object2->y >> 8),(char)(object2->x >> 8)) & 0xfefe;
    tribe->shot_cell = local_2;
  }
  return;
}
