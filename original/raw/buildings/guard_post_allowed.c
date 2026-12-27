#include "../original.h"

// 004b98f0
/* Test whether a guard post may stand on a cell */

byte guard_post_allowed(uint param_1,undefined4 param_2,char param_3)

{
  T_object *poVar1;
  bool bVar2;
  byte bVar3;
  char cVar4;
  int iVar5;
  byte bStack_d;
  struct __attribute__((packed)) { ushort local_8; short sStack_6; undefined2 local_4; char tail[2]; } frame_8;

  bVar3 = (byte)(param_1 >> 8);
  frame_8.local_8 = ((ushort)param_1 & 0xfe) << 8;
  bStack_d = bVar3 & 0xfe;
  frame_8.sStack_6 = (ushort)bStack_d << 8;
  iVar5 = calc_point_height(frame_8.local_8,(bVar3 & 0xfffe) << 8);
  frame_8.local_4 = (undefined2)iVar5;
  cVar4 = standing_collision(&frame_8.local_8,'\0');
  if ((cVar4 == '\0') &&
     (((&game_state.cells[0].building)[((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 2] & 0x3ff) == 0)
     ) {
    poVar1 = object_by_id
             [(short)(&game_state.cells[0].first_object)
                     [((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 2]];
    bVar2 = true;
    while ((poVar1 != (T_object *)0x0 && (bVar2))) {
      if (guard_post_preview != poVar1) {
        if (poVar1->class == 5) {
          if (poVar1->model != 0x11) goto LAB_004b99f9;
        }
        else if (((poVar1->class == 10) && (param_3 == '\0')) && (poVar1->model == 0x10)) {
LAB_004b99f9:
          bVar2 = false;
        }
      }
      poVar1 = object_by_id[poVar1->cell_next];
    }
    return bVar2;
  }
  return false;
}
