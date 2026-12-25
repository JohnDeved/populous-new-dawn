#include "../original.h"

// 004e8900
/* Move a vehicle along its heading if the cell is free */

void coast_vehicle(T_object *param_1)

{
  short sVar1;
  char cVar2;
  int iVar3;
  T_position local_8;

  local_8.x = param_1->x;
  local_8.y = param_1->y;
  local_8.height = param_1->height;
  sVar1 = param_1->speed;
  if (sVar1 != 0) {
    iVar3 = (uint)(param_1->heading & 0x7ff) * 4;
    local_8.y = local_8.y + (short)((uint)(*(int *)(maybe_cos + iVar3) * (int)sVar1) >> 0x10);
    local_8.x = local_8.x + (short)((uint)(*(int *)(maybe_sin + iVar3) * (int)sVar1) >> 0x10);
  }
  if ((unit_type_array_vehicle[param_1->model].flags & 1) == 0) {
    cVar2 = boat_step_blocked();
  }
  else {
    cVar2 = balloon_step_blocked(param_1,&local_8);
  }
  if (cVar2 == '\0') {
    move_object(param_1,&local_8);
  }
  return;
}
