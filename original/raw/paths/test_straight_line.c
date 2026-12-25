#include "../original.h"

// 00421da0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Walk a straight line on the path grid and return the first obstacle code */

char test_straight_line(undefined4 param_1,ushort param_2,undefined2 param_3)

{
  int iVar1;
  char cVar2;
  uint uVar3;
  int direction;
  undefined2 local_1a;
  struct __attribute__((packed)) { T_path_node local_18; char gap_c[2]; T_path_node local_c; char tail[2]; } frame_18;

  frame_18.local_c.x = (int)param_2;
  frame_18.local_18.x = frame_18.local_c.x & 0xfe;
  PART(frame_18.local_c.x,1,1) = (byte)(param_2 >> 8);
  frame_18.local_18.y = PART(frame_18.local_c.x,1,1) & 0xfffffffe;
  frame_18.local_c.x = (byte)param_3 & 0xfffffffe;
  PART(game_state,755280,4) = param_1;
  PART(game_state,755258,2) = SUB42(steep_walk_limit,0);
  PART(local_1a,1,1) = (byte)((ushort)param_3 >> 8);
  frame_18.local_c.y = PART(local_1a,1,1) & 0xfffffffe;
  PART(game_state,755278,1) = 0;
  local_1a = CONCAT11((undefined1)frame_18.local_18.y,(undefined1)frame_18.local_18.x);
  uVar3 = (local_1a & 0xfe) * 2 | local_1a & 0xfe00;
  if (((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind & 1) == 0) &&
     ((*(uint32_t *)&DAT_0064f4a4) = boat_in_cell(uVar3 * 4 + 0x8a03e4), (*(uint32_t *)&DAT_0064f4a4) != 0)) {
    frame_18.local_18.in_vehicle = 1;
  }
  else {
    (*(uint32_t *)&DAT_0064f4a4) = 0;
    frame_18.local_18.in_vehicle = 0;
  }
  DAT_006513d8 = frame_18.local_18.in_vehicle;
  DAT_006513d7 = 0;
  DAT_0064f4a0 = 0;
  initialize_path_line(&frame_18.local_18,&frame_18.local_c);
  while( true ) {
    if ((frame_18.local_c.x == frame_18.local_18.x) && (frame_18.local_c.y == frame_18.local_18.y)) {
      return '\0';
    }
    direction = DAT_006513c0;
    iVar1 = DAT_006513cc;
    if (DAT_006513c8 <= DAT_006513d0) {
      direction = DAT_006513c4;
      iVar1 = -DAT_006513c8;
    }
    DAT_006513d0 = DAT_006513d0 + iVar1;
    cVar2 = probe_path_step(&frame_18.local_18,direction,&DAT_0064f4a0);
    if (cVar2 != '\0') break;
    frame_18.local_18.x = frame_18.local_18.x + path_directions[direction].x;
    frame_18.local_18.y = frame_18.local_18.y + path_directions[direction].y;
  }
  return cVar2;
}
