#include "../original.h"

// 0047f7b0
/* Multiply two matrices where 1.0 is 0x4000 */

void matrix3x3_mul(T_matrix3x3 *out,T_matrix3x3 *in_1,T_matrix3x3 *in_2)

{
  uint uVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;
  uint uVar8;
  uint uVar9;

  uVar2 = in_1->a1 * in_2->b0 + in_2->a0 * in_1->a0 + in_2->c0 * in_1->a2;
  out->a0 = uVar2;
  uVar3 = in_1->a1 * in_2->b1 + in_1->a0 * in_2->a1 + in_1->a2 * in_2->c1;
  out->a1 = uVar3;
  uVar4 = in_1->a2 * in_2->c2 + in_1->a0 * in_2->a2 + in_2->b2 * in_1->a1;
  out->a2 = uVar4;
  uVar5 = in_2->b0 * in_1->b1 + in_2->a0 * in_1->b0 + in_1->b2 * in_2->c0;
  out->b0 = uVar5;
  uVar6 = in_2->b1 * in_1->b1 + in_1->b2 * in_2->c1 + in_2->a1 * in_1->b0;
  out->b1 = uVar6;
  uVar9 = in_1->b2 * in_2->c2 + in_2->b2 * in_1->b1 + in_2->a2 * in_1->b0;
  out->b2 = uVar9;
  uVar7 = in_1->c1 * in_2->b0 + in_2->a0 * in_1->c0 + in_2->c0 * in_1->c2;
  out->c0 = uVar7;
  uVar8 = in_2->a1 * in_1->c0 + in_2->c1 * in_1->c2 + in_1->c1 * in_2->b1;
  out->c1 = uVar8;
  uVar1 = in_2->b2 * in_1->c1 + in_1->c0 * in_2->a2 + in_2->c2 * in_1->c2;
  out->c2 = uVar1;
  out->a0 = (int)uVar2 >> 0xe;
  out->b0 = (int)uVar5 >> 0xe;
  out->c0 = (int)uVar7 >> 0xe;
  out->a1 = (int)uVar3 >> 0xe;
  out->c1 = (int)uVar8 >> 0xe;
  out->b1 = (int)uVar6 >> 0xe;
  out->a2 = (int)uVar4 >> 0xe;
  out->b2 = (int)uVar9 >> 0xe;
  out->c2 = (int)uVar1 >> 0xe;
  return;
}
