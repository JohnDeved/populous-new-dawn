#include "../original.h"

// 0050c5c0
/* Set one ground corner to sea level */

void sink_cell(T_object *object)

{
  ushort uVar1;
  undefined8 local_a;

  PART(local_a,0,4) = CONCAT31(((B3 *)((uint8_t *)&(local_a) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe;
  uVar1 = CONCAT11((char)(object->y >> 8),(undefined1)local_a);
  PART(local_a,0,4) = CONCAT22(PART(local_a,2,2),uVar1) & 0xfffffeff;
  (&game_state.cells[0].height)[((uVar1 & 0xfe) * 2 | uVar1 & 0xfe00) * 2] = 0;
  queue_terrain_update((uint)local_a,2,1);
  notify_terrain_objects(1,(uint)local_a,1,0xffffffff);
  PART(local_a,4,2) = (ushort)(uint)local_a;
  PART(local_a,6,2) = 0;
  PART(local_a,0,4) = CONCAT22((PART(local_a,4,2) & 0xfffe) << 8,PART(local_a,4,2)) & 0xfffffefe;
  PART(local_a,4,2) = PART(local_a,4,2) & 0xfe00;
  create_object(7,4,object->tribe,(T_position *)((int)&local_a + 2));
  remove_object(object);
  return;
}
