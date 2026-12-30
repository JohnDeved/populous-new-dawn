#include "../original.h"

// 004ba130
/* Point just inside the door of a planned building. */

void building_plan_inside_point(T_building_plan *plan,short *point)

{
  byte bVar1;
  T_shape_entry *psVar2;
  ushort uVar3;
  undefined2 local_2;

  psVar2 = shapes;
  bVar1 = plan->shape;
  local_2 = plan->cell & 0xfffe;
  uVar3 = local_2;
  PART(local_2,1,1) = (byte)(local_2 >> 8) & 0xfe;
  *point = uVar3 * 0x100;
  point[1] = (ushort)PART(local_2,1,1) * 0x100;
  *point = psVar2[bVar1].inside_x * 0x40 + uVar3 * 0x100;
  point[1] = psVar2[bVar1].inside_y * 0x40 + (ushort)PART(local_2,1,1) * 0x100;
  return;
}
