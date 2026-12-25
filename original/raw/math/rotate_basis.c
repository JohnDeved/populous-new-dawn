#include "../original.h"

// 0047fab0
/* Rotate a matrix around one of its own axes */

void rotate_basis(T_matrix3x3 *param_1,ushort angle,char axis)

{
  uint *puVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  uint uVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  int iVar9;
  uint uVar10;
  uint local_44;
  uint local_40;
  struct __attribute__((packed)) { uint local_3c; uint local_38; uint local_34; uint local_30; uint local_2c; uint local_28; T_matrix3x3 local_24; } frame_3c;

  if (axis == '\x01') {
    local_44 = 1;
    local_40 = 2;
    PART(frame_3c.local_24.a0,0,1) = 0;
  }
  else if (axis == '\x02') {
    local_44 = 0;
    local_40 = 2;
    PART(frame_3c.local_24.a0,0,1) = 1;
  }
  else if (axis == '\x03') {
    local_44 = 0;
    local_40 = 1;
    PART(frame_3c.local_24.a0,0,1) = 2;
  }
  iVar2 = (angle & 0x7ff) * 4;
  iVar3 = *(int *)(maybe_sin + iVar2) >> 2;
  iVar8 = *(int *)(maybe_cos + iVar2) >> 2;
  uVar5 = (&param_1->a1)[(uint)(byte)frame_3c.local_24.a0 * 3];
  uVar7 = (&param_1->a0)[(uint)(byte)frame_3c.local_24.a0 * 3];
  uVar10 = (&param_1->a0 + (uint)(byte)frame_3c.local_24.a0 * 3)[2];
  iVar6 = (int)(uVar7 * uVar7) >> 0xe;
  iVar2 = (int)(uVar5 * uVar5) >> 0xe;
  iVar4 = (int)(uVar10 * uVar10) >> 0xe;
  frame_3c.local_24.a0 = ((0x4000 - iVar6) * iVar8 >> 0xe) + iVar6;
  frame_3c.local_24.b1 = ((0x4000 - iVar2) * iVar8 >> 0xe) + iVar2;
  frame_3c.local_24.c2 = ((0x4000 - iVar4) * iVar8 >> 0xe) + iVar4;
  iVar8 = 0x4000 - iVar8;
  frame_3c.local_3c = ((int)(uVar5 * uVar7) >> 0xe) * iVar8 >> 0xe;
  iVar9 = (int)(iVar3 * uVar10) >> 0xe;
  iVar6 = ((int)(uVar7 * uVar10) >> 0xe) * iVar8 >> 0xe;
  iVar2 = (int)(uVar5 * iVar3) >> 0xe;
  iVar4 = ((int)(uVar5 * uVar10) >> 0xe) * iVar8 >> 0xe;
  iVar3 = (int)(uVar7 * iVar3) >> 0xe;
  frame_3c.local_24.a1 = frame_3c.local_3c - iVar9;
  frame_3c.local_24.a2 = iVar6 + iVar2;
  frame_3c.local_24.c0 = iVar6 - iVar2;
  frame_3c.local_24.c1 = iVar4 + iVar3;
  frame_3c.local_24.b2 = iVar4 - iVar3;
  frame_3c.local_24.b0 = iVar9 + frame_3c.local_3c;
  puVar1 = &param_1->a0 + (local_44 & 0xff) * 3;
  frame_3c.local_30 = *puVar1;
  frame_3c.local_2c = puVar1[1];
  frame_3c.local_28 = puVar1[2];
  mul_matrix_vector((int *)&frame_3c.local_3c,&frame_3c.local_24,(int *)&frame_3c.local_30);
  *puVar1 = (int)frame_3c.local_3c >> 0xe;
  puVar1[1] = (int)frame_3c.local_38 >> 0xe;
  puVar1[2] = (int)frame_3c.local_34 >> 0xe;
  frame_3c.local_28 = (&param_1->a2)[(local_40 & 0xff) * 3];
  puVar1 = &param_1->a0 + (local_40 & 0xff) * 3;
  frame_3c.local_30 = *puVar1;
  frame_3c.local_2c = puVar1[1];
  mul_matrix_vector((int *)&frame_3c.local_3c,&frame_3c.local_24,(int *)&frame_3c.local_30);
  *puVar1 = (int)frame_3c.local_3c >> 0xe;
  puVar1[1] = (int)frame_3c.local_38 >> 0xe;
  puVar1[2] = (int)frame_3c.local_34 >> 0xe;
  uVar5 = param_1->c0;
  uVar7 = param_1->c1;
  uVar10 = param_1->c2;
  iVar2 = isqrt(uVar10 * uVar10 + uVar7 * uVar7 + uVar5 * uVar5);
  frame_3c.local_3c = (int)(uVar5 << 0xe) / iVar2;
  param_1->c0 = frame_3c.local_3c;
  frame_3c.local_38 = (int)(uVar7 << 0xe) / iVar2;
  param_1->c1 = frame_3c.local_38;
  frame_3c.local_34 = (int)(uVar10 << 0xe) / iVar2;
  param_1->c2 = frame_3c.local_34;
  frame_3c.local_30 = param_1->a2 * frame_3c.local_38 - param_1->a1 * frame_3c.local_34;
  frame_3c.local_2c = param_1->a0 * frame_3c.local_34 - param_1->a2 * frame_3c.local_3c;
  frame_3c.local_28 = param_1->a1 * frame_3c.local_3c - param_1->a0 * frame_3c.local_38;
  uVar5 = (int)frame_3c.local_30 >> 0xe;
  param_1->b0 = uVar5;
  uVar7 = (int)frame_3c.local_2c >> 0xe;
  param_1->b1 = uVar7;
  uVar10 = (int)frame_3c.local_28 >> 0xe;
  param_1->b2 = uVar10;
  iVar2 = isqrt(uVar7 * uVar7 + uVar5 * uVar5 + uVar10 * uVar10);
  uVar5 = (int)(uVar5 << 0xe) / iVar2;
  param_1->b0 = uVar5;
  uVar7 = (int)(uVar7 << 0xe) / iVar2;
  param_1->b1 = uVar7;
  uVar10 = (int)(uVar10 << 0xe) / iVar2;
  frame_3c.local_3c = param_1->c0;
  frame_3c.local_38 = param_1->c1;
  frame_3c.local_34 = param_1->c2;
  param_1->b2 = uVar10;
  frame_3c.local_30 = frame_3c.local_34 * uVar7 - frame_3c.local_38 * uVar10;
  frame_3c.local_2c = frame_3c.local_3c * uVar10 - frame_3c.local_34 * uVar5;
  frame_3c.local_28 = frame_3c.local_38 * uVar5 - frame_3c.local_3c * uVar7;
  uVar5 = (int)frame_3c.local_30 >> 0xe;
  param_1->a0 = uVar5;
  uVar10 = (int)frame_3c.local_2c >> 0xe;
  param_1->a1 = uVar10;
  uVar7 = (int)frame_3c.local_28 >> 0xe;
  param_1->a2 = uVar7;
  iVar2 = isqrt(uVar7 * uVar7 + uVar10 * uVar10 + uVar5 * uVar5);
  param_1->a0 = (int)(uVar5 << 0xe) / iVar2;
  param_1->a1 = (int)(uVar10 << 0xe) / iVar2;
  param_1->a2 = (int)(uVar7 << 0xe) / iVar2;
  return;
}
