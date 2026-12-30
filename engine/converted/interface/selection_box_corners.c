#include "../original.h"

// 004440a0
/* Find the four corners of a camera-aligned box from one corner, direction and length of its
   diagonal */

void __cdecl
selection_box_corners(T_line_wide *param_out,T_coords_xy *pos_in,int angle_1,int angle_2,int distance)

{
  T_coords_xy cVar1;
  int iVar2;
  int iVar3;
  short sVar4;
  short sVar5;
  short sVar6;
  uint uVar7;
  uint uVar8;
  short local_70;
  struct __attribute__((packed)) { T_position local_38; char gap_30[2]; T_line_wide_related local_30; char gap_20[2]; int local_20; int local_1c; char gap_14[4]; int local_14; int local_10; char tail[12]; } frame_38;

  cVar1 = *pos_in;
  frame_38.local_38.x = cVar1.x;
  param_out->base_x = cVar1.x;
  param_out->base_y = cVar1.y;
  frame_38.local_38.y = param_out->base_y;
  frame_38.local_38.height = 0;
  move_by_angle(&frame_38.local_38,(ushort)angle_2,(short)distance);
  param_out->end_x = frame_38.local_38.x;
  param_out->end_y = frame_38.local_38.y;
  uVar8 = (angle_2 - angle_1) - 0x200U & 0x7ff;
  uVar7 = 0x200U - angle_1 & 0x7ff;
  iVar2 = *(int *)(sine_table + uVar7 * 4);
  iVar3 = *(int *)(cosine_table + uVar7 * 4);
  uVar7 = (uint)((longlong)distance * (longlong)*(int *)(cosine_table + uVar8 * 4)) >> 0x10 |
          (int)((ulonglong)((longlong)distance * (longlong)*(int *)(cosine_table + uVar8 * 4)) >> 0x20)
          << 0x10;
  uVar8 = (uint)((longlong)distance * (longlong)*(int *)(sine_table + uVar8 * 4)) >> 0x10 |
          (int)((ulonglong)((longlong)distance * (longlong)*(int *)(sine_table + uVar8 * 4)) >> 0x20)
          << 0x10;
  local_70 = (short)((ulonglong)((longlong)(int)uVar7 * (longlong)iVar2) >> 0x10);
  param_out->width_p_x = local_70 + param_out->base_x;
  param_out->width_p_y =
       param_out->base_y - (short)((ulonglong)((longlong)(int)uVar7 * (longlong)iVar3) >> 0x10);
  param_out->width_n_x =
       param_out->base_x - (short)((ulonglong)((longlong)(int)uVar8 * (longlong)iVar3) >> 0x10);
  param_out->width_n_y =
       param_out->base_y - (short)((ulonglong)((longlong)(int)uVar8 * (longlong)iVar2) >> 0x10);
  unwrap_box_corners(param_out,&frame_38.local_30);
  if (0 < (frame_38.local_20 - frame_38.local_14) * (frame_38.local_1c - PART(frame_38.local_30,8,4)) +
          (frame_38.local_10 - frame_38.local_1c) * (frame_38.local_20 - PART(frame_38.local_30,4,4))) {
    sVar5 = param_out->width_p_x;
    sVar6 = param_out->width_p_y;
    sVar4 = param_out->width_n_y;
    param_out->width_p_x = param_out->width_n_x;
    param_out->width_p_y = sVar4;
    param_out->width_n_x = sVar5;
    param_out->width_n_y = sVar6;
  }
  return;
}
