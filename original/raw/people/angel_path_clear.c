#include "../original.h"

// 004db280
/* No blocked cell or other building between Angel and target */

undefined1 angel_path_clear(T_object *object,T_object *object2)

{
  uint uVar1;
  ushort uVar2;
  byte bVar3;
  byte bVar4;
  T_object *poVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  ushort uVar9;
  undefined2 local_1c;
  undefined2 local_1a;
  struct __attribute__((packed)) { T_path_node local_18; char gap_c[2]; T_path_node local_c; char tail[2]; } frame_18;

  uVar9 = 0;
  poVar5 = building_at_person(object2,'\0');
  if (poVar5 != (T_object *)0x0) {
    uVar9 = poVar5->id;
  }
  local_1c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  uVar2 = local_1c;
  local_1c = CONCAT11((char)(object2->y >> 8),(char)(object2->x >> 8)) & 0xfefe;
  PART(local_1a,0,1) = (byte)uVar2;
  frame_18.local_18.x = (int)(byte)local_1a;
  PART(local_1a,1,1) = (byte)(uVar2 >> 8);
  frame_18.local_18.y = (int)(char)PART(local_1a,1,1);
  frame_18.local_c.x = (int)(byte)local_1c;
  frame_18.local_c.y = (int)(char)PART(local_1c,1,1);
  initialize_path_line(&frame_18.local_18,&frame_18.local_c);
  while( true ) {
    if ((frame_18.local_c.x == frame_18.local_18.x) && (frame_18.local_c.y == frame_18.local_18.y)) {
      return 1;
    }
    iVar6 = next_line_direction();
    bVar3 = (char)frame_18.local_18.x + (char)path_directions[iVar6].x;
    bVar4 = (char)frame_18.local_18.y + (char)path_directions[iVar6].y;
    local_1a = CONCAT11(bVar4,bVar3);
    uVar7 = (local_1a & 0xfe) * 2 | local_1a & 0xfe00;
    uVar1 = (&game_state.cells[0].flags)[uVar7];
    if (((uVar1 & 0x80004) != 0) ||
       ((((uVar1 & 0x200) != 0 && (((&game_state.cells[0].building)[uVar7 * 2] & 0x3ff) != uVar9))
        || (iVar8 = (uint)bVar4 * 0x100 + (uint)bVar3,
           (*(byte *)(game_state.walk_map_pointer + (iVar8 >> 3)) & '\x01' << ((byte)iVar8 & 7)) ==
           0)))) break;
    frame_18.local_18.y = frame_18.local_18.y + path_directions[iVar6].y;
    frame_18.local_18.x = frame_18.local_18.x + path_directions[iVar6].x;
  }
  return 0;
}
