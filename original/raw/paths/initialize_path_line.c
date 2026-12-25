#include "../original.h"

// 00421f30
/* Set up the directions and error term of a straight walk on the path grid */

void initialize_path_line(T_path_node *from,T_path_node *to)

{
  int iVar1;
  int iVar2;

  iVar1 = to->x - from->x;
  iVar2 = to->y - from->y;
  DAT_006513c8 = iVar1;
  if (iVar1 < 0) {
    DAT_006513c8 = -iVar1;
  }
  DAT_006513cc = iVar2;
  if (iVar2 < 0) {
    DAT_006513cc = -iVar2;
  }
  DAT_006513d4 = DAT_006513cc < DAT_006513c8;
  DAT_006513c0 = 1;
  if (iVar1 < 1) {
    DAT_006513c0 = 3;
  }
  DAT_006513c4 = 0;
  if (iVar2 < 1) {
    DAT_006513c4 = 2;
  }
  if (from->x == to->x) {
    DAT_006513c0 = DAT_006513c4;
  }
  if (from->y == to->y) {
    DAT_006513c4 = DAT_006513c0;
  }
  DAT_006513d0 = DAT_006513cc / 2 + DAT_006513c8 / 2;
  return;
}
