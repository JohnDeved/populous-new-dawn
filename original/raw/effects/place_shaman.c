#include "../original.h"

// 00514240
/* Create a Shaman in the cell for the next free tribe, at most four tribes */

void place_shaman(T_object *object)

{
  byte bVar1;
  byte bVar2;
  int iVar3;
  T_person *ppVar4;
  byte bStack_9;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar1 = (byte)(object->x >> 8);
  bVar2 = (byte)(object->y >> 8);
  bStack_9 = bVar2 & 0xfe;
  PART(frame_8.local_8.x,1,1) = bVar1 & 0xfe;
  PART(frame_8.local_8.x,0,1) = 0;
  frame_8.local_8.y = (ushort)bStack_9 << 8;
  iVar3 = calc_point_height((bVar1 & 0xfe) << 8,(bVar2 & 0xfffe) << 8);
  frame_8.local_8.height = (short)iVar3;
  if (level_header.tribe_count < 4) {
    ppVar4 = (T_person *)create_object(1,7,object->tribe,&frame_8.local_8);
    if (ppVar4 != (T_person *)0x0) {
      iVar3 = calc_point_height(ppVar4->x,ppVar4->y);
      ppVar4->height = (short)iVar3;
      ppVar4->flags4 = ppVar4->flags4 & 0xfffffbff;
      ppVar4->tribe = level_header.tribe_count;
      game_state.tribes[level_header.tribe_count].shaman = ppVar4;
    }
    level_header.tribe_count = level_header.tribe_count + 1;
  }
  remove_object(object);
  return;
}
