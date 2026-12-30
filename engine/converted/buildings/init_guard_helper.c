#include "../original.h"

// 005027e0
/* Helper object of order 11 (class 10 model 10): snap to the cell, radius 608 */

void init_guard_helper(T_person *person)

{
  ushort *pos;
  byte bVar1;
  ushort uVar2;
  T_creation_args *pcVar3;
  int iVar4;
  undefined2 local_2;

  if ((person->flags2 & 0x400) == 0) {
    pcVar3 = (T_creation_args *)0x0;
  }
  else {
    person->flags2 = person->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar3 = creation_args_top;
  }
  if (pcVar3 != (T_creation_args *)0x0) {
    person->target = (ushort)*(undefined4 *)pcVar3;
    *(undefined1 *)&person->assignment = 6;
    *(undefined1 *)((int)&person->assignment + 1) = 6;
  }
  pos = &person->x;
  local_2 = person->target & 0xfffe;
  uVar2 = local_2;
  bVar1 = (byte)(person->target >> 8);
  PART(local_2,1,1) = bVar1 & 0xfe;
  *pos = uVar2 << 8;
  person->y = (ushort)PART(local_2,1,1) << 8;
  iVar4 = calc_point_height(uVar2 << 8,(bVar1 & 0xfffe) << 8);
  person->height = (short)iVar4;
  *pos = *pos + 0x100;
  person->y = person->y + 0x100;
  insert_object_in_cell((T_object *)person,pos);
  *(byte *)&person->render_flags = (byte)person->render_flags | 0x10;
  person->link = 0x260;
  if ((person->flags2 & 0x100000) == 0) {
    empty_unit_function(person);
    person->state = 10;
    init_object_state((T_object *)person);
  }
  person->substate = 0;
  person->flags2 = person->flags2 | 0x40000000;
  return;
}
