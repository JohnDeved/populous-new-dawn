#include "../original.h"

// 0050ecc0
/* Move one ground corner of a land bridge a step toward its goal height */

void move_bridge_corner(T_object *object,ushort cell,byte tribe,int turn,int goal)

{
  byte bVar1;
  short sVar2;
  uint uVar3;
  int iVar4;
  T_object *poVar5;
  uint uVar6;
  undefined2 local_a;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  local_a = cell & 0xfffe;
  frame_8.local_8.x = local_a;
  uVar3 = (cell & 0xfe) * 2 | cell & 0xfe00;
  bVar1 = (byte)(local_a >> 8);
  PART(local_a,1,1) = bVar1 & 0xfe;
  frame_8.local_8.x = frame_8.local_8.x << 8;
  frame_8.local_8.y = (ushort)PART(local_a,1,1) << 8;
  iVar4 = calc_point_height(frame_8.local_8.x,(bVar1 & 0xfffe) << 8);
  frame_8.local_8.height = (short)iVar4;
  poVar5 = create_object(7,3,tribe,&frame_8.local_8);
  if (poVar5 != (T_object *)0x0) {
    *(undefined2 *)&poVar5->field_0x6c = 2;
  }
  if (goal < 0x5a) {
    goal = 0x5a;
  }
  iVar4 = (int)(&game_state.cells[0].height)[uVar3 * 2];
  uVar6 = goal - iVar4;
  if (land_bridge_max_change < (int)((uVar6 ^ (int)uVar6 >> 0x1f) - ((int)uVar6 >> 0x1f))) {
    if ((int)uVar6 < 1) {
      goal = iVar4 - land_bridge_max_change;
    }
    else {
      goal = land_bridge_max_change + iVar4;
    }
  }
  if ((goal != iVar4) &&
     ((object->field_0x8e != '\0' || (1 < (&game_state.cells[0].height)[uVar3 * 2])))) {
    sVar2 = (short)((goal - iVar4) / (land_bridge_turns - turn)) +
            (&game_state.cells[0].height)[uVar3 * 2];
    (&game_state.cells[0].height)[uVar3 * 2] = sVar2;
    if (sVar2 < 0) {
      (&game_state.cells[0].height)[uVar3 * 2] = 0;
    }
    if (0x400 < (&game_state.cells[0].height)[uVar3 * 2]) {
      (&game_state.cells[0].height)[uVar3 * 2] = 0x400;
    }
    queue_terrain_update(cell,2,1);
    notify_terrain_objects(1,cell,2,0xffffffff);
  }
  return;
}
