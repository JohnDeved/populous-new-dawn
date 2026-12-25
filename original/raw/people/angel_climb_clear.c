#include "../original.h"

// 004db420
/* No blocked or building cell for 2560 units along an angle */

undefined1 angel_climb_clear(T_object *object,ushort param_2)

{
  uint *puVar1;
  ushort uVar2;
  byte bVar3;
  byte bVar4;
  int iVar5;
  int iVar6;
  undefined2 local_24;
  undefined2 local_22;
  struct __attribute__((packed)) { T_path_node local_20; char gap_14[2]; T_position local_14; char gap_c[2]; T_path_node local_c; char tail[2]; } frame_20;

  frame_20.local_14.height = object->height;
  frame_20.local_14.x = object->x;
  frame_20.local_14.y = object->y;
  move_by_angle(&frame_20.local_14,param_2,0xa00);
  local_24 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  uVar2 = local_24;
  local_24 = CONCAT11(PART(frame_20.local_14.y,1,1),PART(frame_20.local_14.x,1,1)) & 0xfefe;
  PART(local_22,0,1) = (byte)uVar2;
  frame_20.local_20.x = (int)(byte)local_22;
  PART(local_22,1,1) = (byte)(uVar2 >> 8);
  frame_20.local_20.y = (int)(byte)PART(local_22,1,1);
  frame_20.local_c.x = (int)(byte)local_24;
  frame_20.local_c.y = (int)(byte)PART(local_24,1,1);
  initialize_path_line(&frame_20.local_20,&frame_20.local_c);
  while( true ) {
    if ((frame_20.local_c.x == frame_20.local_20.x) && (frame_20.local_c.y == frame_20.local_20.y)) {
      return 1;
    }
    iVar5 = next_line_direction();
    bVar3 = (char)path_directions[iVar5].x + (char)frame_20.local_20.x;
    bVar4 = (char)path_directions[iVar5].y + (char)frame_20.local_20.y;
    local_22 = CONCAT11(bVar4,bVar3);
    puVar1 = &game_state.cells[0].flags + ((local_22 & 0xfe) * 2 | local_22 & 0xfe00);
    if ((*puVar1 & 0x206) != 0) {
      return 0;
    }
    iVar6 = (uint)bVar3 + (uint)bVar4 * 0x100;
    if ((*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) & '\x01' << ((byte)iVar6 & 7)) == 0)
    break;
    iVar6 = vehicle_in_cell(puVar1);
    if (iVar6 != 0) {
      return 0;
    }
    frame_20.local_20.x = frame_20.local_20.x + path_directions[iVar5].x;
    frame_20.local_20.y = frame_20.local_20.y + path_directions[iVar5].y;
  }
  return 0;
}
