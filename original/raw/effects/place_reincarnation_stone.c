#include "../original.h"

// 0050c690
/* Replace one of the tribe's 8 stones */

void place_reincarnation_stone(T_object *param_1)

{
  ushort *puVar1;
  T_object *poVar2;
  T_creation_args *pcVar3;
  int iVar4;
  T_object *poVar5;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar4 = 0;
  if ((param_1->flags2 & 0x400) == 0) {
    pcVar3 = (T_creation_args *)0x0;
  }
  else {
    param_1->flags2 = param_1->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar3 = creation_args_top;
  }
  if (pcVar3 != (T_creation_args *)0x0) {
    iVar4 = *(int *)pcVar3;
    frame_8.local_8.x = (ushort)*(undefined4 *)&pcVar3->field_0x4;
    frame_8.local_8.y = (ushort)pcVar3->unit_ptr;
  }
  poVar5 = (T_object *)0x0;
  puVar1 = (ushort *)(param_1->tribe * 0xc65 + 0x89dbd5 + iVar4 * 2);
  if (((*puVar1 != 0) && (poVar2 = object_by_id[*puVar1], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar5 = poVar2;
  }
  if (poVar5 != (T_object *)0x0) {
    *puVar1 = 0;
    create_object(7,9,poVar5->tribe,(T_position *)&poVar5->x);
    delete_object(poVar5);
  }
  poVar5 = create_object(5,0xc,param_1->tribe,&frame_8.local_8);
  if (poVar5 != (T_object *)0x0) {
    *puVar1 = poVar5->id;
    create_object(7,9,poVar5->tribe,(T_position *)&poVar5->x);
  }
  remove_object(param_1);
  return;
}
