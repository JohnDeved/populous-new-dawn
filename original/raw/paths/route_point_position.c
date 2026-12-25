#include "../original.h"

// 004ea4c0
/* Cell centre of a numbered T_route point, or of the route's start when past the end */

bool route_point_position(int route,int step,ushort *pos)

{
  int iVar1;
  bool bVar2;
  byte local_2;
  byte bStack_1;

  bVar2 = (int)(uint)game_state.routes[route].point_count <= step;
  if (bVar2) {
    local_2 = game_state.routes[route].from_x;
    bStack_1 = game_state.routes[route].from_y;
  }
  else {
    iVar1 = route * 0x6d + 0x955c29 + step * 4;
    local_2 = *(byte *)(iVar1 + 0xc);
    bStack_1 = *(byte *)(iVar1 + 0xd);
  }
  bStack_1 = bStack_1 & 0xfe;
  *pos = ((local_2 & 0xfe) + 1) * 0x100;
  pos[1] = (bStack_1 + 1) * 0x100;
  return !bVar2;
}
