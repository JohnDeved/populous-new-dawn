#include "tooltips.h"

SMALL int stone_head_in_cell(ushort cell)
{
  int id = (int16_t)game_state.cells[(cell >> 9) * 128 + (cell >> 1 & 127)].first_object;
  T_object *object;
  while ((object = object_by_id[id]) && !(object->class == 5 && object->model == 9)) id = object->cell_next;
  return object ? id : 0;
}

SMALL void show_name(T_object *object, short frames)
{
  uint8_t with_tribe;
  fixed_tooltip_place = object->id;
  fixed_tooltip_time = frames;
  fixed_tooltip_flags = 6;
  int text = tooltip_name(object, &with_tribe);
  if (!text) return;
  if (with_tribe == 1 && object->tribe != -1) write_tooltip_with_tribe(text, object->tribe);
  else write_tooltip(text);
}

SMALL void show_warning(int text, ushort place, int flags, short frames)
{
  fixed_tooltip_place = place;
  fixed_tooltip_time = frames;
  fixed_tooltip_flags = flags;
  tooltip_warns = 1;
  write_tooltip(text);
}

// 0044d7f0
/* Show a tooltip for a given time: 1 stone head, 2 building in a cell, 3 and 5 to 8 a warning at
   the Shaman, 4 and 10 at the ground under the pointer, 9 at a place that a script has set */
int show_fixed_tooltip(char kind, ushort cell, short frames)
{
  reset_tooltip();
  switch (kind) {
  case 1: {
    int head = stone_head_in_cell(cell);
    if (head) show_name(object_by_id[head], frames);
    break;
  }
  case 2: {
    T_cell *place = &game_state.cells[(cell >> 9) * 128 + (cell >> 1 & 127)];
    T_object *building = place->flags & 0x200 ? object_by_id[place->building & 0x3ff] : 0;
    if (building) show_name(building, frames);
    break;
  }
  case 3: case 5: case 6: case 7: case 8: {
    T_person *shaman = game_state.tribes[player_tribe].shaman;
    if (shaman) show_warning(kind == 3 ? 598 : kind == 8 ? 601 : 600, shaman->id, 4, frames);
    break;
  }
  case 4: case 10:
    show_warning(kind == 4 ? 597 : 609, *(uint32_t *)&target_point >> 8 & 0xfe | *(uint32_t *)&target_point >> 16 & 0xfe00,
                 8, frames);
    break;
  case 9:
    show_warning(603, DAT_0089bc26, 8, frames);
    play_sound(0, 0xe1, 1);
  }
  return 0;
}
