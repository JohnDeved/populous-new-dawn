#include "../original.h"

// 00421cb0
/* Test whether the straight line between two route points has no obstacle */

undefined1 path_segment_clear(T_path_node *from,T_path_node *to,byte in_vehicle)

{
  int iVar1;
  int iVar2;
  int iVar3;
  char cVar4;
  int direction;
  T_path_node local_18;
  int local_c;
  int local_8;
  undefined2 local_4;

  local_18.x = from->x;
  local_18.y = from->y;
  local_18.in_vehicle = from->in_vehicle;
  PART(local_18,9,1) = from->field_0x9;
  local_c = to->x;
  local_8 = to->y;
  local_4 = *(undefined2 *)&to->in_vehicle;
  DAT_006513d8 = in_vehicle;
  DAT_006513d7 = 0;
  DAT_0064f4a0 = 0;
  initialize_path_line(from,to);
  iVar3 = local_8;
  iVar2 = local_c;
  while( true ) {
    if ((iVar2 == local_18.x) && (iVar3 == local_18.y)) {
      return 1;
    }
    direction = DAT_006513c0;
    iVar1 = DAT_006513cc;
    if (DAT_006513c8 <= DAT_006513d0) {
      direction = DAT_006513c4;
      iVar1 = -DAT_006513c8;
    }
    DAT_006513d0 = DAT_006513d0 + iVar1;
    cVar4 = probe_path_step(&local_18,direction,&DAT_0064f4a0);
    if (cVar4 != '\0') break;
    local_18.x = local_18.x + path_directions[direction].x;
    local_18.y = local_18.y + path_directions[direction].y;
  }
  return 0;
}
