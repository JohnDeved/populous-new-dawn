#include "../original.h"

// 004f3a20
/* Plan a route to a cell; 0 and no failed-route flag when there is none */

undefined4 can_walk_to(T_object *object,ushort *cell)

{
  short sVar1;
  struct __attribute__((packed)) { undefined1 local_4; undefined1 local_3; char tail[2]; } frame_4;

  frame_4.local_4 = (undefined1)(object->x >> 8);
  frame_4.local_3 = (undefined1)(object->y >> 8);
  sVar1 = build_corrected_route((T_person *)object,(uint *)&frame_4.local_4,(uint *)cell,0);
  if (sVar1 != 0) {
    return 1;
  }
  object->flags4 = object->flags4 & 0xefffffff;
  return 0;
}
