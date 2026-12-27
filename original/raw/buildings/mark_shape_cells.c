#include "../original.h"

// 0040baf0
/* Set or clear cell flag 0x100000 on every cell of a building shape */

void mark_shape_cells(int param_1,char param_2)

{
  uint *puVar1;
  ushort uVar2;
  undefined4 *puVar3;
  int iVar4;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; undefined4 local_320[200]; } frame_324;

  iVar4 = (int)objs0_mem[*(short *)(param_1 + 0x33)].shapes
               [(short)((int)((int)*(short *)(param_1 + 0x26) +
                             ((int)*(short *)(param_1 + 0x26) >> 0x1f & 0x1ffU)) >> 9)];
  uVar2 = CONCAT11((char)((ushort)*(undefined2 *)(param_1 + 0x7c) >> 8),
                   (char)((ushort)*(undefined2 *)(param_1 + 0x7a) >> 8)) & 0xfefe;
  local_326 = (char)uVar2;
  cStack_325 = (char)(uVar2 >> 8);
  shape_cells(iVar4,CONCAT22(frame_324.uStack_324,
                             CONCAT11(cStack_325 - shapes[iVar4].origin_y,
                                      local_326 - shapes[iVar4].origin_x)),frame_324.local_320,&frame_324.uStack_324);
  if (param_2 == '\x01') {
    iVar4 = 0;
    if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
      puVar3 = frame_324.local_320;
      do {
        puVar1 = (uint *)*puVar3;
        puVar3 = puVar3 + 2;
        iVar4 = iVar4 + 1;
        *puVar1 = *puVar1 | 0x100000;
      } while (iVar4 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
      return;
    }
  }
  else {
    iVar4 = 0;
    if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
      puVar3 = frame_324.local_320;
      do {
        puVar1 = (uint *)*puVar3;
        puVar3 = puVar3 + 2;
        iVar4 = iVar4 + 1;
        *puVar1 = *puVar1 & 0xffefffff;
      } while (iVar4 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
    }
  }
  return;
}
