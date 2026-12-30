#include "../original.h"

// 004f1bb0
/* Free cell around a point that is nearest to another cell */

undefined4 find_free_cell_towards(ushort *param_1,int param_2,undefined2 param_3)

{
  ushort uVar1;
  char cVar2;
  ushort uVar3;
  int iVar4;
  int iVar5;
  ushort uVar6;
  int iVar7;
  byte bStack_10;
  byte bStack_f;
  struct __attribute__((packed)) { ushort local_c; ushort uStack_a; undefined2 local_8; char gap_4[2]; int local_4; } frame_c;

  uVar1 = *param_1;
  uVar6 = 0xffff;
  frame_c.local_4 = 0x4277dc9;
  bStack_10 = (byte)uVar1;
  bStack_f = (byte)(uVar1 >> 8);
  bStack_10 = bStack_10 & 0xfe;
  bStack_f = bStack_f & 0xfe;
  frame_c.local_c = (bStack_10 + 1) * 0x100;
  frame_c.uStack_a = (bStack_f + 1) * 0x100;
  iVar7 = 0;
  iVar4 = calc_point_height(frame_c.local_c,frame_c.uStack_a);
  frame_c.local_8 = (undefined2)iVar4;
  iVar4 = (param_2 + -1) * param_2 * 4;
  if (0 < iVar4) {
    do {
      uVar3 = spiral_cell(CONCAT13(bStack_f,CONCAT12(bStack_10,uVar1)),iVar7,0);
      bStack_10 = (byte)uVar3;
      bStack_f = (byte)(uVar3 >> 8);
      frame_c.local_c = ((bStack_10 & 0xfe) + 1) * 0x100;
      frame_c.uStack_a = ((bStack_f & 0xfe) + 1) * 0x100;
      iVar5 = calc_point_height(frame_c.local_c,frame_c.uStack_a);
      frame_c.local_8 = (undefined2)iVar5;
      cVar2 = standing_collision(&frame_c.local_c,'\0');
      if ((cVar2 == '\0') &&
         (iVar5 = cell_distance_squared
                            (CONCAT13(bStack_f,CONCAT12(bStack_10,uVar3)) & 0xfefeffff,param_3),
         iVar5 < frame_c.local_4)) {
        uVar6 = uVar3;
        frame_c.local_4 = iVar5;
      }
      iVar4 = iVar4 + -1;
      iVar7 = iVar7 + 1;
    } while (iVar4 != 0);
  }
  if (uVar6 == 0xffffffff) {
    return 0;
  }
  *param_1 = uVar6;
  return 1;
}
