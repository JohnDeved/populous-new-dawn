#include "../original.h"

// 00444270
/* WARNING: Removing unreachable block (ram,0x004442a8) */
/* WARNING: Removing unreachable block (ram,0x004442b2) */
/* Find the map-aligned rectangle around a turned selection box */

void selection_box_bounds(T_line_wide *line_in,T_line_wide *line_out,ushort angle)

{
  short sVar1;
  short sVar2;
  bool bVar3;
  ushort uVar4;
  int iVar5;
  int iVar6;
  ushort uVar7;
  short sVar8;
  uint uVar9;
  uint uVar10;
  ushort uVar11;
  short sVar12;

  iVar5 = (int)((int)(short)angle + ((int)(short)angle >> 0x1f & 0x1ffU)) >> 9;
  uVar10 = (uint)(ushort)(line_in->end_x - line_in->base_x);
  uVar9 = (uint)(ushort)(line_in->end_y - line_in->base_y);
  if (0x7fff < uVar10) {
    uVar10 = uVar10 - 0x10000;
  }
  if (0x7fff < uVar9) {
    uVar9 = uVar9 - 0x10000;
  }
  uVar4 = calc_angle(uVar10,-uVar9);
  uVar11 = angle + 0x200 & 0x7ff;
  bVar3 = false;
  uVar7 = angle & 0x7ff;
  uVar4 = uVar4 & 0x7ff;
  if (uVar7 < 0x600) {
    if (uVar7 <= uVar4) goto joined_r0x00444318;
  }
  else {
    if (uVar4 < uVar7) {
joined_r0x00444318:
      if (uVar11 <= uVar4) goto LAB_0044431c;
    }
    bVar3 = true;
  }
LAB_0044431c:
  if (bVar3) {
    iVar6 = 0;
    goto LAB_0044438f;
  }
  bVar3 = false;
  uVar7 = angle + 0x400 & 0x7ff;
  if (uVar11 < 0x600) {
    if (uVar11 <= uVar4) goto joined_r0x0044434b;
  }
  else {
    if (uVar4 < uVar11) {
joined_r0x0044434b:
      if (uVar7 <= uVar4) goto LAB_0044434f;
    }
    bVar3 = true;
  }
LAB_0044434f:
  if (bVar3) {
    iVar6 = 1;
    goto LAB_0044438f;
  }
  bVar3 = false;
  if (uVar7 < 0x600) {
    if (uVar7 <= uVar4) goto joined_r0x00444380;
  }
  else {
    if (uVar4 < uVar7) {
joined_r0x00444380:
      if ((angle - 0x200 & 0x7ff) <= uVar4) goto LAB_00444384;
    }
    bVar3 = true;
  }
LAB_00444384:
  iVar6 = !bVar3 + 2;
LAB_0044438f:
  uVar10 = -(iVar6 + iVar5) & 3;
  uVar9 = (-1 - iVar5) - iVar6 & 3;
  sVar1 = (&line_in->base_x)[(uVar10 + 2 & 3) * 2];
  sVar12 = (&line_in->base_x)[uVar10 * 2] + -8;
  sVar8 = (&line_in->base_y)[uVar9 * 2] + -8;
  sVar2 = (&line_in->base_y)[(uVar9 + 2 & 3) * 2];
  line_out->base_x = sVar12;
  line_out->base_y = sVar8;
  line_out->width_p_x = sVar1;
  line_out->width_p_y = sVar8;
  line_out->end_x = sVar1;
  line_out->end_y = sVar2;
  line_out->width_n_x = sVar12;
  line_out->width_n_y = sVar2;
  return;
}
