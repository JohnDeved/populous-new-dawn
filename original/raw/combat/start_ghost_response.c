#include "../original.h"

// 0051e6f0
/* A ghost reacts to ghosts and Shamans nearby with an automatic attack order */

char start_ghost_response(T_object *object)

{
  int range = engagement_range((T_person *)object);
  if (range == 0) {
    return 0;
  }
  range = (range / 2) * 2;
  ushort cell = CONCAT11(object->y >> 8, object->x >> 8) & 0xfefe;
  char found = detect_ghost_threat(object, cell, range, range);
  if (found) {
    ushort order = allocate_person_order();
    if (order != 0) {
      struct { ushort cell; byte width, depth; } target = {cell, range, range};
      fill_order(order, 0x15, (uint *)&target, 0x20);
      object->flags2 |= 0x10;
      attach_person_order((T_person *)object, order, -1);
      share_combat_order((T_person *)object, order);
    }
  }
  return found;
}
