#include "../original.h"

// 004f3a70
/* Route from a person to a cell, 0 none */

int find_route_to_cell(T_object *object,ushort param_2)

{
  short sVar1;
  int iVar2;
  undefined2 local_a;
  char local_8;
  char local_7;
  undefined1 local_4;
  undefined1 local_3;

  local_4 = (undefined1)(object->x >> 8);
  local_3 = (undefined1)(object->y >> 8);
  local_a = param_2 & 0xfefe;
  local_8 = (char)local_a + '\x01';
  local_7 = PART(local_a,1,1) + '\x01';
  sVar1 = build_corrected_route((T_person *)object,(uint *)&local_4,(uint *)&local_8,0);
  iVar2 = (int)sVar1;
  if (iVar2 == 0) {
    object->flags4 = object->flags4 & 0xefffffff;
    iVar2 = 0;
  }
  return iVar2;
}
