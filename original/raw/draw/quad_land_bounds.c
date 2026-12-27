#include "../original.h"

// 0046e510
/* The same for the rotated quadrilateral */

void quad_land_bounds(T_view_settings *param_1)

{
  short sVar1;
  int iVar2;
  int *piVar3;
  int iVar4;
  short sVar5;
  int *piVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  int iVar10;
  T_mesh_render_bounds *pmVar11;
  struct __attribute__((packed)) { undefined4 local_18; undefined4 local_14; undefined4 local_10; undefined4 local_c; int local_8[2]; } frame_18;

  pmVar11 = mesh_render_bounds_related_array;
  for (iVar4 = 0xde; iVar4 != 0; iVar4 = iVar4 + -1) {
    pmVar11->start = 0;
    pmVar11->end = 0;
    pmVar11 = pmVar11 + 1;
  }
  frame_18.local_18 = *(int *)param_1->corners;
  frame_18.local_14 = *(undefined4 *)(param_1->corners + 2);
  frame_18.local_10 = *(undefined4 *)(param_1->corners + 4);
  frame_18.local_c = *(undefined4 *)(param_1->corners + 6);
  if (tribe_ptr->camera_angle == 0) {
    piVar3 = &frame_18.local_18;
    do {
      *(short *)piVar3 = (short)*piVar3 + 0x6e;
      piVar6 = piVar3 + 1;
      *(short *)((int)piVar3 + 2) = *(short *)((int)piVar3 + 2) + 0x6e;
      piVar3 = piVar6;
    } while (piVar6 < frame_18.local_8);
  }
  else {
    iVar2 = (-(int)(short)tribe_ptr->camera_angle & 0x7ffU) * 4;
    iVar4 = *(int *)(sine_table + iVar2);
    iVar2 = *(int *)(cosine_table + iVar2);
    piVar3 = &frame_18.local_18;
    do {
      iVar8 = *piVar3;
      piVar6 = piVar3 + 1;
      *(short *)piVar3 =
           (short)((uint)(iVar2 * (short)iVar8 - iVar4 * *(short *)((int)piVar3 + 2)) >> 0x10) +
           0x6e;
      *(short *)((int)piVar3 + 2) =
           (short)((uint)(iVar4 * (short)iVar8 + iVar2 * *(short *)((int)piVar3 + 2)) >> 0x10) +
           0x6e;
      piVar3 = piVar6;
    } while (piVar6 < frame_18.local_8);
  }
  piVar3 = &frame_18.local_18;
  do {
    if ((short)*piVar3 < 1) {
      *(short *)piVar3 = 1;
    }
    else if (0xdc < (short)*piVar3) {
      *(short *)piVar3 = 0xdc;
    }
    if (*(short *)((int)piVar3 + 2) < 1) {
      *(short *)((int)piVar3 + 2) = 1;
    }
    else if (0xdc < *(short *)((int)piVar3 + 2)) {
      *(short *)((int)piVar3 + 2) = 0xdc;
    }
    piVar3 = piVar3 + 1;
  } while (piVar3 < frame_18.local_8);
  iVar4 = 0;
  do {
    if (iVar4 < 3) {
      iVar2 = iVar4 + 1;
      iVar8 = iVar4;
    }
    else {
      iVar8 = 0;
      iVar2 = iVar4;
    }
    sVar5 = *(short *)(&frame_18.local_18 + iVar2);
    sVar1 = *(short *)(&frame_18.local_18 + iVar8);
    iVar7 = (int)*(short *)((int)&frame_18.local_18 + iVar2 * 4 + 2);
    iVar2 = (int)sVar1;
    iVar10 = (int)*(short *)((int)&frame_18.local_18 + iVar8 * 4 + 2);
    iVar8 = iVar7 - iVar10;
    if (iVar8 == 0) {
      if (sVar1 < sVar5) {
        mesh_render_bounds_related_array[iVar10].start = sVar1;
        mesh_render_bounds_related_array[iVar10].end = sVar5;
      }
      else {
        mesh_render_bounds_related_array[iVar10].start = sVar5;
        mesh_render_bounds_related_array[iVar10].end = sVar1;
      }
    }
    else {
      iVar9 = iVar8;
      if (iVar7 < iVar10) {
        iVar9 = -iVar8;
      }
      frame_18.local_8[0] = ((sVar5 - iVar2) * 0x100) / iVar9;
      iVar7 = 1;
      if (iVar8 < 1) {
        iVar7 = -1;
      }
      iVar8 = 0;
      if (-1 < iVar9) {
        pmVar11 = mesh_render_bounds_related_array + iVar10;
        iVar9 = iVar9 + 1;
        iVar10 = iVar2;
        do {
          sVar5 = (short)iVar10;
          if (pmVar11->start == 0) {
            pmVar11->start = sVar5;
LAB_0046e69b:
            pmVar11->end = sVar5;
          }
          else if (iVar10 < pmVar11->start) {
            pmVar11->start = sVar5;
          }
          else if (pmVar11->end < iVar10) goto LAB_0046e69b;
          iVar8 = iVar8 + frame_18.local_8[0];
          pmVar11 = pmVar11 + iVar7;
          iVar9 = iVar9 + -1;
          iVar10 = iVar2 + ((int)(iVar8 + (iVar8 >> 0x1f & 0xffU)) >> 8);
        } while (iVar9 != 0);
      }
    }
    iVar4 = iVar4 + 1;
    if (3 < iVar4) {
      return;
    }
  } while( true );
}
