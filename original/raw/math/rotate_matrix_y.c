#include "../original.h"

// 0047f9b0
/* Rotate a matrix around the up axis (heading) */

void rotate_matrix_y(ushort angle,T_matrix3x3 *param_2)

{
  int iVar1;
  T_matrix3x3 *pmVar2;
  T_matrix3x3 *pmVar3;
  struct __attribute__((packed)) { T_matrix3x3 local_48; T_matrix3x3 local_24; } frame_48;

  pmVar2 = param_2;
  pmVar3 = &frame_48.local_24;
  for (iVar1 = 9; iVar1 != 0; iVar1 = iVar1 + -1) {
    pmVar3->a0 = pmVar2->a0;
    pmVar2 = (T_matrix3x3 *)&pmVar2->a1;
    pmVar3 = (T_matrix3x3 *)&pmVar3->a1;
  }
  iVar1 = (angle & 0x7ff) * 4;
  frame_48.local_48.a1 = 0;
  frame_48.local_48.b0 = 0;
  frame_48.local_48.a2 = *(int *)(maybe_sin + iVar1) >> 2;
  frame_48.local_48.a0 = *(int *)(maybe_cos + iVar1) >> 2;
  frame_48.local_48.b2 = 0;
  frame_48.local_48.c1 = 0;
  frame_48.local_48.c0 = -frame_48.local_48.a2;
  frame_48.local_48.b1 = 0x4000;
  frame_48.local_48.c2 = frame_48.local_48.a0;
  matrix3x3_mul(param_2,&frame_48.local_48,&frame_48.local_24);
  return;
}
